import { useMemo, useRef, type ComponentType, type ReactElement } from 'react';
import * as THREE from 'three';
import type { FurnitureDef } from '../../data';
import { colors } from '../../theme/tokens';
import { audio } from '../../services/audio';
import { useUi } from '../../store/ui';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { clayUnique, hash, strSeed } from '../clay';
import { useStep } from '../stopMotion';
import { sceneState } from '../sceneState';
import { Ball, Capsule, Cyl, Lathe, RB, Strip } from './parts';

/**
 * Koddan üretilmiş modeller. Her biri katalogdaki gerçek ölçüyü (def.size, cm) kullanır.
 * Kökeni: taban merkezi (y=0). Ön yüz +z. Blender modeli gelince katalogda
 * model.type = "gltf" yapılır, bu dosyaya dokunmak gerekmez.
 */
export interface ModelProps { def: FurnitureDef; uid: string }
const m = (cm: number) => cm / 100;
const col = (def: FurnitureDef, k: string, fallback: string) => def.colors?.[k] ?? fallback;

function Desk({ def }: ModelProps) {
  const w = m(def.size.w), d = m(def.size.d), h = m(def.size.h);
  const top = col(def, 'top', colors.wood), leg = col(def, 'leg', colors.woodDark);
  const lx = w / 2 - 0.06, lz = d / 2 - 0.06;
  return (
    <group>
      <RB size={[w, 0.05, d]} r={0.022} color={top} position={[0, h - 0.025, 0]} />
      {[[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]].map(([x, z], i) => (
        <RB key={i} size={[0.06, h - 0.04, 0.06]} r={0.025} color={leg} position={[x, (h - 0.04) / 2, z]} />
      ))}
      <RB size={[0.36, 0.16, d - 0.1]} r={0.02} color={top} position={[w / 2 - 0.25, h - 0.13, 0]} />
      <Ball r={0.018} color={colors.clayMustard} position={[w / 2 - 0.25, h - 0.13, d / 2 - 0.04]} />
    </group>
  );
}

function Chair({ def }: ModelProps) {
  const w = m(def.size.w), d = m(def.size.d);
  const seat = col(def, 'seat', colors.woodLight), frame = col(def, 'frame', colors.woodDark);
  const sy = 0.45, lx = w / 2 - 0.05, lz = d / 2 - 0.05;
  return (
    <group>
      <RB size={[w * 0.92, 0.07, d * 0.9]} r={0.03} color={seat} position={[0, sy, 0]} />
      {[[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]].map(([x, z], i) => (
        <RB key={i} size={[0.045, sy, 0.045]} r={0.02} color={frame} position={[x, sy / 2, z]} />
      ))}
      <RB size={[w * 0.86, 0.36, 0.05]} r={0.025} color={seat} position={[0, sy + 0.24, d / 2 - 0.04]} rotation={[0.08, 0, 0]} />
      <RB size={[0.04, 0.42, 0.04]} r={0.018} color={frame} position={[-lx, sy + 0.2, lz]} />
      <RB size={[0.04, 0.42, 0.04]} r={0.018} color={frame} position={[lx, sy + 0.2, lz]} />
    </group>
  );
}

/** Ekrandaki makale sayfası: başlık, görsel ve satırlar; satırlar yavaşça yukarı kayar (okuyor). */
const PAGE = { w: 0.27, h: 0.2, z: 0.157 };
const LINE_GAP = 0.016;
const LINES = Array.from({ length: Math.floor(PAGE.h / LINE_GAP) + 1 }, (_, i) => 0.55 + hash(i, 7) * 0.4);
const plane = new THREE.PlaneGeometry(1, 1);

function ReadingPage() {
  const reduce = useReduceMotion();
  const page = useMemo(() => new THREE.MeshBasicMaterial({ color: '#E9E1D3' }), []);
  const ink = useMemo(() => new THREE.MeshBasicMaterial({ color: '#6A6270' }), []);
  const lines = useRef<(THREE.Mesh | null)[]>([]);
  const span = LINES.length * LINE_GAP;
  const top = PAGE.h / 2 - 0.05; // başlık ve görselin altı
  useStep((_, t) => {
    const k = sceneState.light ? 0.65 + sceneState.light.monitor * 0.35 : 0.85;
    page.color.set('#E9E1D3').multiplyScalar(k);
    ink.color.set('#6A6270').multiplyScalar(k);
    const off = reduce ? 0 : (t * 0.006) % span;
    lines.current.forEach((l, i) => {
      if (!l) return;
      const y = top - ((i * LINE_GAP - off + span) % span);
      l.position.y = y;
      l.visible = y < top + 0.001 && y > -PAGE.h / 2 + 0.012;
    });
  });
  const left = -PAGE.w / 2 + 0.018;
  return (
    <group position={[0, 0, PAGE.z]}>
      <mesh geometry={plane} material={page} scale={[PAGE.w, PAGE.h, 1]} />
      <mesh geometry={plane} material={ink} position={[left + 0.06, PAGE.h / 2 - 0.02, 0.001]} scale={[0.12, 0.012, 1]} />
      {LINES.map((w, i) => {
        const lw = (PAGE.w - 0.036) * w;
        return <mesh key={i} ref={(el) => { lines.current[i] = el; }} geometry={plane} material={ink} position={[left + lw / 2, 0, 0.001]} scale={[lw, 0.005, 1]} />;
      })}
    </group>
  );
}

function Computer({ def }: ModelProps) {
  const body = col(def, 'body', colors.cream);
  const screenMat = useMemo(() => new THREE.MeshBasicMaterial({ color: col(def, 'screen', '#2B3A35') }), [def]);
  const d = m(def.size.d);
  useStep(() => {
    const light = sceneState.light;
    screenMat.color.set('#22302B').multiplyScalar(0.6 + (light ? light.monitor * 0.4 : 0.4));
  });
  return (
    <group>
      <group position={[0, 0, -d / 2 + 0.17]}>
        <RB size={[0.16, 0.03, 0.12]} r={0.012} color={body} position={[0, 0.015, 0]} />
        <RB size={[0.06, 0.06, 0.05]} r={0.015} color={body} position={[0, 0.05, 0]} />
        <RB size={[0.44, 0.34, 0.3]} r={0.05} color={body} position={[0, 0.25, 0]} />
        <RB size={[0.34, 0.25, 0.02]} r={0.02} mat={screenMat} position={[0, 0.26, 0.145]} castShadow={false} />
        <group position={[0, 0.26, 0]}>
          <ReadingPage />
        </group>
        <Ball r={0.012} color={colors.ok} position={[0.17, 0.11, 0.15]} />
      </group>
      <RB size={[0.4, 0.025, 0.13]} r={0.012} color={body} position={[0, 0.0125, d / 2 - 0.08]} />
      {Array.from({ length: 3 }).map((_, row) => (
        <RB key={row} size={[0.34, 0.012, 0.025]} r={0.006} color={colors.creamDark} position={[0, 0.03, d / 2 - 0.12 + row * 0.035]} />
      ))}
    </group>
  );
}

function Lamp({ def }: ModelProps) {
  const shade = col(def, 'shade', colors.clayOrange), base = col(def, 'base', colors.clayInk);
  const bulb = useMemo(() => clayUnique('#FFF4D6', { emissive: colors.lampGlow, emissiveIntensity: 0 }), []);
  const inner = useMemo(() => new THREE.MeshBasicMaterial({ color: colors.lampGlow, side: THREE.BackSide, toneMapped: false }), []);
  useStep(() => {
    const on = sceneState.lampOn;
    bulb.emissiveIntensity = on ? 2.2 : 0;
    inner.color.set(on ? colors.lampGlow : '#5A4030');
  });
  return (
    <group>
      <Cyl rt={0.07} rb={0.085} h={0.03} color={base} position={[0, 0.015, 0]} />
      <Strip points={[[0, 0.03, 0], [0.01, 0.2, -0.02], [0.03, 0.33, 0], [0.06, 0.36, 0.03]]} r={0.012} color={base} />
      <group position={[0.07, 0.35, 0.04]} rotation={[0.5, 0, -0.35]}>
        <Cyl rt={0.035} rb={0.085} h={0.1} color={shade} open position={[0, -0.03, 0]} />
        <Cyl rt={0.034} rb={0.083} h={0.098} mat={inner} open position={[0, -0.03, 0]} castShadow={false} />
        <Ball r={0.03} mat={bulb} position={[0, -0.05, 0]} castShadow={false} />
      </group>
    </group>
  );
}

function Radio({ def }: ModelProps) {
  const w = m(def.size.w), h = m(def.size.h), d = m(def.size.d);
  const ref = useRef<THREE.Group>(null);
  const reduce = useReduceMotion();
  useStep(() => {
    const g = ref.current;
    if (!g) return;
    const playing = useUi.getState().radioPlaying;
    const ph = playing && !reduce ? audio.beatPhase() : 0.5;
    const bump = playing ? Math.max(0, 1 - ph * 3) : 0;
    g.position.y = bump * 0.012;
    g.scale.set(1 + bump * 0.03, 1 - bump * 0.04, 1 + bump * 0.03);
  });
  const body = col(def, 'body', colors.clayRed), grill = col(def, 'grill', colors.cream);
  return (
    <group ref={ref}>
      <RB size={[w, h * 0.85, d]} r={0.04} color={body} position={[0, h * 0.425, 0]} />
      <Cyl rt={h * 0.3} h={0.02} color={grill} rotation={[Math.PI / 2, 0, 0]} position={[-w * 0.18, h * 0.43, d / 2]} />
      {[-1, 0, 1].map((i) => (
        <RB key={i} size={[h * 0.42, 0.008, 0.01]} r={0.003} color={colors.creamDark} position={[-w * 0.18, h * 0.43 + i * 0.025, d / 2 + 0.012]} />
      ))}
      <Cyl rt={0.016} h={0.02} color={colors.clayMustard} rotation={[Math.PI / 2, 0, 0]} position={[w * 0.25, h * 0.55, d / 2 + 0.005]} />
      <Cyl rt={0.016} h={0.02} color={colors.clayMustard} rotation={[Math.PI / 2, 0, 0]} position={[w * 0.25, h * 0.3, d / 2 + 0.005]} />
      <Strip points={[[w * 0.3, h * 0.85, 0], [w * 0.4, h * 1.3, -0.01], [w * 0.55, h * 1.75, -0.02]]} r={0.005} color={colors.clayInk} />
      <Ball r={0.012} color={colors.clayInk} position={[w * 0.55, h * 1.75, -0.02]} />
    </group>
  );
}

function Cup({ def }: ModelProps) {
  const h = m(def.size.h), r = m(def.size.w) / 2;
  const glass = useMemo(() => clayUnique(col(def, 'glass', '#BFE3F0'), { opacity: 0.55, roughness: 0.3, bump: 0.3 }), [def]);
  return (
    <group>
      <Cyl rt={r} rb={r * 0.82} h={h} mat={glass} position={[0, h / 2, 0]} castShadow={false} />
      <Cyl rt={r * 0.86} rb={r * 0.78} h={h * 0.6} color={colors.water} position={[0, h * 0.32, 0]} castShadow={false} />
    </group>
  );
}

function Pouf({ def }: ModelProps) {
  const r = m(def.size.w) / 2, h = m(def.size.h);
  const c = col(def, 'body', colors.clayTeal);
  return (
    <group>
      <Lathe pts={[[0, 0], [r * 0.85, 0.01], [r, h * 0.3], [r * 0.98, h * 0.75], [r * 0.8, h * 0.98], [0, h]]} color={c} />
      <Ball r={0.025} color={colors.clayMustard} position={[0, h, 0]} scale={[1, 0.48, 1]} />
    </group>
  );
}

function Bed({ def }: ModelProps) {
  const w = m(def.size.w), d = m(def.size.d);
  const frame = col(def, 'frame', colors.wood), sheet = col(def, 'sheet', colors.cream), blanket = col(def, 'blanket', colors.clayPlum);
  return (
    <group>
      <RB size={[w, 0.22, d]} r={0.04} color={frame} position={[0, 0.11, 0]} />
      <RB size={[w, 0.6, 0.06]} r={0.03} color={frame} position={[0, 0.3, -d / 2 + 0.03]} />
      <RB size={[w - 0.06, 0.16, d - 0.1]} r={0.06} color={sheet} position={[0, 0.28, 0.02]} />
      <RB size={[w - 0.02, 0.07, d * 0.62]} r={0.035} color={blanket} position={[0, 0.37, d * 0.17]} />
      <RB size={[w * 0.7, 0.09, 0.3]} r={0.045} color={colors.clayWhite} position={[0, 0.4, -d / 2 + 0.25]} />
    </group>
  );
}

function Armchair({ def }: ModelProps) {
  const w = m(def.size.w), d = m(def.size.d), h = m(def.size.h);
  const body = col(def, 'body', colors.clayTeal), cushion = col(def, 'cushion', colors.cream), leg = col(def, 'leg', colors.woodDark);
  const arm = 0.14, seatH = 0.42;
  return (
    <group>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
        <Cyl key={i} rt={0.022} rb={0.016} h={0.1} color={leg} position={[sx * (w / 2 - 0.08), 0.05, sz * (d / 2 - 0.08)]} />
      ))}
      <RB size={[w, 0.2, d]} r={0.06} color={body} position={[0, 0.2, 0]} />
      <RB size={[w - arm * 2 + 0.02, 0.12, d - 0.16]} r={0.05} color={cushion} position={[0, seatH - 0.04, 0.05]} />
      <RB size={[w, h - 0.1, 0.16]} r={0.07} color={body} position={[0, (h - 0.1) / 2 + 0.1, -d / 2 + 0.08]} />
      <RB size={[arm, 0.34, d]} r={0.06} color={body} position={[-w / 2 + arm / 2, 0.37, 0]} />
      <RB size={[arm, 0.34, d]} r={0.06} color={body} position={[w / 2 - arm / 2, 0.37, 0]} />
      <RB size={[w * 0.32, 0.22, 0.1]} r={0.05} color={colors.clayMustard} position={[w * 0.12, seatH + 0.12, -d / 2 + 0.2]} rotation={[-0.25, 0.15, 0.1]} />
    </group>
  );
}

function Plant({ def, uid }: ModelProps) {
  const h = m(def.size.h), r = m(def.size.w) / 2;
  const pot = col(def, 'pot', colors.clayRed), leaf = col(def, 'leaf', colors.clayOlive);
  const seed = strSeed(uid);
  return (
    <group>
      <Lathe pts={[[0, 0], [r * 0.7, 0], [r * 0.85, h * 0.35], [r * 0.95, h * 0.38], [r * 0.9, h * 0.42], [0, h * 0.4]]} color={pot} />
      {Array.from({ length: 7 }).map((_, i) => {
        const a = (i / 7) * Math.PI * 2 + hash(seed, i);
        const tilt = 0.5 + hash(seed, i + 9) * 0.5;
        return (
          <group key={i} position={[0, h * 0.4, 0]} rotation={[Math.cos(a) * tilt, a, Math.sin(a) * tilt]}>
            <Ball r={1} color={leaf} scale={[r * 0.35, h * 0.28, r * 0.15]} position={[0, h * 0.22, 0]} />
          </group>
        );
      })}
    </group>
  );
}

function Rug({ def }: ModelProps) {
  const w = m(def.size.w), d = m(def.size.d);
  const base = col(def, 'base', colors.clayRed), pat = col(def, 'pattern', colors.clayMustard), edge = col(def, 'edge', colors.clayNavy);
  return (
    <group>
      <RB size={[w, 0.014, d]} r={0.006} color={edge} position={[0, 0.007, 0]} />
      <RB size={[w - 0.08, 0.016, d - 0.08]} r={0.006} color={base} position={[0, 0.009, 0]} />
      {[-1, 0, 1].map((i) => (
        <RB key={i} size={[0.16, 0.018, 0.16]} r={0.006} color={pat} position={[i * w * 0.28, 0.01, 0]} rotation={[0, Math.PI / 4, 0]} />
      ))}
    </group>
  );
}

function Shelf({ def, uid }: ModelProps) {
  const w = m(def.size.w), d = m(def.size.d), h = m(def.size.h);
  const frame = col(def, 'frame', colors.woodDark);
  const seed = strSeed(uid);
  const bookColors = [colors.clayRed, colors.clayTeal, colors.clayMustard, colors.clayNavy, colors.clayPlum, colors.cream, colors.clayOlive];
  const levels = 4;
  return (
    <group>
      <RB size={[0.03, h, d]} r={0.012} color={frame} position={[-w / 2 + 0.015, h / 2, 0]} />
      <RB size={[0.03, h, d]} r={0.012} color={frame} position={[w / 2 - 0.015, h / 2, 0]} />
      <RB size={[w, h, 0.02]} r={0.01} color={frame} position={[0, h / 2, -d / 2 + 0.01]} />
      {Array.from({ length: levels + 1 }).map((_, i) => (
        <RB key={i} size={[w - 0.03, 0.025, d]} r={0.01} color={frame} position={[0, 0.02 + (i * (h - 0.04)) / levels, 0]} />
      ))}
      {Array.from({ length: levels }).flatMap((_, lvl) => {
        const y0 = 0.035 + (lvl * (h - 0.04)) / levels;
        let x = -w / 2 + 0.05;
        const out: ReactElement[] = [];
        for (let b = 0; x < w / 2 - 0.08; b++) {
          const bw = 0.03 + hash(seed, lvl * 20 + b) * 0.03;
          const bh = 0.16 + hash(seed + 1, lvl * 20 + b) * 0.1;
          if (hash(seed + 2, lvl * 20 + b) < 0.15) { x += 0.05; continue; }
          out.push(<RB key={`${lvl}-${b}`} size={[bw, bh, d * 0.75]} r={0.008} color={bookColors[Math.floor(hash(seed + 3, lvl * 20 + b) * bookColors.length)]} position={[x + bw / 2, y0 + bh / 2, 0.01]} />);
          x += bw + 0.004;
        }
        return out;
      })}
    </group>
  );
}

/** Pencere çerçevesi. Manzara ve maske Window bileşeninde (scene/backdrop). */
export function WindowFrame({ def }: ModelProps) {
  const w = m(def.size.w), h = m(def.size.h);
  const frame = col(def, 'frame', colors.clayWhite), sill = col(def, 'sill', colors.creamDark);
  const t = 0.06;
  return (
    <group>
      <RB size={[w + 0.04, t, 0.1]} r={0.025} color={frame} position={[0, h, 0.01]} />
      <RB size={[t, h, 0.1]} r={0.025} color={frame} position={[-w / 2, h / 2, 0.01]} />
      <RB size={[t, h, 0.1]} r={0.025} color={frame} position={[w / 2, h / 2, 0.01]} />
      <RB size={[w * 0.035, h, 0.06]} r={0.015} color={frame} position={[0, h / 2, -0.03]} />
      <RB size={[w, w * 0.035, 0.06]} r={0.015} color={frame} position={[0, h * 0.62, -0.03]} />
      <RB size={[w + 0.14, 0.05, 0.2]} r={0.022} color={sill} position={[0, -0.02, 0.04]} />
    </group>
  );
}

export const PROCEDURAL: Record<string, ComponentType<ModelProps>> = {
  desk: Desk, chair: Chair, computer: Computer, lamp: Lamp, radio: Radio, cup: Cup,
  pouf: Pouf, bed: Bed, plant: Plant, rug: Rug, shelf: Shelf, window: WindowFrame, armchair: Armchair,
};

/** Bilinmeyen kimlik için: ölçüye göre basit kil blok. */
export function Placeholder({ def }: ModelProps) {
  return <RB size={[m(def.size.w), m(def.size.h), m(def.size.d)]} r={0.03} color={colors.plaster} position={[0, m(def.size.h) / 2, 0]} />;
}
export { Capsule };
