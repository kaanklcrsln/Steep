import type { RoomSize, Side } from '../domain/room';

/** Oda cm koordinatı → sahne metresi (oda merkezi orijin). */
export const toWorld = (x: number, z: number, room: RoomSize): [number, number] => [x / 100 - room.w / 200, z / 100 - room.d / 200];
export const fromWorld = (wx: number, wz: number, room: RoomSize): [number, number] => [(wx + room.w / 200) * 100, (wz + room.d / 200) * 100];

/** Döndürme düğmesinin bir adımı (45°). camRot kesirli olabilir (sürükleyerek döndürme). */
export const CAM_STEP = Math.PI / 4;

/** Kamera konumuna göre görünen duvarlar: kameranın arkasında / çok yakınında kalan duvar gizlenir. */
export function sidesVisibleFrom(camX: number, camZ: number, room: RoomSize): Side[] {
  const W = room.w / 200, D = room.d / 200, m = 0.3;
  const hidden = [camZ < -D + m, camX > W - m, camZ > D - m, camX < -W + m];
  return ([0, 1, 2, 3] as Side[]).filter((s) => !hidden[s]);
}

/** Kamera eğimi (derece). Pencere fonundaki katmanların ufku buna göre hesaplanır. */
export const CAMERA_ELEV_DEG = 20;
export const TAN_ELEV = Math.tan((CAMERA_ELEV_DEG * Math.PI) / 180);
