import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '../src/engine/board';
import { createGame } from '../src/engine/engine';
import type { GameState } from '../src/engine/types';
import { Guest, Host, SILENCE, type Lead, type ToGuest, type ToHost } from '../src/net/room';
import { Shaker } from '../src/phone/shaker';
import { watchText } from '../src/ui/watch';
import { game } from './helpers';

/** Ruang TV: pembuat ruang tidak punya kursi. */
function tv(names = ['Ani', 'Budi']) {
  const clock = { t: 1000 }; const guests = new Map<string, Guest>(); const off = new Set<string>(); const wire = <T>(m: T): T => JSON.parse(JSON.stringify(m)) as T;
  const host = new Host('E123456', [], 'klasik', { ...DEFAULT_RULES }, (to, m: ToGuest) => { if (!off.has(to)) guests.get(to)?.receive(wire(m)); }, () => clock.t, true);
  host.names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const list = names.map((n, i) => { const id = `perangkat-${i}`; const g = new Guest(id, n, i, (m: ToHost) => { if (!off.has(id)) host.receive(wire(m)); }, () => clock.t); guests.set(id, g); g.hello(); return g; });
  const begin = (): GameState => { const s = createGame(host.seats.map(({ name, character, kind }) => ({ name, character, kind })), host.mode, 9, host.rules); host.start(s); return s; };
  const pass = (ms: number) => { for (let i = 0; i < ms; i += 4000) { clock.t += 4000; for (const g of guests.values()) g.tick(); host.tick(); } };
  return { host, list, begin, pass, off };
}
const settle = () => new Promise((r) => setTimeout(r));

describe('ruang TV', () => {
  it('hanya HP pertama yang mengatur ruang, dan tidak bisa mengeluarkan dirinya', () => {
    const { host, list: [a, b] } = tv(); expect(b!.room).toMatchObject({ tv: true, lead: 0, you: 1 });
    for (const c of [{ k: 'ai' }, { k: 'mode', mode: 'cepat' }, { k: 'remove', seat: 0 }] as Lead[]) b!.command(c);
    expect([host.seats.length, host.mode]).toEqual([2, 'klasik']);
    a!.command({ k: 'ai' }); a!.command({ k: 'mode', mode: 'cepat' }); a!.command({ k: 'rule', rule: 'trade', on: false }); a!.command({ k: 'rule', rule: 'constructor' as 'trade', on: true }); a!.command({ k: 'remove', seat: 0 });
    expect([host.seats.length, host.mode, host.rules]).toEqual([3, 'cepat', { ...DEFAULT_RULES, trade: false }]);
  });
  it('HP tidak bisa memulai, dan di tengah permainan ruang tidak bisa diubah', () => {
    const { host, list: [a], begin } = tv(['Ani']); const start = { k: 'start' } as unknown as Lead;
    a!.command({ k: 'ai' }); a!.command(start); expect(host.state).toBeNull(); const s = begin(); const { seq } = host;
    a!.command(start); a!.command({ k: 'ai' }); a!.command({ k: 'mode', mode: 'cepat' }); expect([host.seats.length, host.mode]).toEqual([2, 'klasik']);
    host.step({ ...s, phase: { type: 'gameOver', winner: 0, ranking: [0, 1] } }, []); a!.command(start); expect([host.seq, host.state!.phase.type]).toEqual([seq + 1, 'gameOver']);
  });
  it('kocokan dan ayunan sampai ke TV; ayunan asing dibatasi', async () => {
    const { host, list: [a], begin } = tv(); begin(); const seen: unknown[] = []; host.onShake = (seat, on) => seen.push([seat, on]);
    const wait = host.action(0); a!.shake(true); a!.act({ type: 'ROLL' }, { x: 0, z: -900 }); expect(await wait).toEqual({ type: 'ROLL' });
    expect(seen).toEqual([[0, true]]); expect(host.swing!.z).toBeCloseTo(-12);
    const again = host.action(0); a!.act({ type: 'ROLL' }, { x: 'x', z: 1 } as never); await again; expect(host.swing).toBeNull();
  });
  it('aksi yang diulang selama animasi TV tidak ikut ke langkah berikutnya', async () => {
    const { host, list: [a], begin, pass } = tv(); const s = begin(); const first = host.action(0); a!.act({ type: 'ROLL' }); await first;
    pass(8000); host.step(s, []); let got: unknown; void host.action(0).then((x) => { got = x; }); await settle(); expect(got).toBeUndefined();
  });
  it('HP lain bisa menyerahkan kursi yang terputus ke komputer, dan kepemimpinan berpindah', async () => {
    const { host, list: [a, b], begin, pass, off } = tv(); begin(); b!.substitute(0); expect(host.isSub(0)).toBe(false);
    off.add('perangkat-0'); pass(SILENCE + 8000); expect(b!.room).toMatchObject({ lead: 1 }); const wait = host.action(0); b!.substitute(0);
    expect(await wait).toBeNull(); expect(b!.room!.seats[0]).toMatchObject({ away: true, sub: true });
    off.clear(); pass(8000); expect([host.isSub(0), a!.online, b!.room!.lead]).toEqual([false, true, 0]);
  });
  it('permainan TV yang dibuka lagi tetap ruang TV', () => { const { host, begin } = tv(); begin(); expect(Host.restore(host.save()!, () => {}).tv).toBe(true); });
});

describe('mengocok HP', () => {
  const run = (forces: number[], step = 50) => { const s = new Shaker(); return forces.map((f, i) => s.feed(f, 1000 + i * step)).filter(Boolean); };
  it('mengangkat HP atau satu benturan tidak melempar dadu', () => { expect(run([2, 6, 9, 11, 8, 3, 0, 0, 0, 0])).toEqual([]); expect(run([40, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])).toEqual([]); });
  it('dikocok lalu diam: mulai, kemudian lepas', () => { expect(run([20, 3, 25, 4, 22, 5, 24, 0, 0, 0, 0, 0, 0, 0, 0])[0]).toBe('start'); expect(run([20, 3, 25, 4, 22, 5, 24, 0, 0, 0, 0, 0, 0, 0, 0])).toContain('stop'); });
});

describe('teks di TV', () => {
  it('menyebut penjara, belian, dan HP yang terputus', () => {
    const s = game(); const p = s.order[0]!; Object.assign(s.players[p]!, { inJail: true, jailTurns: 2, name: 'Ani' });
    expect(watchText(s, p, false)).toMatchObject({ title: 'Ani di penjara', text: 'Sudah gagal 2 dari 3. Sedang memilih cara keluar' });
    s.players[p]!.inJail = false; s.phase = { type: 'buy', tile: 39 }; expect(watchText(s, p, false)).toMatchObject({ text: 'Beli New York seharga $4.000?', tile: 39 });
    expect(watchText(s, p, true).text).toContain('HP Ani terputus');
  });
});
