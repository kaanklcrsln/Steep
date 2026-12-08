import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { APP } from '../config';

/**
 * Kil malzemesi: mat, hafif pürüzlü, parmak izi ve şekillendirme izli.
 * Dokular DataTexture ile piksel piksel üretilir (DOM canvas yok), böylece aynı kod mobilde de çalışır.
 */
export const FPS = APP.render.stopMotionFps;

function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function valueNoise(size: number, cells: number, r: () => number): Float32Array {
  const g = Array.from({ length: (cells + 1) * (cells + 1) }, r);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells, fy = (y / size) * cells;
      const ix = Math.floor(fx), iy = Math.floor(fy);
      const tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const i = (xx: number, yy: number) => g[(yy % cells) * (cells + 1) + (xx % cells)];
      const a = i(ix, iy) + (i(ix + 1, iy) - i(ix, iy)) * sx;
      const b = i(ix, iy + 1) + (i(ix + 1, iy + 1) - i(ix, iy + 1)) * sx;
      out[y * size + x] = a + (b - a) * sy;
    }
  }
  return out;
}

function toTexture(size: number, fill: (x: number, y: number) => [number, number, number]): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [r, g, b] = fill(x, y);
    const i = (y * size + x) * 4;
    data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

let bump: THREE.DataTexture | null = null;
/** Parmak izi halkaları + yoğurma çukurları. Kaynama (boil) için ofseti her adımda kayar. */
export function clayBump(): THREE.DataTexture {
  if (bump) return bump;
  const S = 256;
  const r = rng(42);
  const n1 = valueNoise(S, 8, r);
  const n2 = valueNoise(S, 32, r);
  const prints = Array.from({ length: 7 }, () => ({ x: r() * S, y: r() * S, rad: 18 + r() * 26, f: 1.4 + r() * 0.6 }));
  bump = toTexture(S, (x, y) => {
    let v = n1[y * S + x] * 0.55 + n2[y * S + x] * 0.3;
    for (const p of prints) {
      const dx = Math.min(Math.abs(x - p.x), S - Math.abs(x - p.x));
      const dy = Math.min(Math.abs(y - p.y), S - Math.abs(y - p.y));
      const d = Math.sqrt(dx * dx + dy * dy * 1.3);
      if (d < p.rad) v += Math.sin(d * p.f) * 0.12 * (1 - d / p.rad);
    }
    const c = Math.max(0, Math.min(255, Math.round(v * 200 + 20)));
    return [c, c, c];
  });
  return bump;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export interface ClayOpts { roughness?: number; emissive?: string; emissiveIntensity?: number; opacity?: number; bump?: number }
/** Aynı renk için aynı malzeme örneğini paylaş (çizim çağrısı ve bellek tasarrufu). */
export function clay(color: string, o: ClayOpts = {}): THREE.MeshStandardMaterial {
  const key = `${color}|${o.roughness ?? ''}|${o.emissive ?? ''}|${o.emissiveIntensity ?? ''}|${o.opacity ?? ''}|${o.bump ?? ''}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color, roughness: o.roughness ?? 0.88, metalness: 0,
      bumpMap: clayBump(), bumpScale: o.bump ?? 1.2,
      emissive: o.emissive ? new THREE.Color(o.emissive) : new THREE.Color(0), emissiveIntensity: o.emissiveIntensity ?? 0,
      transparent: o.opacity !== undefined, opacity: o.opacity ?? 1,
    });
    matCache.set(key, m);
  }
  return m;
}
/** Tekil (paylaşılmayan) kil malzemesi: parlayan bardak gibi anlık değişen nesneler için. */
export function clayUnique(color: string, o: ClayOpts = {}): THREE.MeshStandardMaterial {
  const m = clay(color, o).clone();
  return m;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
export function roundedBox(w: number, h: number, d: number, r = 0.02): THREE.BufferGeometry {
  const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const key = `rb${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}_${rr.toFixed(3)}`;
  let g = geoCache.get(key);
  if (!g) { g = new RoundedBoxGeometry(w, h, d, 3, Math.max(0.001, rr)); geoCache.set(key, g); }
  return g;
}
export function cachedGeo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = geoCache.get(key) as T | undefined;
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}

/** Zemin ve duvar kaplama dokuları. */
const finishCache = new Map<string, THREE.DataTexture>();
export function finishTexture(pattern: string, base: string, accent: string): THREE.DataTexture {
  const key = `${pattern}${base}${accent}`;
  const hit = finishCache.get(key);
  if (hit) return hit;
  const S = 256;
  const b = new THREE.Color(base), a = new THREE.Color(accent);
  const r = rng(pattern.length * 977 + base.charCodeAt(2));
  const noise = valueNoise(S, 64, r);
  const mixc = (t: number, j = 0): [number, number, number] => {
    const c = b.clone().lerp(a, Math.max(0, Math.min(1, t)));
    return [c.r * 255 * (1 + j), c.g * 255 * (1 + j), c.b * 255 * (1 + j)].map((v) => Math.max(0, Math.min(255, v))) as [number, number, number];
  };
  let tex: THREE.DataTexture;
  if (pattern === 'parke') {
    const rows = 8; // 1 doku = 1,6 m → tahta eni 20 cm
    const offs = Array.from({ length: rows }, () => r());
    const tones = Array.from({ length: rows * 4 }, () => r());
    tex = toTexture(S, (x, y) => {
      const row = Math.floor((y / S) * rows);
      const ly = (y / S) * rows - row;
      const u = (x / S + offs[row]) % 1;
      const plank = Math.floor(u * 2);
      const lu = (u * 2) % 1;
      const gap = ly < 0.05 || lu < 0.012;
      const grain = Math.sin((ly * 9 + noise[y * S + x] * 3) * Math.PI) * 0.06;
      return gap ? mixc(1, -0.35) : mixc(tones[row * 4 + plank] * 0.7, grain + noise[y * S + x] * 0.06);
    });
  } else if (pattern === 'karo') {
    tex = toTexture(S, (x, y) => {
      const tx = Math.floor((x / S) * 4), ty = Math.floor((y / S) * 4);
      const lx = ((x / S) * 4) % 1, ly = ((y / S) * 4) % 1;
      if (lx < 0.04 || ly < 0.04) return mixc(0, -0.3);
      return mixc((tx + ty) % 2 ? 0.85 : 0, noise[y * S + x] * 0.05);
    });
  } else if (pattern === 'duvar-kagidi') {
    tex = toTexture(S, (x, y) => {
      const s = Math.floor((x / S) * 8) % 2;
      return mixc(s ? 0.55 : 0, noise[y * S + x] * 0.05);
    });
  } else {
    tex = toTexture(S, (x, y) => mixc(noise[y * S + x] * 0.4, (noise[y * S + x] - 0.5) * 0.05));
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  finishCache.set(key, tex);
  return tex;
}

/** Tohumlu, adım başına sabit rastgele sayı (kaynama efekti için). */
export function hash(a: number, b: number): number {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function strSeed(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}
