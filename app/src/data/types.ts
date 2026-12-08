/** Katalog veri tipleri. Veri dosyaları (*.json) bu tiplere göre doğrulanır. */

/** Model kaynağı: koddan üretilmiş ya da Blender'dan gelen glTF/GLB. */
export type ModelRef =
  | { type: 'procedural'; id: string }
  | { type: 'gltf'; asset: string; scale?: number; yOffsetCm?: number };

export type Placement = 'floor' | 'surface' | 'wall';
export type Interaction = 'pomodoro' | 'radio' | 'window' | 'lamp';

/** "coin" = çalışarak kazanılan uygulama içi para, "premium" = gerçek para (Faz 5). */
export type PriceRef =
  | { currency: 'coin'; amount: number }
  | { currency: 'premium'; productId: string; displayPriceTRY: number };

export interface FurnitureDef {
  id: string;
  name: string;
  category: 'mobilya' | 'dekor' | 'elektronik' | 'aydinlatma' | 'tekstil' | 'bitki';
  /** Gerçek ölçüler, santimetre. w = en (x), d = derinlik (z), h = yükseklik. */
  size: { w: number; d: number; h: number };
  placement: Placement[];
  /** Üstüne eşya konulabilir mi (masa, raf). Değer: yüzey yüksekliği cm. */
  surfaceHeight?: number;
  /** Halı gibi, altına/üstüne mobilya girebilen zemin örtüsü. */
  floorCover?: boolean;
  required?: boolean;
  interaction?: Interaction;
  colors?: Partial<Record<string, string>>;
  model: ModelRef;
  price: PriceRef;
  starter?: boolean;
}

export type ProductKind = 'furniture' | 'outfit' | 'scenery' | 'finish' | 'pet';

export interface SceneryDef {
  id: string;
  name: string;
  description: string;
  price: PriceRef;
  starter?: boolean;
}

export interface FinishDef {
  id: string;
  name: string;
  kind: 'floor' | 'wall';
  pattern: 'parke' | 'hali' | 'karo' | 'boya' | 'duvar-kagidi';
  base: string;
  accent: string;
  price: PriceRef;
  starter?: boolean;
}

export interface Province {
  id: number;
  name: string;
  lat: number;
  lon: number;
}
