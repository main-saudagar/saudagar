import { it } from 'vitest';
import { batch } from './simulate';
it('125 permainan Cepat dan 125 Klasik, bagian 5', () => batch(5), 600_000);
