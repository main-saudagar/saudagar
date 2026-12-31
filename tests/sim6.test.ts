import { it } from 'vitest';
import { batch } from './simulate';
it('125 permainan Cepat dan 125 Klasik, bagian 6', () => batch(6), 600_000);
