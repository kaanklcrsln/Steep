import type { LightState } from '../domain/lighting';

/** Sahne içi paylaşılan, her karede güncellenen değerler (React yeniden çizimi tetiklemez). */
export const sceneState: {
  light: LightState | null; target: LightState | null; lampOn: boolean; flash: number;
  /** Kameranın takip ettiği nokta (avatar). yaw: kameranın hedefe göre durduğu yön (avatarın arkası). */
  anchor: { x: number; z: number; yaw: number } | null;
  /** Kameranın o anki yatay açısı. */
  camYaw: number;
  /** Bilgisayar ekranının merkezi (m); ekran açıkken kamera buraya yaklaşır. */
  focus: { x: number; y: number; z: number; yaw: number } | null;
} = {
  focus: null,
  anchor: null,
  camYaw: Math.PI / 4,
  light: null,
  target: null,
  lampOn: false,
  flash: 0,
};
