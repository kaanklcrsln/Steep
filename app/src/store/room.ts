import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { APP } from '../config';
import { FURNITURE, getFurniture } from '../data';
import { PlacedItem, RoomSize, carryAlong, findFreeSpot, relayout, starterLayout } from '../domain/room';
import { storage, KEY } from './persist';

interface RoomState {
  size: RoomSize;
  floorFinish: string;
  wallFinish: string;
  items: PlacedItem[];
  /** Depodaki eşyaların katalog kimlikleri (aynı eşyadan birden fazla olabilir). */
  storage: string[];
  initialized: boolean;
  init: (size: RoomSize) => void;
  setSize: (size: RoomSize) => void;
  update: (item: PlacedItem) => void;
  storeItem: (uid: string) => boolean;
  placeFromStorage: (itemId: string) => PlacedItem | null;
  setFinish: (kind: 'floor' | 'wall', id: string) => void;
  grantAll: () => void;
}

export const useRoom = create<RoomState>()(
  persist(
    (set, get) => ({
      size: { w: APP.defaults.roomWidthM * 100, d: APP.defaults.roomDepthM * 100 },
      floorFinish: 'floor_parke',
      wallFinish: 'wall_krem',
      items: [],
      storage: [],
      initialized: false,
      init: (size) => set({ size, items: starterLayout(size), storage: [], initialized: true }),
      setSize: (size) => {
        const r = relayout(get().items, size);
        set((s) => ({ size, items: r.items, storage: [...s.storage, ...r.stored] }));
      },
      // Masa taşınınca yaslı sandalye (ve karakter) de birlikte gider
      update: (item) => set((s) => {
        const prev = s.items.find((o) => o.uid === item.uid);
        return { items: prev ? carryAlong(s.items, prev, item) : s.items };
      }),
      storeItem: (uid) => {
        const s = get();
        const p = s.items.find((o) => o.uid === uid);
        if (!p || getFurniture(p.itemId).required) return false;
        const removed = s.items.filter((o) => o.uid === uid || (o.mode === 'surface' && o.parent === uid));
        // Masa üstündekiler de depoya iner
        set({ items: s.items.filter((o) => !removed.includes(o)), storage: [...s.storage, ...removed.map((o) => o.itemId)] });
        return true;
      },
      placeFromStorage: (itemId) => {
        const s = get();
        const spot = findFreeSpot(itemId, s.items, s.size);
        if (!spot) return null;
        const idx = s.storage.indexOf(itemId);
        set({ items: [...s.items, spot], storage: s.storage.filter((_, i) => i !== idx) });
        return spot;
      },
      setFinish: (kind, id) => set(kind === 'floor' ? { floorFinish: id } : { wallFinish: id }),
      grantAll: () => {
        const s = get();
        const have = new Set([...s.items.map((i) => i.itemId), ...s.storage]);
        set({ storage: [...s.storage, ...FURNITURE.filter((f) => !have.has(f.id)).map((f) => f.id)] });
      },
    }),
    { name: KEY('room'), storage },
  ),
);
