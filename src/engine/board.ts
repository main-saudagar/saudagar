import type { GroupId, HouseRules, PropertyTile, Tile } from './types';

const city = (id: number, name: string, group: GroupId, price: number, rent: number[], houseCost: number): Tile =>
  ({ id, kind: 'city', name, group, price, rent, houseCost });
const port = (id: number, name: string): Tile => ({ id, kind: 'transport', name, group: 'transport', price: 2000 });
const util = (id: number, name: string): Tile => ({ id, kind: 'utility', name, group: 'utility', price: 1500 });
const chance = (id: number): Tile => ({ id, kind: 'card', name: 'Kesempatan', deck: 'kesempatan' });
const chest = (id: number): Tile => ({ id, kind: 'card', name: 'Dana Umum', deck: 'dana' });

export const BOARD: readonly Tile[] = [
  { id: 0, kind: 'go', name: 'MULAI' },
  city(1, 'Nairobi', 'afrika', 600, [20, 100, 300, 900, 1600, 2500], 500),
  chest(2),
  city(3, 'Kairo', 'afrika', 600, [40, 200, 600, 1800, 3200, 4500], 500),
  { id: 4, kind: 'tax', name: 'Pajak Penghasilan', amount: 2000 },
  port(5, 'Pelabuhan Singapura'),
  city(6, 'Lima', 'amsel', 1000, [60, 300, 900, 2700, 4000, 5500], 500),
  chance(7),
  city(8, 'Buenos Aires', 'amsel', 1000, [60, 300, 900, 2700, 4000, 5500], 500),
  city(9, 'Rio de Janeiro', 'amsel', 1200, [80, 400, 1000, 3000, 4500, 6000], 500),
  { id: 10, kind: 'jail', name: 'PENJARA' },
  city(11, 'Bangkok', 'asean', 1400, [100, 500, 1500, 4500, 6250, 7500], 1000),
  util(12, 'Perusahaan Listrik'),
  city(13, 'Kuala Lumpur', 'asean', 1400, [100, 500, 1500, 4500, 6250, 7500], 1000),
  city(14, 'Jakarta', 'asean', 1600, [120, 600, 1800, 5000, 7000, 9000], 1000),
  port(15, 'Pelabuhan Rotterdam'),
  city(16, 'Istanbul', 'asiabarat', 1800, [140, 700, 2000, 5500, 7500, 9500], 1000),
  chest(17),
  city(18, 'Delhi', 'asiabarat', 1800, [140, 700, 2000, 5500, 7500, 9500], 1000),
  city(19, 'Dubai', 'asiabarat', 2000, [160, 800, 2200, 6000, 8000, 10000], 1000),
  { id: 20, kind: 'parking', name: 'PARKIR BEBAS' },
  city(21, 'Auckland', 'oseania', 2200, [180, 900, 2500, 7000, 8750, 10500], 1500),
  chance(22),
  city(23, 'Melbourne', 'oseania', 2200, [180, 900, 2500, 7000, 8750, 10500], 1500),
  city(24, 'Sydney', 'oseania', 2400, [200, 1000, 3000, 7500, 9250, 11000], 1500),
  port(25, 'Pelabuhan Shanghai'),
  city(26, 'Beijing', 'astim', 2600, [220, 1100, 3300, 8000, 9750, 11500], 1500),
  city(27, 'Seoul', 'astim', 2600, [220, 1100, 3300, 8000, 9750, 11500], 1500),
  util(28, 'Perusahaan Air'),
  city(29, 'Tokyo', 'astim', 2800, [240, 1200, 3600, 8500, 10250, 12000], 1500),
  { id: 30, kind: 'gotojail', name: 'MASUK PENJARA' },
  city(31, 'Roma', 'eropa', 3000, [260, 1300, 3900, 9000, 11000, 12750], 2000),
  city(32, 'London', 'eropa', 3000, [260, 1300, 3900, 9000, 11000, 12750], 2000),
  chest(33),
  city(34, 'Paris', 'eropa', 3200, [280, 1500, 4500, 10000, 12000, 14000], 2000),
  port(35, 'Bandara Heathrow'),
  chance(36),
  city(37, 'Los Angeles', 'amut', 3500, [350, 1750, 5000, 11000, 13000, 15000], 2000),
  { id: 38, kind: 'tax', name: 'Pajak Barang Mewah', amount: 1000 },
  city(39, 'New York', 'amut', 4000, [500, 2000, 6000, 14000, 17000, 20000], 2000),
];

export const START_CASH = 15000;
export const SALARY = 2000;
export const JAIL_FINE = 500;
/** Kembar sebanyak ini dalam satu giliran berarti masuk penjara. */
export const MAX_DOUBLES = 3;
export const JAIL_TILE = 10;
export const PARKING_TILE = 20;
export const QUICK_ROUNDS = 20;
export const DEFAULT_RULES: Readonly<HouseRules> = { fullGroup: false, lapFirst: true, trade: true };
export const TRANSPORT_RENT = [0, 250, 500, 1000, 2000] as const;

export const isProperty = (t: Tile): t is PropertyTile => 'price' in t;
export const PROPERTIES = BOARD.filter(isProperty);

export const CITY_GROUPS = ['afrika', 'amsel', 'asean', 'asiabarat', 'oseania', 'astim', 'eropa', 'amut'] as const;
export const GROUPS: readonly GroupId[] = [...CITY_GROUPS, 'transport', 'utility'];
export const GROUP_NAME: Record<GroupId, string> = {
  afrika: 'Afrika', amsel: 'Amerika Selatan', asean: 'Asia Tenggara', asiabarat: 'Asia Barat–Selatan',
  oseania: 'Oseania', astim: 'Asia Timur', eropa: 'Eropa', amut: 'Amerika Utara',
  transport: 'Transportasi', utility: 'Perusahaan',
};
export const GROUP_TILES = Object.fromEntries(
  GROUPS.map((g) => [g, PROPERTIES.filter((t) => t.group === g).map((t) => t.id)]),
) as Record<GroupId, number[]>;

export function prop(id: number): PropertyTile {
  const t = BOARD[id];
  if (!t || !isProperty(t)) throw new Error(`Petak ${id} bukan properti`);
  return t;
}
