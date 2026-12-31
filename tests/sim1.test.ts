import { it } from 'vitest';
import { batch } from './simulate';
it('125 permainan Cepat dan 125 Klasik, bagian 1', () => batch(1), 600_000);
