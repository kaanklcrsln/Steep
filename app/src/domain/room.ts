import { FURNITURE, type FurnitureDef, getFurniture } from '../data';

/** Oda koordinatları santimetre; (0,0) arka-sol köşe, x → sağ (en), z → ön (boy). */
export const GRID_CM = 50;
export const SURFACE_SNAP_CM = 5;
export const WALL_HEIGHT_CM = 260;
export const WINDOW_SILL_CM = 95;

export type Rot = 0 | 1 | 2 | 3;
/** 0 arka (z=0), 1 sağ (x=W), 2 ön (z=D), 3 sol (x=0). */
export type Side = 0 | 1 | 2 | 3;

export type PlacedItem =
  | { uid: string; itemId: string; mode: 'floor'; x: number; z: number; rot: Rot }
  | { uid: string; itemId: string; mode: 'surface'; parent: string; x: number; z: number; rot: Rot }
  | { uid: string; itemId: string; mode: 'wall'; side: Side; x: number; rot: 0 };

export interface RoomSize { w: number; d: number }
export interface Rect { x0: number; x1: number; z0: number; z1: number }
export interface WorldPose { x: number; z: number; y: number; rotY: number; rect: Rect }

let uidCounter = 0;
export const newUid = () => `${Date.now().toString(36)}${(uidCounter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function footprint(def: FurnitureDef, rot: number): { w: number; d: number } {
  return rot % 2 ? { w: def.size.d, d: def.size.w } : { w: def.size.w, d: def.size.d };
}
export const wallLength = (side: Side, room: RoomSize) => (side % 2 === 0 ? room.w : room.d);
export const wallRotY = (side: Side) => [0, -Math.PI / 2, Math.PI, Math.PI / 2][side];

function rotateLocal(x: number, z: number, rot: number): [number, number] {
  const a = (rot * Math.PI) / 2;
  const c = Math.round(Math.cos(a));
  const s = Math.round(Math.sin(a));
  return [x * c + z * s, -x * s + z * c];
}
const rectAround = (x: number, z: number, w: number, d: number): Rect => ({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });

export function worldPose(p: PlacedItem, all: PlacedItem[], room: RoomSize): WorldPose | null {
  const def = getFurniture(p.itemId);
  if (p.mode === 'floor') {
    const f = footprint(def, p.rot);
    return { x: p.x, z: p.z, y: 0, rotY: (p.rot * Math.PI) / 2, rect: rectAround(p.x, p.z, f.w, f.d) };
  }
  if (p.mode === 'surface') {
    const parent = all.find((o) => o.uid === p.parent);
    if (!parent || parent.mode === 'wall') return null;
    const pp = worldPose(parent, all, room);
    const pdef = getFurniture(parent.itemId);
    if (!pp || !pdef.surfaceHeight) return null;
    const [dx, dz] = rotateLocal(p.x, p.z, parent.rot);
    const rot = (parent.rot + p.rot) % 4;
    const f = footprint(def, rot);
    const x = pp.x + dx;
    const z = pp.z + dz;
    return { x, z, y: pp.y + pdef.surfaceHeight, rotY: (rot * Math.PI) / 2, rect: rectAround(x, z, f.w, f.d) };
  }
  const half = def.size.w / 2;
  const t = def.size.d / 2;
  const L = { 0: [p.x, 0], 1: [room.w, p.x], 2: [p.x, room.d], 3: [0, p.x] }[p.side] as [number, number];
  const rect = p.side % 2 === 0 ? rectAround(L[0], L[1], half * 2, t * 2) : rectAround(L[0], L[1], t * 2, half * 2);
  return { x: L[0], z: L[1], y: WINDOW_SILL_CM, rotY: wallRotY(p.side), rect };
}

const EPS = 0.5;
const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 - EPS && b.x0 < a.x1 - EPS && a.z0 < b.z1 - EPS && b.z0 < a.z1 - EPS;
const inside = (a: Rect, b: Rect) => a.x0 >= b.x0 - EPS && a.x1 <= b.x1 + EPS && a.z0 >= b.z0 - EPS && a.z1 <= b.z1 + EPS;

const procId = (itemId: string) => { const m = getFurniture(itemId).model; return m.type === 'procedural' ? m.id : ''; };

/**
 * Kedinin yeri: masanın solu (sandalyeden bakınca), yerde. Masa taşınınca kedi de taşınır.
 * Döner: oda cm koordinatı, yön ve kapladığı alan (yerleşimde engel sayılır).
 */
export function catSpot(all: PlacedItem[], room: RoomSize): { x: number; z: number; rotY: number; rect: Rect } | null {
  const desk = all.find((i) => procId(i.itemId) === 'desk');
  const chair = all.find((i) => procId(i.itemId) === 'chair');
  if (!desk || !chair) return null;
  const dp = worldPose(desk, all, room), cp = worldPose(chair, all, room);
  if (!dp || !cp) return null;
  const a = cp.rotY;
  const off = getFurniture(desk.itemId).size.w / 2 + 26;
  const m = 22;
  const x = Math.max(m, Math.min(room.w - m, dp.x - Math.cos(a) * off));
  const z = Math.max(m, Math.min(room.d - m, dp.z + Math.sin(a) * off + Math.cos(a) * 15));
  return { x, z, rotY: a - Math.PI / 2 + 0.6, rect: { x0: x - 25, x1: x + 25, z0: z - 22, z1: z + 22 } };
}

export function isValid(p: PlacedItem, all: PlacedItem[], room: RoomSize): boolean {
  const def = getFurniture(p.itemId);
  if (!def.placement.includes(p.mode)) return false;
  const pose = worldPose(p, all, room);
  if (!pose) return false;
  const others = all.filter((o) => o.uid !== p.uid);
  if (p.mode === 'floor') {
    if (!inside(pose.rect, { x0: 0, x1: room.w, z0: 0, z1: room.d })) return false;
    const cover = !!def.floorCover;
    // Kedinin uyuduğu yere mobilya konmaz (halı gibi zemin örtüleri hariç)
    const cat = cover ? null : catSpot(all, room);
    if (cat && overlaps(pose.rect, cat.rect)) return false;
    return others.every((o) => {
      if (o.mode !== 'floor' || !!getFurniture(o.itemId).floorCover !== cover) return true;
      const op = worldPose(o, all, room);
      return !op || !overlaps(pose.rect, op.rect);
    });
  }
  if (p.mode === 'surface') {
    const parent = all.find((o) => o.uid === p.parent)!;
    const pp = worldPose(parent, all, room)!;
    if (!inside(pose.rect, pp.rect)) return false;
    return others.every((o) => {
      if (o.mode !== 'surface' || o.parent !== p.parent) return true;
      const op = worldPose(o, all, room);
      return !op || !overlaps(pose.rect, op.rect);
    });
  }
  const len = wallLength(p.side, room);
  const half = def.size.w / 2;
  if (p.x - half < 10 || p.x + half > len - 10) return false;
  return others.every((o) => {
    if (o.mode !== 'wall' || o.side !== p.side) return true;
    const oh = getFurniture(o.itemId).size.w / 2;
    return p.x + half <= o.x - oh || p.x - half >= o.x + oh;
  });
}

/** Zemin eşyası: kenarları 50 cm ızgaraya oturt. */
export function snapFloor(x: number, z: number, def: FurnitureDef, rot: number): [number, number] {
  const f = footprint(def, rot);
  const sx = Math.round((x - f.w / 2) / GRID_CM) * GRID_CM + f.w / 2;
  const sz = Math.round((z - f.d / 2) / GRID_CM) * GRID_CM + f.d / 2;
  return [sx, sz];
}
export const snapFine = (v: number) => Math.round(v / SURFACE_SNAP_CM) * SURFACE_SNAP_CM;

/** Dünya noktasını bir yüzeyin yerel koordinatına çevirir. */
export function toParentLocal(parent: PlacedItem, wx: number, wz: number, all: PlacedItem[], room: RoomSize): [number, number] | null {
  const pp = worldPose(parent, all, room);
  if (!pp || parent.mode === 'wall') return null;
  return rotateLocal(wx - pp.x, wz - pp.z, (4 - parent.rot) % 4);
}

/** Bir dünya noktasının altındaki yüzey (masa vb.). */
export function surfaceAt(wx: number, wz: number, all: PlacedItem[], room: RoomSize, excludeUid?: string): PlacedItem | undefined {
  return all.find((o) => {
    if (o.uid === excludeUid || o.mode !== 'floor' || !getFurniture(o.itemId).surfaceHeight) return false;
    const r = worldPose(o, all, room)!.rect;
    return wx >= r.x0 && wx <= r.x1 && wz >= r.z0 && wz <= r.z1;
  });
}

/** Eşyayı sürükleme noktasına göre yeni konuma taşı (geçerliliği kontrol etmez). */
export function dragTo(p: PlacedItem, wx: number, wz: number, all: PlacedItem[], room: RoomSize, visibleSides: Side[]): PlacedItem {
  const def = getFurniture(p.itemId);
  if (p.mode === 'wall') {
    // En yakın görünen duvar
    const cands = visibleSides.map((side) => {
      const dist = [wz, room.w - wx, room.d - wz, wx][side];
      const along = side % 2 === 0 ? wx : wz;
      return { side, dist, along };
    }).sort((a, b) => a.dist - b.dist);
    const c = cands[0] ?? { side: p.side, along: p.x };
    return { ...p, side: c.side as Side, x: snapFine(c.along) };
  }
  if (def.placement.includes('surface')) {
    const s = surfaceAt(wx, wz, all, room, p.uid);
    if (s) {
      const loc = toParentLocal(s, wx, wz, all, room)!;
      const rot = p.mode === 'surface' ? p.rot : 0;
      return { uid: p.uid, itemId: p.itemId, mode: 'surface', parent: s.uid, x: snapFine(loc[0]), z: snapFine(loc[1]), rot };
    }
  }
  const rot = p.rot as Rot;
  const [x, z] = snapFloorMagnet(wx, wz, def, rot, all.filter((o) => o.uid !== p.uid), room);
  return { uid: p.uid, itemId: p.itemId, mode: 'floor', x, z, rot };
}

const MAGNET_CM = 15;
/**
 * 50 cm ızgaraya oturt; ama bir kenar komşu eşyaya ya da duvara 15 cm'den yakınsa ona yasla.
 * (Gerçek ölçüler ızgaraya tam bölünmez: 60 cm masanın önüne sandalye yanaşabilsin.)
 */
export function snapFloorMagnet(x: number, z: number, def: FurnitureDef, rot: number, others: PlacedItem[], room: RoomSize): [number, number] {
  const f = footprint(def, rot);
  let [sx, sz] = snapFloor(x, z, def, rot);
  const xs = [0, room.w], zs = [0, room.d];
  for (const o of others) {
    if (o.mode !== 'floor' || getFurniture(o.itemId).floorCover) continue;
    const r = worldPose(o, others, room)?.rect;
    if (r) { xs.push(r.x0, r.x1); zs.push(r.z0, r.z1); }
  }
  const pull = (c: number, half: number, edges: number[]): number | null => {
    let best: number | null = null, bestD = MAGNET_CM;
    for (const e of edges) {
      for (const cand of [e + half, e - half]) {
        const d = Math.abs(cand - c);
        if (d < bestD) { bestD = d; best = cand; }
      }
    }
    return best;
  };
  sx = pull(x, f.w / 2, xs) ?? sx;
  sz = pull(z, f.d / 2, zs) ?? sz;
  return [sx, sz];
}

export function rotated(p: PlacedItem): PlacedItem {
  if (p.mode === 'wall') return p;
  const rot = ((p.rot + 1) % 4) as Rot;
  if (p.mode === 'floor') {
    const def = getFurniture(p.itemId);
    const [x, z] = snapFloor(p.x, p.z, def, rot);
    return { ...p, rot, x, z };
  }
  return { ...p, rot };
}

/** Yeni eşya için ilk geçerli konum. */
export function findFreeSpot(itemId: string, all: PlacedItem[], room: RoomSize, uid = newUid()): PlacedItem | null {
  const def = getFurniture(itemId);
  if (def.placement.includes('wall')) {
    for (const side of [0, 3, 1, 2] as Side[]) {
      const len = wallLength(side, room);
      for (let x = len / 2, i = 0; i < len / 10; i++, x = len / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 10) {
        const p: PlacedItem = { uid, itemId, mode: 'wall', side, x, rot: 0 };
        if (isValid(p, all, room)) return p;
      }
    }
  }
  if (def.placement.includes('surface')) {
    for (const s of all.filter((o) => o.mode === 'floor' && getFurniture(o.itemId).surfaceHeight)) {
      const sd = getFurniture(s.itemId);
      for (let z = -sd.size.d / 2; z <= sd.size.d / 2; z += 5) {
        for (let x = -sd.size.w / 2; x <= sd.size.w / 2; x += 5) {
          const p: PlacedItem = { uid, itemId, mode: 'surface', parent: s.uid, x, z, rot: 0 };
          if (isValid(p, all, room)) return p;
        }
      }
    }
  }
  if (def.placement.includes('floor')) {
    for (const rot of [0, 1] as Rot[]) {
      const f = footprint(def, rot);
      for (let z = f.d / 2; z <= room.d - f.d / 2; z += GRID_CM) {
        for (let x = f.w / 2; x <= room.w - f.w / 2; x += GRID_CM) {
          const p: PlacedItem = { uid, itemId, mode: 'floor', x, z, rot };
          if (isValid(p, all, room)) return p;
        }
      }
    }
  }
  return null;
}

const modelId = (p: PlacedItem) => { const m = getFurniture(p.itemId).model; return m.type === 'procedural' ? m.id : null; };
export const isChair = (p: PlacedItem) => p.mode === 'floor' && modelId(p) === 'chair';
export const isDesk = (p: PlacedItem) => p.mode === 'floor' && modelId(p) === 'desk';
/** Bu mesafeden (cm) yakın sandalye masaya "yaslı" sayılır ve onunla birlikte gider. */
const CARRY_CM = 150;

/**
 * Bir eşyayı günceller; masa taşınır ya da dönerse ona yaslı sandalye de (üstündeki karakterle)
 * masaya göre aynı konum ve açıda kalacak şekilde birlikte gider.
 */
export function carryAlong(items: PlacedItem[], prev: PlacedItem, next: PlacedItem): PlacedItem[] {
  const out = items.map((o) => (o.uid === next.uid ? next : o));
  if (prev.mode !== 'floor' || next.mode !== 'floor') return out;
  // Sandalye taşınır ya da dönerse masa takımı da onunla gelir: ikisi ayrılmaz
  if (isChair(prev)) {
    const desk = items.find(isDesk);
    if (!desk || desk.mode !== 'floor' || Math.hypot(prev.x - desk.x, prev.z - desk.z) > CARRY_CM) return out;
    const dRot = (next.rot - prev.rot + 4) % 4;
    if (dRot) return carryAlong(items, desk, { ...desk, rot: ((desk.rot + dRot) % 4) as Rot });
    return out.map((o) => (o.uid === desk.uid ? { ...desk, x: desk.x + next.x - prev.x, z: desk.z + next.z - prev.z } : o));
  }
  if (!isDesk(prev)) return out;
  return out.map((o) => {
    if (o.mode !== 'floor' || !isChair(o)) return o;
    const [lx, lz] = rotateLocal(o.x - prev.x, o.z - prev.z, (4 - prev.rot) % 4);
    if (Math.hypot(lx, lz) > CARRY_CM) return o;
    const [wx, wz] = rotateLocal(lx, lz, next.rot);
    return { ...o, x: next.x + wx, z: next.z + wz, rot: ((o.rot + next.rot - prev.rot + 8) % 4) as Rot };
  });
}

/** Taşınan eşya ve onunla giden sandalye yeni yerlerinde geçerli mi? */
export function moveValid(prevItems: PlacedItem[], nextItems: PlacedItem[], uid: string, room: RoomSize): boolean {
  return nextItems
    .filter((o) => o.uid === uid || ((isChair(o) || isDesk(o)) && JSON.stringify(o) !== JSON.stringify(prevItems.find((p) => p.uid === o.uid))))
    .every((o) => isValid(o, nextItems, room));
}

/** Başlangıç takımı: masa arka duvarda, pencere üstünde. */
export function starterLayout(room: RoomSize): PlacedItem[] {
  const desk: PlacedItem = { uid: newUid(), itemId: 'desk_basic', mode: 'floor', x: 0, z: 0, rot: 0 };
  [desk.x, desk.z] = snapFloor(room.w / 2, 30, getFurniture('desk_basic'), 0);
  const chair: PlacedItem = { uid: newUid(), itemId: 'chair_basic', mode: 'floor', x: 0, z: 0, rot: 0 };
  // Sandalye masanın önüne yaslanır (ızgara + mıknatıs)
  [chair.x, chair.z] = snapFloorMagnet(desk.x, desk.z + 30 + 22.5, getFurniture('chair_basic'), 0, [desk], room);
  const items: PlacedItem[] = [
    desk, chair,
    { uid: newUid(), itemId: 'computer_retro', mode: 'surface', parent: desk.uid, x: 0, z: -7, rot: 0 },
    { uid: newUid(), itemId: 'lamp_desk', mode: 'surface', parent: desk.uid, x: -45, z: -15, rot: 0 },
    { uid: newUid(), itemId: 'radio_old', mode: 'surface', parent: desk.uid, x: 40, z: -18, rot: 0 },
    { uid: newUid(), itemId: 'cup_glass', mode: 'surface', parent: desk.uid, x: 38, z: 15, rot: 0 },
    { uid: newUid(), itemId: 'window_basic', mode: 'wall', side: 0, x: desk.x, rot: 0 },
  ];
  return items;
}

/** Oda ölçüsü değişince: geçersiz kalanları yeniden yerleştir, sığmayan isteğe bağlıları depoya at. */
export function relayout(items: PlacedItem[], room: RoomSize): { items: PlacedItem[]; stored: string[] } {
  let out = items.slice();
  const stored: string[] = [];
  for (const p of items) {
    if (p.mode === 'surface') continue;
    const cur = out.find((o) => o.uid === p.uid)!;
    if (isValid(cur, out, room)) continue;
    const rest = out.filter((o) => o.uid !== p.uid);
    const spot = findFreeSpot(p.itemId, rest.filter((o) => !(o.mode === 'surface' && o.parent === p.uid)), room, p.uid);
    if (spot) out = out.map((o) => (o.uid === p.uid ? spot : o));
    else if (!getFurniture(p.itemId).required) {
      const removed = out.filter((o) => o.uid === p.uid || (o.mode === 'surface' && o.parent === p.uid));
      stored.push(...removed.map((o) => o.itemId));
      out = out.filter((o) => !removed.includes(o));
    }
  }
  return { items: out, stored };
}

export const requiredIds = FURNITURE.filter((f) => f.required).map((f) => f.id);
