import type * as THREE from 'three';
import { block, chimney, circle, cloud, dome, minaret, mosque, rect, ridge, sineRidge, tri, pine } from './shapes';

/**
 * Manzara tanımları. Her katman: pencereden uzaklığı (dz, m), rengi ve şekilleri.
 * y=0 katmanın ufku; x yaklaşık -3.5..3.5 (kamera dönünce farklı kısımlar görünür).
 */
export interface Layer { dz: number; color: string; shapes: THREE.Shape[]; lights?: [number, number, number, number][]; opacity?: number }
export interface Scenery { layers: Layer[]; extras?: ('ferry' | 'balloons')[]; fog?: number; ground?: string }

function windows(x0: number, x1: number, y0: number, y1: number, cols: number, rows: number, seed: number, w = 0.03, h = 0.04): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    if (r() < 0.45) out.push([x0 + ((x1 - x0) * (i + 0.5)) / cols - w / 2, y0 + ((y1 - y0) * (j + 0.5)) / rows - h / 2, w, h]);
  }
  return out;
}

function istanbul(): Scenery {
  const roofs: THREE.Shape[] = [];
  const walls: THREE.Shape[] = [];
  const lights: [number, number, number, number][] = [];
  for (let i = 0, x = -3.6; x < 3.6; i++) {
    const w = 0.24 + ((i * 37) % 10) / 45;
    const h = -0.12 + ((i * 53) % 7) / 40;
    walls.push(block(x, w, h));
    roofs.push(tri(x - 0.02, h, x + w + 0.02, h, x + w / 2, h + 0.08));
    lights.push(...windows(x + 0.03, x + w - 0.03, h - 0.22, h - 0.04, 3, 2, i + 11, 0.03, 0.045));
    x += w + 0.02;
  }
  return {
    layers: [
      { dz: 2.0, color: '#9A93B5', shapes: [ridge([[-4, 0.05], [-2.5, 0.16], [-1, 0.1], [0.5, 0.22], [2, 0.12], [4, 0.18]])], lights: windows(-3.5, 3.5, -0.05, 0.1, 40, 2, 3, 0.015, 0.015) },
      { dz: 1.75, color: '#4F6F94', shapes: [rect(-4, -6, 8, 6.02)] },
      {
        dz: 1.35, color: '#3D3A55',
        shapes: [
          ...mosque(-0.55, -0.02, 0.24), ...mosque(1.5, -0.04, 0.17), ...mosque(-2.6, -0.03, 0.15),
          block(-1.7, 0.1, 0.42), tri(-1.72, 0.42, -1.58, 0.42, -1.65, 0.58),
          ...minaret(2.6, -0.05, 0.45), ...minaret(-3.2, -0.05, 0.38),
          ridge([[-4, -0.02], [4, -0.02]], false),
        ],
        lights: [...windows(-1.0, -0.1, -0.08, 0.1, 8, 2, 5), ...windows(1.2, 1.8, -0.06, 0.08, 5, 2, 9)],
      },
      { dz: 0.85, color: '#C9805C', shapes: roofs },
      { dz: 0.85, color: '#E2CDB0', shapes: walls, lights },
    ],
  };
}

function bogaz(): Scenery {
  const cable: THREE.Shape[] = [];
  for (let i = 0; i < 40; i++) {
    const t = i / 39, x = -1.25 + t * 2.5, y = 0.75 - 4 * 0.55 * t * (1 - t);
    cable.push(rect(x - 0.035, y, 0.07, 0.018));
    if (i % 3 === 0) cable.push(rect(x - 0.004, 0.17, 0.008, y - 0.17));
  }
  return {
    extras: ['ferry'],
    layers: [
      { dz: 2.1, color: '#7C8CA8', shapes: [ridge([[-4, 0.1], [-2, 0.3], [-0.5, 0.2], [1, 0.34], [2.5, 0.18], [4, 0.28]])], lights: windows(-3.5, 3.5, 0, 0.2, 50, 2, 7, 0.015, 0.015) },
      { dz: 1.9, color: '#4A6A8E', shapes: [rect(-4, -6, 8, 6.01)] },
      {
        dz: 1.5, color: '#6B5E6E',
        shapes: [
          block(-1.33, 0.08, 0.82), block(1.25, 0.08, 0.82), rect(-3, 0.17, 6, 0.05), ...cable,
          ridge([[-4, 0.05], [-3, 0.35], [-2.2, 0.55], [-1.6, 0.1]]),
        ],
        lights: [[-2.8, 0.2, 0.02, 0.02], [-2.5, 0.3, 0.02, 0.02], [-1.9, 0.25, 0.02, 0.02]],
      },
      { dz: 0.7, color: '#4C6648', shapes: [ridge([[1.3, -0.25], [2, 0.15], [2.6, 0.3], [3.5, 0.2], [4, 0.25]]), ...[1.7, 2.2, 2.9, 3.4].map((x) => circle(x, 0.25 + (x % 0.5) * 0.3, 0.14))] },
    ],
  };
}

function kapadokya(): Scenery {
  const mid = [-2.8, -1.9, -1.1, -0.3, 0.6, 1.4, 2.3, 3.1].map((x, i) => chimney(x, -0.05, 0.35 + (i % 3) * 0.12, 0.11 + (i % 2) * 0.03));
  const near = [-2.4, -1.4, 0.2, 1.1, 2.6].map((x, i) => chimney(x, -0.05, 0.5 + (i % 2) * 0.2, 0.17));
  return {
    extras: ['balloons'],
    layers: [
      { dz: 2.1, color: '#B07A62', shapes: [ridge([[-4, 0.1], [-3, 0.22], [-2.2, 0.22], [-1.8, 0.08], [0, 0.12], [0.6, 0.28], [1.8, 0.28], [2.2, 0.1], [4, 0.15]], false)] },
      { dz: 1.5, color: '#C98A5C', shapes: [...mid.map((c) => c.body), ridge([[-4, 0], [4, 0]], false)] },
      { dz: 1.5, color: '#7A5446', shapes: mid.map((c) => c.cap) },
      { dz: 0.8, color: '#D29A68', shapes: [...near.map((c) => c.body), ridge([[-4, -0.02], [4, 0.02]], false)], lights: [...windows(-2.5, -2.3, 0.05, 0.4, 1, 3, 4, 0.03, 0.045), ...windows(0.1, 0.3, 0.05, 0.4, 1, 3, 8, 0.03, 0.045), ...windows(2.5, 2.7, 0.05, 0.4, 1, 3, 2, 0.03, 0.045)] },
      { dz: 0.8, color: '#6A4436', shapes: near.map((c) => c.cap) },
    ],
  };
}

function karadeniz(): Scenery {
  const trees = [-3.1, -2.6, -2.2, 0.9, 1.3, 2.9, 3.3].flatMap((x, i) => pine(x, 0.02 + (i % 2) * 0.03, 0.4 + (i % 3) * 0.1));
  return {
    fog: 0.35,
    layers: [
      { dz: 2.1, color: '#5E7486', shapes: [sineRidge(-4, 4, 0.35, 0.18, 1.6, 0.3)] },
      { dz: 1.7, color: '#4E7A5E', shapes: [sineRidge(-4, 4, 0.18, 0.12, 2.3, 1.2)] },
      { dz: 1.2, color: '#5F9365', shapes: [sineRidge(-4, 4, 0.05, 0.08, 2.9, 2.2)] },
      { dz: 0.75, color: '#3F6B47', shapes: [sineRidge(-4, 4, -0.05, 0.04, 3.5, 0.5), ...trees] },
      { dz: 0.7, color: '#8B5A3C', shapes: [block(-1.1, 0.45, 0.28), block(-0.98, 0.04, 0.4)], lights: [[-1.0, 0.08, 0.07, 0.08], [-0.8, 0.08, 0.07, 0.08]] },
      { dz: 0.69, color: '#6E3B2E', shapes: [tri(-1.18, 0.27, -0.57, 0.27, -0.875, 0.45)] },
    ],
  };
}

function apartman(): Scenery {
  const far = [-3.4, -2.6, -1.9, -1.0, -0.3, 0.6, 1.4, 2.2, 3.0].map((x, i) => block(x, 0.5 + (i % 3) * 0.1, 0.35 + ((i * 7) % 5) * 0.12));
  const front: THREE.Shape[] = [block(-2.2, 1.5, 0.9), block(-0.5, 1.2, 1.1), block(0.9, 1.6, 0.8)];
  const dishes = [circle(-1.9, 0.95, 0.05), circle(0.1, 1.15, 0.05), circle(1.3, 0.85, 0.05)];
  const balconies = [-2.1, -0.4, 1.0].flatMap((x, i) => [0.18, 0.48].map((y) => rect(x, y - 0.4 + i * 0.1, 0.5 + (i % 2) * 0.3, 0.03)));
  return {
    layers: [
      { dz: 2.0, color: '#7F7A96', shapes: far, lights: windows(-3.4, 3.4, -0.2, 0.8, 34, 6, 21, 0.025, 0.035) },
      { dz: 0.95, color: '#D8B79A', shapes: [front[0]], lights: windows(-2.15, -0.75, -0.5, 0.85, 6, 6, 31, 0.08, 0.1) },
      { dz: 0.9, color: '#C9A58E', shapes: [front[1]], lights: windows(-0.45, 0.65, -0.5, 1.05, 5, 7, 41, 0.08, 0.1) },
      { dz: 0.95, color: '#E0C7A6', shapes: [front[2]], lights: windows(0.95, 2.45, -0.5, 0.75, 6, 6, 51, 0.08, 0.1) },
      { dz: 0.86, color: '#5E5868', shapes: [...balconies, ...dishes] },
    ],
  };
}

export const SCENERIES: Record<string, () => Scenery> = { istanbul, bogaz, kapadokya, karadeniz, apartman };
export { cloud, dome };
