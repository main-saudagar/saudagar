import { it } from 'vitest';
import { batch } from './simulate';
it('125 permainan Cepat dan 125 Klasik, bagian 0', () => batch(0), 600_000);
