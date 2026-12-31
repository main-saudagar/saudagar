/** Pengirim pesan ruang lewat perantara MQTT publik (WebSocket), jadi tidak bergantung pada jenis jaringan pemain. */
import type { MqttClient } from 'mqtt';
import { Guest, Host, type HostSave, type NetSeat, type ToGuest, type ToHost } from './room';
import type { HouseRules, Mode } from '../engine/types';

/** Huruf pertama kode menunjuk perantaranya, supaya semua pemain bertemu di tempat yang sama. */
const BROKERS: Record<string, string> = { E: 'wss://broker.emqx.io:8084/mqtt', H: 'wss://broker.hivemq.com:8884/mqtt' };
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const BEAT = 4000;
const random = (n: number): string => [...crypto.getRandomValues(new Uint32Array(n))].map((x) => LETTERS[x % LETTERS.length]!).join('');
export const newClientId = (): string => random(16);
export const cleanCode = (s: string): string => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
export const validCode = (s: string): boolean => s.length === 7 && s[0]! in BROKERS;
const toHost = (code: string) => `saudagar/1/${code}/host`;
const toGuest = (code: string, id: string) => `saudagar/1/${code}/tamu/${id}`;

async function open(code: string, topic: string, receive: (m: unknown) => void): Promise<MqttClient> {
  const { default: mqtt } = await import('mqtt');
  const c = mqtt.connect(BROKERS[code[0]!]!, { connectTimeout: 9000, reconnectPeriod: 2000, keepalive: 30, queueQoSZero: false });
  c.on('message', (_, data) => { try { receive(JSON.parse(data.toString())); } catch (e) { if (!(e instanceof SyntaxError)) throw e; } });
  c.on('error', () => { /* mqtt menyambung ulang sendiri */ });
  try {
    await new Promise<void>((ok, no) => {
      const t = setTimeout(() => no(new Error('waktu habis')), 10_000);
      c.once('connect', () => c.subscribe(topic, (e) => { clearTimeout(t); if (e) no(e); else ok(); }));
    });
  } catch (e) { c.end(true); throw e; }
  return c;
}
const post = (c: MqttClient, topic: string, m: ToHost | ToGuest): void => { if (c.connected) c.publish(topic, JSON.stringify(m)); };

export interface Live<T> { room: T; code: string; close(): void }

async function serve(code: string, make: (send: (to: string, m: ToGuest) => void) => Host): Promise<Live<Host>> {
  let room: Host | null = null;
  const c = await open(code, toHost(code), (m) => room?.receive(m));
  const h = (room = make((to, m) => post(c, toGuest(code, to), m)));
  const beat = window.setInterval(() => h.tick(), BEAT);
  return { room: h, code, close: () => { clearInterval(beat); h.close(); c.end(); } };
}
export async function createRoom(seats: NetSeat[], mode: Mode, rules: HouseRules, tv = false): Promise<Live<Host>> {
  let last: unknown;
  for (const b of Object.keys(BROKERS)) {
    const code = b + random(6);
    try { return await serve(code, (send) => new Host(code, seats, mode, rules, send, Date.now, tv)); } catch (e) { last = e; }
  }
  throw last;
}
export const reopenRoom = (save: HostSave): Promise<Live<Host>> => serve(save.code, (send) => Host.restore(save, send));

export async function joinRoom(code: string, id: string, name: string, character: number): Promise<Live<Guest>> {
  let room: Guest | null = null;
  const c = await open(code, toGuest(code, id), (m) => room?.receive(m));
  const g = (room = new Guest(id, name, character, (m) => post(c, toHost(code), m)));
  // Langganan dipulihkan mqtt sendiri; sapaan ulang menarik keadaan terbaru.
  c.on('connect', () => g.hello());
  g.hello();
  const beat = window.setInterval(() => g.tick(), BEAT);
  return { room: g, code, close: () => { clearInterval(beat); g.bye(); c.end(); } };
}
