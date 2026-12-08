import furnitureRaw from './furniture.json';
import sceneryRaw from './scenery.json';
import finishesRaw from './finishes.json';
import provincesRaw from './provinces.json';
import avatarOptionsRaw from './avatar-options.json';
import type { FurnitureDef, SceneryDef, FinishDef, PriceRef, Province } from './types';

export * from './types';

export const FURNITURE = furnitureRaw as FurnitureDef[];
export const SCENERY = sceneryRaw as SceneryDef[];
export const FINISHES = finishesRaw as FinishDef[];
export const PROVINCES = (provincesRaw as Province[]).slice().sort((a, b) => a.name.localeCompare(b.name, 'tr'));
export const AVATAR_OPTIONS = avatarOptionsRaw;

const furnitureById = new Map(FURNITURE.map((f) => [f.id, f]));
export function getFurniture(id: string): FurnitureDef {
  const f = furnitureById.get(id);
  if (!f) throw new Error(`Katalogda olmayan eşya: ${id}`);
  return f;
}
export function getProvince(id: number): Province | undefined {
  return PROVINCES.find((p) => p.id === id);
}
/** Koordinatı en yakın il merkezine yuvarlar (hassas konum saklanmaz). */
export function nearestProvince(lat: number, lon: number): Province {
  let best = PROVINCES[0];
  let bestD = Infinity;
  for (const p of PROVINCES) {
    const d = (p.lat - lat) ** 2 + ((p.lon - lon) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** Dolar fiyatı (premium ürünler oyun içi parayla alınmaz: 0 döner, satılmaz). */
export const priceOf = (p: { price: PriceRef }) => (p.price.currency === 'coin' ? p.price.amount : 0);
