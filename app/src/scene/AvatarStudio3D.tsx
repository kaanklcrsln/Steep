import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { AvatarConfig } from '../store/avatar';
import { colors } from '../theme/tokens';
import { Cyl } from './models/parts';
import { AvatarBody, type Activity, type Region } from './Avatar';

/** Kameranın yaklaştığı yerler: kafa (saç, yüz, göz, aksesuar), gövde (üst), bacaklar (alt, ayakkabı). */
export type Focus = 'full' | 'head' | 'torso' | 'legs';
const FOCUS: Record<Focus, { y: number; r: number }> = {
  full: { y: 0.64, r: 3.1 },
  head: { y: 1.02, r: 1.85 },
  torso: { y: 0.7, r: 2.6 },
  legs: { y: 0.32, r: 2.3 },
};
const CAM_YAW = 0.18;
const NO_RAYCAST = () => {};

const regionOf = (o: THREE.Object3D | null): Region | null => {
  for (; o; o = o.parent) if (o.userData.region) return o.userData.region as Region;
  return null;
};

/** Seçili / üzerine gelinen bölgenin mesh'lerine ters yüzlü kabukla yumuşak bir dış çizgi. */
const outlineMat = new THREE.MeshBasicMaterial({ color: colors.accent, side: THREE.BackSide, transparent: true, opacity: 0.85, depthWrite: false });
function useOutline(root: React.RefObject<THREE.Group | null>, region: Region | null, cfg: AvatarConfig) {
  useEffect(() => {
    const g = root.current;
    if (!g || !region) return;
    const added: THREE.Mesh[] = [];
    g.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.userData.outline || regionOf(o) !== region) return;
      const shell = new THREE.Mesh(o.geometry, outlineMat);
      shell.scale.setScalar(1.09);
      shell.userData.outline = true;
      shell.raycast = NO_RAYCAST;
      o.add(shell);
      added.push(shell);
    });
    return () => added.forEach((m) => m.removeFromParent());
  }, [root, region, cfg]);
}

/** Sürükle: karakteri kendi ekseninde döndür. Tekerlek / iki parmak: yakınlaştır. */
function Gestures({ yaw, zoom, dragged }: { yaw: React.RefObject<number>; zoom: React.RefObject<number>; dragged: React.RefObject<boolean> }) {
  const el = useThree((s) => s.gl.domElement);
  useEffect(() => {
    const pts = new Map<number, { x: number; y: number }>();
    let startX = 0, startYaw = 0, pinch0 = 0, zoom0 = 1;
    const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const down = (e: PointerEvent) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { startX = e.clientX; startYaw = yaw.current; dragged.current = false; }
      if (pts.size === 2) { pinch0 = dist(); zoom0 = zoom.current; }
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && pinch0) { zoom.current = THREE.MathUtils.clamp(zoom0 * (dist() / pinch0), 0.7, 2.2); dragged.current = true; return; }
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 6) dragged.current = true;
      if (dragged.current) yaw.current = startYaw + dx * 0.012;
    };
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; };
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoom.current = THREE.MathUtils.clamp(zoom.current * Math.exp(-e.deltaY * 0.0015), 0.7, 2.2); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    el.style.touchAction = 'none';
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
    };
  }, [el, yaw, zoom, dragged]);
  return null;
}

function Rig({ focus, instant, yaw, zoom, body }: { focus: Focus; instant: boolean; yaw: React.RefObject<number>; zoom: React.RefObject<number>; body: React.RefObject<THREE.Group | null> }) {
  const cur = useRef({ y: FOCUS.full.y, r: FOCUS.full.r, yaw: 0 });
  useFrame(({ camera }, dt) => {
    const f = FOCUS[focus];
    const k = instant ? 1 : 1 - Math.exp(-dt * 6);
    const c = cur.current;
    c.y += (f.y - c.y) * k;
    c.r += (f.r / zoom.current - c.r) * k;
    c.yaw += (yaw.current - c.yaw) * (instant ? 1 : 1 - Math.exp(-dt * 12));
    camera.position.set(Math.sin(CAM_YAW) * c.r, c.y + c.r * 0.08, Math.cos(CAM_YAW) * c.r);
    camera.lookAt(0, c.y, 0);
    if (body.current) body.current.rotation.y = c.yaw;
  });
  return null;
}

export interface StudioProps {
  cfg: AvatarConfig;
  activity: Activity;
  focus: Focus;
  /** Kısa vurgu (seçilince) ya da üzerine gelinen bölge */
  highlight: Region | null;
  reduceMotion: boolean;
  onPick: (r: Region | null) => void;
  onHover: (h: { region: Region; x: number; y: number } | null) => void;
}

/** Karakter stüdyosu: ayakta duran büyük karakter, kil kaide; bölgeye dokun, seç. */
export function StudioCanvas({ cfg, activity, focus, highlight, reduceMotion, onPick, onHover }: StudioProps) {
  const yaw = useRef(0);
  const zoom = useRef(1);
  const dragged = useRef(false);
  const body = useRef<THREE.Group>(null);
  useOutline(body, highlight, cfg);

  const pick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (dragged.current) return;
    onPick(regionOf(e.object));
  };
  const hover = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const r = regionOf(e.object);
    if (r) onHover({ region: r, x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY });
    if (typeof document !== 'undefined') document.body.style.cursor = r ? 'pointer' : 'default';
  };

  return (
    <Canvas
      shadows="percentage" camera={{ position: [0, 1, 3], fov: 30, near: 0.05, far: 50 }} gl={{ alpha: true }}
      onPointerMissed={() => { if (!dragged.current) onPick(null); }}
      style={{ background: 'transparent' }}
    >
      <Gestures yaw={yaw} zoom={zoom} dragged={dragged} />
      <Rig focus={focus} instant={reduceMotion} yaw={yaw} zoom={zoom} body={body} />
      <hemisphereLight args={['#FFE6CC', '#3A3046', 1.15]} />
      <directionalLight position={[1.6, 3.2, 2.4]} intensity={2.3} castShadow shadow-mapSize={[1024, 1024]} />
      <pointLight position={[-1.4, 1.4, 1]} intensity={1.6} color={colors.lampGlow} />
      {/* sade kil kaide */}
      <Cyl rt={0.5} h={0.08} seg={40} color="#4A3F55" position={[0, -0.04, 0]} receiveShadow raycast={NO_RAYCAST} />
      <group ref={body}>
        <group
          onClick={pick} onPointerMove={hover}
          onPointerOut={() => { onHover(null); if (typeof document !== 'undefined') document.body.style.cursor = 'default'; }}
        >
          <AvatarBody cfg={cfg} activity={activity} lookYaw={null} />
        </group>
      </group>
    </Canvas>
  );
}

/* ---------- Küçük resimler: gizli tek bir canvas'ta parçanın gerçek modeli çizilir, önbelleğe alınır ---------- */

export type Shot = 'head' | 'face' | 'torso' | 'legs' | 'feet';
const SHOTS: Record<Shot, { pos: [number, number, number]; look: [number, number, number] }> = {
  head: { pos: [0.42, 1.2, 1.05], look: [0, 1.05, 0] },
  face: { pos: [0.12, 1.06, 0.82], look: [0, 1.03, 0] },
  torso: { pos: [0.45, 0.82, 1.4], look: [0, 0.68, 0] },
  legs: { pos: [0.45, 0.42, 1.45], look: [0, 0.28, 0] },
  feet: { pos: [0.35, 0.22, 0.62], look: [0, 0.04, 0.02] },
};
interface Job { key: string; cfg: AvatarConfig; shot: Shot }
const cache = new Map<string, string>();
const queue: Job[] = [];
const queued = new Set<string>();
const subs = new Set<() => void>();
let version = 0;
const emit = () => { version++; subs.forEach((f) => f()); };

export function thumbKey(cfg: AvatarConfig, shot: Shot) { return `${shot}|${JSON.stringify(cfg)}`; }
export function requestThumb(cfg: AvatarConfig, shot: Shot): string {
  const key = thumbKey(cfg, shot);
  if (!cache.has(key) && !queued.has(key)) { queued.add(key); queue.push({ key, cfg, shot }); emit(); }
  return key;
}
export const getThumb = (key: string) => cache.get(key);
/** Önbellek değişince yeniden çizer. */
export function useThumbVersion() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => version);
}

function Shooter({ job }: { job: Job }) {
  const { gl, camera, advance } = useThree();
  useEffect(() => {
    const s = SHOTS[job.shot];
    camera.position.set(...s.pos);
    camera.lookAt(...s.look);
    const id = requestAnimationFrame(() => {
      advance(performance.now());
      cache.set(job.key, gl.domElement.toDataURL('image/png'));
      queue.shift();
      queued.delete(job.key);
      emit();
    });
    return () => cancelAnimationFrame(id);
  }, [job, gl, camera, advance]);
  return <AvatarBody cfg={job.cfg} activity="stand" lookYaw={null} still />;
}

/** Web'de çalışır (toDataURL). Native'de kartlar ad etiketine düşer. */
export function Thumbnailer() {
  useThumbVersion();
  const job = queue[0];
  return (
    <div style={{ position: 'absolute', left: -10000, top: 0, width: 160, height: 160, pointerEvents: 'none' }} aria-hidden>
      <Canvas frameloop="never" dpr={2} gl={{ preserveDrawingBuffer: true, alpha: true }} camera={{ fov: 30, near: 0.05, far: 20 }}>
        <hemisphereLight args={['#FFE6CC', '#3A3046', 1.2]} />
        <directionalLight position={[1.6, 3.2, 2.4]} intensity={2.2} />
        <pointLight position={[-1.4, 1.4, 1]} intensity={1.4} color={colors.lampGlow} />
        {job && <Shooter key={job.key} job={job} />}
      </Canvas>
    </div>
  );
}
