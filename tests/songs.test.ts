import { expect, it } from 'vitest';
import { CHORDS, SONGS, note } from '../src/audio/songs';

it('setiap bagian lagu berisi 8 birama dengan 8 nada yang dikenal', () => {
  for (const [name, song] of Object.entries(SONGS)) {
    for (const f of song.form) expect(song.sections[f], `${name} ${f}`).toBeDefined();
    for (const [id, s] of Object.entries(song.sections)) {
      expect(s.chords.split(' ').filter((c) => c in CHORDS), `${name} ${id} akor`).toHaveLength(8);
      expect(s.tune.split(' ').map((b) => b.length), `${name} ${id}`).toEqual(Array(8).fill(8));
      for (const ch of s.tune.replace(/[ .]/g, '')) expect(note(ch), `${name} ${id} ${ch}`).not.toBeNull();
    }
  }
});
