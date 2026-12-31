import { it } from 'vitest';
import { batch } from './simulate';
it('125 permainan Cepat dan 125 Klasik, bagian 4', () => batch(4), 600_000);
