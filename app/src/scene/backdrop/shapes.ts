import * as THREE from 'three';

/**
 * Boyanmış fon (stop-motion setlerindeki gibi düz, katmanlı kartonlar) için şekil yardımcıları.
 * Koordinatlar metre; y=0 o katmanın ufuk çizgisi.
 */
export const BOTTOM = -6;

export function rect(x: number, y: number, w: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(x, y); s.lineTo(x + w, y); s.lineTo(x + w, y + h); s.lineTo(x, y + h); s.closePath();
  return s;
}
/** Zemine kadar inen dikdörtgen (bina, kule gövdesi). */
export const block = (x: number, w: number, h: number) => rect(x, BOTTOM, w, h - BOTTOM);

export function dome(cx: number, y: number, r: number, squash = 1): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(cx - r, y);
  s.absellipse(cx, y, r, r * squash, Math.PI, 0, true, 0);
  s.lineTo(cx - r, y);
  return s;
}
export function circle(cx: number, cy: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(cx, cy, r, 0, Math.PI * 2, false);
  return s;
}
export function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(x0, y0); s.lineTo(x1, y1); s.lineTo(x2, y2); s.closePath();
  return s;
}
/** Minare: ince gövde, şerefe, sivri külah. */
export function minaret(cx: number, base: number, h: number, w = 0.045): THREE.Shape[] {
  return [
    rect(cx - w / 2, base, w, h),
    rect(cx - w * 0.85, base + h * 0.72, w * 1.7, w * 0.6),
    tri(cx - w * 0.6, base + h, cx + w * 0.6, base + h, cx, base + h + w * 3.2),
  ];
}
/** Kubbeli cami silueti. */
export function mosque(cx: number, base: number, r: number): THREE.Shape[] {
  return [
    rect(cx - r * 1.6, BOTTOM, r * 3.2, base + r * 0.55 - BOTTOM),
    dome(cx, base + r * 0.55, r, 0.85),
    rect(cx - r * 0.06, base + r * 0.55 + r * 0.82, r * 0.12, r * 0.3),
    dome(cx - r * 1.05, base + r * 0.55, r * 0.5, 0.8),
    dome(cx + r * 1.05, base + r * 0.55, r * 0.5, 0.8),
    ...minaret(cx - r * 1.75, base, r * 2.4),
    ...minaret(cx + r * 1.75, base, r * 2.4),
  ];
}
/** Tepe/dağ çizgisi: (x, y) noktaları, alta kapanır. */
export function ridge(points: [number, number][], smooth = true): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(points[0][0], BOTTOM);
  s.lineTo(points[0][0], points[0][1]);
  if (smooth) {
    for (let i = 1; i < points.length; i++) {
      const [px, py] = points[i - 1];
      const [x, y] = points[i];
      s.quadraticCurveTo(px + (x - px) * 0.5, py + (y - py) * 0.1 + 0.02, x, y);
    }
  } else points.slice(1).forEach(([x, y]) => s.lineTo(x, y));
  s.lineTo(points[points.length - 1][0], BOTTOM);
  s.closePath();
  return s;
}
export function sineRidge(x0: number, x1: number, base: number, amp: number, freq: number, phase: number): THREE.Shape {
  const pts: [number, number][] = [];
  for (let x = x0; x <= x1 + 1e-6; x += 0.1) pts.push([x, base + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.3 + phase * 1.7) * amp * 0.35]);
  return ridge(pts, false);
}
/** Peri bacası: yuvarlak tepeli koni + koyu şapka. */
export function chimney(cx: number, base: number, h: number, w: number): { body: THREE.Shape; cap: THREE.Shape } {
  const s = new THREE.Shape();
  s.moveTo(cx - w, BOTTOM);
  s.lineTo(cx - w, base);
  s.quadraticCurveTo(cx - w * 0.7, base + h * 0.6, cx - w * 0.35, base + h);
  s.lineTo(cx + w * 0.35, base + h);
  s.quadraticCurveTo(cx + w * 0.7, base + h * 0.6, cx + w, base);
  s.lineTo(cx + w, BOTTOM);
  s.closePath();
  return { body: s, cap: dome(cx, base + h - 0.01, w * 0.55, 0.6) };
}
export function pine(cx: number, base: number, h: number): THREE.Shape[] {
  return [0, 1, 2].map((i) => tri(cx - h * (0.32 - i * 0.07), base + i * h * 0.28, cx + h * (0.32 - i * 0.07), base + i * h * 0.28, cx, base + h * (0.45 + i * 0.27)));
}
/** Bulut: birkaç dairenin birleşimi. */
export function cloud(cx: number, cy: number, s: number): THREE.Shape[] {
  return [circle(cx, cy, s * 0.5), circle(cx + s * 0.45, cy - s * 0.08, s * 0.38), circle(cx - s * 0.45, cy - s * 0.1, s * 0.34), rect(cx - s * 0.75, cy - s * 0.42, s * 1.5, s * 0.3)];
}
