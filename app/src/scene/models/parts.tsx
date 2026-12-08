import type { ReactElement } from 'react';
import * as THREE from 'three';
import type { ThreeElements } from '@react-three/fiber';
import { cachedGeo, clay, roundedBox, type ClayOpts } from '../clay';

type MeshProps = Omit<ThreeElements['mesh'], 'args'>;
type V3 = [number, number, number];

/** Yuvarlatılmış kil kutu. size metre: [en, yükseklik, derinlik]. */
export function RB({ size, r = 0.02, color, mat, ...rest }: MeshProps & { size: V3; r?: number; color?: string; mat?: THREE.Material; matOpts?: ClayOpts }) {
  return <mesh geometry={roundedBox(size[0], size[1], size[2], r)} material={mat ?? clay(color ?? '#ccc')} castShadow receiveShadow {...rest} />;
}

/** Kil top. scale verilirse yarıçapla çarpılır (ör. r=0.1, scale=[1, 0.5, 1] → basık top). */
export function Ball({ r, color, mat, seg = 20, scale, ...rest }: Omit<MeshProps, 'scale'> & { r: number; color?: string; mat?: THREE.Material; seg?: number; scale?: V3 }) {
  const g = cachedGeo(`sph${seg}`, () => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75)));
  const sc: V3 = scale ? [scale[0] * r, scale[1] * r, scale[2] * r] : [r, r, r];
  return <mesh geometry={g} material={mat ?? clay(color ?? '#ccc')} scale={sc} castShadow receiveShadow {...rest} />;
}

/** Kapsül (kol, bacak, saç şeridi): y ekseni boyunca, merkez orijinde. */
export function Capsule({ r, len, color, mat, ...rest }: MeshProps & { r: number; len: number; color?: string; mat?: THREE.Material }) {
  const g = cachedGeo(`cap${r.toFixed(3)}_${len.toFixed(3)}`, () => new THREE.CapsuleGeometry(r, len, 6, 12));
  return <mesh geometry={g} material={mat ?? clay(color ?? '#ccc')} castShadow receiveShadow {...rest} />;
}

export function Cyl({ rt, rb, h, color, mat, seg = 24, open = false, ...rest }: MeshProps & { rt: number; rb?: number; h: number; color?: string; mat?: THREE.Material; seg?: number; open?: boolean }) {
  const g = cachedGeo(`cyl${rt}_${rb ?? rt}_${h}_${seg}_${open}`, () => new THREE.CylinderGeometry(rt, rb ?? rt, h, seg, 1, open));
  return <mesh geometry={g} material={mat ?? clay(color ?? '#ccc')} castShadow receiveShadow {...rest} />;
}

/** Profilden döndürülmüş, tombul kil gövde (puf, saksı). pts: [yarıçap, y] */
export function Lathe({ pts, color, mat, ...rest }: MeshProps & { pts: [number, number][]; color?: string; mat?: THREE.Material }) {
  const key = `lathe${pts.map((p) => p.join(',')).join(';')}`;
  const g = cachedGeo(key, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 28));
  return <mesh geometry={g} material={mat ?? clay(color ?? '#ccc')} castShadow receiveShadow {...rest} />;
}

/** Kil şeridi: eğri boyunca tüp (saç, anten, kablo). */
export function Strip({ points, r, color, mat, ...rest }: MeshProps & { points: V3[]; r: number; color?: string; mat?: THREE.Material }) {
  const key = `strip${r}_${points.map((p) => p.map((v) => v.toFixed(3)).join(',')).join(';')}`;
  const g = cachedGeo(key, () => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(curve, 16, r, 8, false);
  });
  return <mesh geometry={g} material={mat ?? clay(color ?? '#ccc')} castShadow {...rest} />;
}

/** Yedi parçalı kil rakam ekranı (font gerektirmez). */
const SEG: Record<string, string> = {
  '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', ' ': '',
};
export function SegText({ text, h, mat }: { text: string; h: number; mat: THREE.Material }) {
  const w = h * 0.55, t = h * 0.13, gap = h * 0.22;
  const segs: { x: number; y: number; horiz: boolean }[] = [];
  let x = 0;
  const items: ReactElement[] = [];
  for (const ch of text) {
    if (ch === ':') {
      items.push(<mesh key={`c${x}a`} geometry={roundedBox(t, t, t * 0.6, t * 0.3)} material={mat} position={[x + t / 2, h * 0.27, 0]} />);
      items.push(<mesh key={`c${x}b`} geometry={roundedBox(t, t, t * 0.6, t * 0.3)} material={mat} position={[x + t / 2, -h * 0.27, 0]} />);
      x += t + gap * 0.6;
      continue;
    }
    for (const s of SEG[ch] ?? '') {
      const cx = x + w / 2;
      const map: Record<string, [number, number, boolean]> = {
        a: [cx, h / 2, true], g: [cx, 0, true], d: [cx, -h / 2, true],
        f: [x, h / 4, false], b: [x + w, h / 4, false], e: [x, -h / 4, false], c: [x + w, -h / 4, false],
      };
      const [px, py, horiz] = map[s];
      segs.push({ x: px, y: py, horiz });
    }
    x += w + gap;
  }
  const total = x - gap;
  segs.forEach((s, i) => items.push(
    <mesh key={i} geometry={roundedBox(s.horiz ? w : t, s.horiz ? t : h / 2, t * 0.6, t * 0.3)} material={mat} position={[s.x, s.y, 0]} />,
  ));
  return <group position={[-total / 2, 0, 0]}>{items}</group>;
}
