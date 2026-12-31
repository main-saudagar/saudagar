import { describe, expect, it } from 'vitest';
import { decide } from '../src/ai/ai';
import { DEFAULT_RULES } from '../src/engine/board';
import { createGame, reduce } from '../src/engine/engine';
import { actor } from '../src/engine/rules';
import type { GameState } from '../src/engine/types';
import { Guest, HOST, Host, SILENCE, cleanAction, type ToGuest, type ToHost } from '../src/net/room';

/** Jaringan tiruan: pesan lewat JSON dan bisa dihilangkan. */
function net(names = ['Budi', 'Cici']) {
  const clock = { t: 1000 }; const log: ToGuest[] = [];
  const guests = new Map<string, Guest>(); const off = new Set<string>(); const drop = { toGuest: 0, toHost: 0 };
  const wire = <T>(m: T): T => JSON.parse(JSON.stringify(m)) as T;
  const host = new Host('E123456', [{ name: 'Ani', character: 0, kind: 'human', client: HOST }], 'cepat', { ...DEFAULT_RULES }, (to, m) => { log.push(m); if (off.has(to)) return; if (drop.toGuest > 0) { drop.toGuest--; return; } guests.get(to)?.receive(wire(m)); }, () => clock.t);
  const join = (id: string, name: string, character = 0) => { const g = new Guest(id, name, character, (m: ToHost) => { if (off.has(id)) return; if (drop.toHost > 0) { drop.toHost--; return; } host.receive(wire(m)); }, () => clock.t); guests.set(id, g); g.hello(); return g; };
  const list = names.map((n, i) => join(`perangkat-${i}`, n));
  const begin = () => { const s = createGame(host.seats.map(({ name, character, kind }) => ({ name, character, kind })), 'cepat', 9, host.rules); host.start(s); return s; };
  const pass = (ms: number) => { for (let i = 0; i < ms; i += 4000) { clock.t += 4000; for (const g of guests.values()) g.tick(); host.tick(); } };
  return { host, join, list, begin, pass, off, drop, log };
}
const settle = () => new Promise((r) => setTimeout(r));

describe('ruang tunggu', () => {
  it('tokoh dan nama yang sama diganti, dan ruang dibatasi 8 kursi', () => {
    const { host, join } = net(['Ani', 'Ani']);
    expect(host.seats.map((s) => s.name)).toEqual(['Ani', 'Ani 2', 'Ani 3']);
    expect(new Set(host.seats.map((s) => s.character)).size).toBe(3);
    for (let i = 0; i < 9; i++) host.addComputer(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    expect(host.seats).toHaveLength(8);
    let why = ''; const late = join('perangkat-9', 'Dodi'); late.onEnd = (w) => { why = w; }; late.hello();
    expect(why).toBe('Ruang sudah penuh.');
  });
  it('tamu yang hilang sebelum mulai melepas kursinya', () => {
    const { host, off, pass } = net();
    off.add('perangkat-0'); pass(SILENCE + 8000);
    expect(host.seats.map((s) => s.name)).toEqual(['Ani', 'Cici']);
  });
  it('pengenal perangkat, dadu, dan tumpukan kartu tidak dikirim ke tamu', () => {
    const { begin, log } = net(); begin();
    expect(JSON.stringify(log)).not.toContain('perangkat-');
    const s = log.find((m) => m.t === 'start') as { state: GameState };
    expect(s.state).toMatchObject({ rng: 0, decks: { kesempatan: [], dana: [] } });
  });
});

describe('permainan', () => {
  it('satu permainan penuh dengan pesan yang sering hilang tetap sama di semua perangkat', async () => {
    const { host, list, begin, pass, drop } = net();
    let s = begin(); let n = 0;
    const last = list.map((g) => { const box = { s: null as GameState | null }; void (async () => { for (;;) { const m = await g.next(); box.s = m.state; const p = actor(m.state); if (p === g.seat && !g.waiting) g.act({ ...decide(m.state) }); } })(); return box; });
    while (actor(s) !== null) {
      n++; if (n % 7 === 0) drop.toGuest = 1; if (n % 11 === 0) drop.toHost = 1;
      const p = actor(s)!; let a = null;
      if (host.isLocal(p)) a = decide(s); else {
        const wait = host.action(p); let got: Awaited<typeof wait> | undefined; void wait.then((x) => { got = x; });
        for (let i = 0; i < 12 && got === undefined; i++) { await settle(); if (got === undefined) pass(4000); }
        expect(got, `langkah ${n}`).toBeTruthy(); a = { ...got!, player: p };
      }
      s = reduce(s, { ...a, player: p }).state; host.step(s, []);
    }
    await settle(); pass(12_000); await settle();
    expect(n).toBeGreaterThan(100);
    for (const x of last) expect(x.s).toEqual({ ...s, rng: 0, decks: { kesempatan: [], dana: [] } });
  }, 30_000);

  it('hanya pemilik kursi, pada langkah yang benar, yang didengar', async () => {
    const { host, list, begin } = net(); begin(); const [a, b] = list; let got: unknown;
    void host.action(1).then((x) => { got = x; });
    b!.act({ type: 'ROLL' }); await settle(); expect(got).toBeUndefined();
    a!.seq -= 1; a!.act({ type: 'ROLL' }); await settle(); expect(got).toBeUndefined();
    a!.seq += 1; a!.act({ type: 'ROLL' }); await settle(); expect(got).toEqual({ type: 'ROLL' });
  });
  it('terputus: komputer menggantikan, lalu kursi kembali saat tersambung', async () => {
    const { host, off, begin, pass, list } = net(); begin();
    off.add('perangkat-0'); pass(SILENCE + 8000); expect(host.isAway(1)).toBe(true); expect(host.isAway(2)).toBe(false);
    const wait = host.action(1); host.substitute(1); expect(await wait).toBeNull(); expect(host.isSub(1)).toBe(true);
    expect(list[0]!.online).toBe(false);
    off.clear(); pass(8000); expect([host.isAway(1), host.isSub(1), list[0]!.online]).toEqual([false, false, true]);
  });
  it('pindah perangkat: nama yang sama mengambil kursi yang kosong, orang lain ditolak', () => {
    const { host, off, begin, pass, join } = net(); begin(); let why = '';
    const x = join('perangkat-x', 'Budi'); x.onEnd = (w) => { why = w; }; x.hello(); expect(why).toContain('sudah berjalan');
    off.add('perangkat-0'); pass(SILENCE + 8000);
    const y = join('perangkat-y', 'budi'); expect(y.seat).toBe(1); expect(host.isAway(1)).toBe(false);
  });
  it('ruang yang dibuka lagi melanjutkan permainan yang sama', () => {
    const { host, begin, log } = net(); begin(); const save = JSON.parse(JSON.stringify(host.save())) as NonNullable<ReturnType<Host['save']>>;
    const again = Host.restore(save, (_, m) => log.push(m)); expect(again.isAway(1)).toBe(true);
    again.receive({ t: 'ping', from: 'perangkat-0', seq: save.seq }); expect(again.isAway(1)).toBe(false); expect(log.some((m) => m.t === 'start' && m.you === 1)).toBe(true);
  });
  it('aksi asing ditolak', () => {
    expect([null, 'ROLL', { type: 'X' }, { type: 'BUILD', tile: 'constructor' }, { type: 'TRAVEL', tile: 99 }, { type: 'PROPOSE_TRADE', offer: { from: 1, to: 2, give: { cash: 1.5, tile: null }, get: { cash: 0, tile: 1 } } }].map(cleanAction)).toEqual([null, null, null, null, null, null]);
    expect(cleanAction({ type: 'BUILD', tile: 3, count: 2, player: 0, x: 1 })).toEqual({ type: 'BUILD', tile: 3, count: 2 });
  });
});
