import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { WeatherKind } from '../../domain/weather';
import { isRainy } from '../../domain/weather';
import { colors } from '../../theme/tokens';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { hash, roundedBox } from '../clay';
import { TAN_ELEV } from '../coords';
import { sceneState } from '../sceneState';
import { useStep } from '../stopMotion';
import { cloud } from './shapes';
import { SCENERIES, type Layer } from './sceneries';

/**
 * Pencere: duvardaki deliğe stencil maskesi + arkasında boyanmış fon + camın arkasında 3D yağmur/kar.
 * Fon yalnızca pencere açıklığından görünür (maske dışında çizilmez).
 * Koordinatlar: x pencere merkezi, y=0 denizlik, +z odanın içi. Duvar dış yüzü z = -WALL_T.
 */
const WALL_T = 0.12;
/** Katmanın ufku, pencere yüksekliğinin ~%30'unda görünsün diye derinliğe göre aşağı kaydırılır. */
export const horizon = (dz: number) => 0.42 - D(dz) * TAN_ELEV;
/**
 * Manzara tanımlarındaki "tasarım derinliği"ni gerçek derinliğe sıkıştır: katmanlar camın hemen
 * arkasında durur, böylece 45° bakışta fazla kaymazlar ama hafif paralaks kalır.
 */
const D = (dz: number) => 0.12 + Math.max(0, dz - 0.6) * 0.35;
/** Boyanmış kartonların ölçeği (pencereye göre). */
export const S = 0.5;
const NO_RAYCAST = () => {};

function stencilMat<M extends THREE.Material>(m: M, ref: number): M {
  m.stencilWrite = true;
  m.stencilRef = ref;
  m.stencilFunc = THREE.EqualStencilFunc;
  m.stencilFail = THREE.KeepStencilOp;
  m.stencilZFail = THREE.KeepStencilOp;
  m.stencilZPass = THREE.KeepStencilOp;
  return m;
}

/** Fon malzemeleri ışığa göre boyanır: gece mavi-mor, altın saatte sıcak. */
class Tinter {
  mats: { m: THREE.MeshBasicMaterial; base: THREE.Color; glow?: boolean }[] = [];
  add(color: string, ref: number, opts: { opacity?: number; glow?: boolean } = {}) {
    const m = stencilMat(new THREE.MeshBasicMaterial({ color, transparent: opts.opacity !== undefined, opacity: opts.opacity ?? 1, depthWrite: opts.opacity === undefined, fog: false }), ref);
    this.mats.push({ m, base: new THREE.Color(color), glow: opts.glow });
    return m;
  }
  apply() {
    const L = sceneState.light;
    if (!L) return;
    const night = new THREE.Color(0.22, 0.24, 0.42);
    const tint = night.lerp(new THREE.Color(1, 1, 1), L.dayFactor);
    tint.lerp(new THREE.Color(1.1, 0.82, 0.68), L.golden * 0.6);
    tint.multiplyScalar(1 - L.cloud * 0.25 * L.dayFactor);
    if (sceneState.flash > 0) tint.addScalar(sceneState.flash * 0.8);
    for (const { m, base, glow } of this.mats) {
      if (glow) continue;
      m.color.copy(base).multiply(tint);
    }
  }
}

function LayerMesh({ layer, tinter, stencil, lightsMat, order }: { layer: Layer; tinter: Tinter; stencil: number; lightsMat: THREE.Material; order: number }) {
  const geo = useMemo(() => new THREE.ShapeGeometry(layer.shapes, 6), [layer]);
  const mat = useMemo(() => tinter.add(layer.color, stencil, layer.opacity !== undefined ? { opacity: layer.opacity } : {}), [layer, tinter, stencil]);
  const lightGeo = useMemo(() => {
    if (!layer.lights?.length) return null;
    const shapes = layer.lights.map(([x, y, w, h]) => {
      const s = new THREE.Shape();
      s.moveTo(x, y); s.lineTo(x + w, y); s.lineTo(x + w, y + h); s.lineTo(x, y + h); s.closePath();
      return s;
    });
    return new THREE.ShapeGeometry(shapes);
  }, [layer]);
  const z = -WALL_T - D(layer.dz);
  return (
    <group position={[0, horizon(layer.dz), z]} scale={[S, S, 1]}>
      <mesh geometry={geo} material={mat} renderOrder={order} />
      {lightGeo && <mesh geometry={lightGeo} material={lightsMat} position={[0, 0, 0.002]} renderOrder={order + 1} />}
    </group>
  );
}

function Sky({ tinter, stencil }: { tinter: Tinter; stencil: number }) {
  const dz = 2.6;
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(10, 6, 1, 12);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
    return g;
  }, []);
  const mat = useMemo(() => stencilMat(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), stencil), [stencil]);
  const stars = useMemo(() => {
    const pts = new Float32Array(160 * 3);
    for (let i = 0; i < 160; i++) { pts[i * 3] = (hash(i, 1) - 0.5) * 9; pts[i * 3 + 1] = hash(i, 2) * 1.0 + 0.08; pts[i * 3 + 2] = 0.01; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    return g;
  }, []);
  const starMat = useMemo(() => stencilMat(new THREE.PointsMaterial({ color: '#FFF6E0', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false }), stencil), [stencil]);
  const moonMat = useMemo(() => stencilMat(new THREE.MeshBasicMaterial({ color: '#F4EBD0', transparent: true, opacity: 0, depthWrite: false }), stencil), [stencil]);
  const sunMat = useMemo(() => stencilMat(new THREE.MeshBasicMaterial({ color: '#FFD9A0', transparent: true, opacity: 0, depthWrite: false }), stencil), [stencil]);
  void tinter;
  const top = new THREE.Color(), bot = new THREE.Color(), c = new THREE.Color();
  useStep(() => {
    const L = sceneState.light;
    if (!L) return;
    top.setRGB(...L.skyTop, THREE.SRGBColorSpace);
    bot.setRGB(...L.skyBottom, THREE.SRGBColorSpace);
    if (sceneState.flash > 0) { top.lerp(new THREE.Color('#ffffff'), sceneState.flash * 0.7); bot.lerp(new THREE.Color('#ffffff'), sceneState.flash * 0.7); }
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const col = geo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = THREE.MathUtils.smoothstep(y, -0.2, 1.0);
      c.copy(bot).lerp(top, t);
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
    starMat.opacity = L.stars * 0.9;
    moonMat.opacity = (1 - L.dayFactor) * (1 - L.cloud * 0.7);
    sunMat.opacity = Math.min(1, L.golden * 1.2 + L.dayFactor * (1 - L.cloud) * 0.25) * (L.altitude > -3 ? 1 : 0);
  });
  const h = horizon(dz);
  return (
    <group position={[0, h, -WALL_T - D(dz)]}>
      <mesh geometry={geo} material={mat} position={[0, 1.6, 0]} renderOrder={-20} />
      <points geometry={stars} material={starMat} renderOrder={-19} />
      <mesh material={moonMat} position={[0.22, 0.55, 0.02]} renderOrder={-19}><circleGeometry args={[0.07, 24]} /></mesh>
      <mesh material={sunMat} position={[-0.25, 0.08, 0.015]} renderOrder={-19}><circleGeometry args={[0.1, 24]} /></mesh>
    </group>
  );
}

function Clouds({ tinter, stencil, weather }: { tinter: Tinter; stencil: number; weather: WeatherKind }) {
  const amount = weather === 'clear' ? 0 : weather === 'partly' ? 4 : 8;
  const dark = weather === 'heavyRain' || weather === 'thunder';
  const mat = useMemo(() => tinter.add(dark ? '#8C93A3' : '#F1EEEA', stencil, { opacity: weather === 'partly' ? 0.92 : 0.85 }), [tinter, stencil, dark, weather]);
  const geo = useMemo(() => {
    const shapes = Array.from({ length: amount }).flatMap((_, i) => cloud((hash(i, 7) - 0.5) * 8, 0.6 + hash(i, 8) * 1.3, 0.35 + hash(i, 9) * 0.3));
    return shapes.length ? new THREE.ShapeGeometry(shapes, 8) : null;
  }, [amount]);
  const ref = useRef<THREE.Mesh>(null);
  const reduce = useReduceMotion();
  useStep((s) => { if (ref.current && !reduce) ref.current.position.x = ((s * 0.0015) % 2) - 1; });
  if (!geo) return null;
  const dz = 2.3;
  return <group position={[0, horizon(dz), -WALL_T - D(dz)]} scale={[S, S, 1]}><mesh ref={ref} geometry={geo} material={mat} renderOrder={-15} /></group>;
}

function Ferry({ tinter, stencil }: { tinter: Tinter; stencil: number }) {
  const hull = useMemo(() => tinter.add('#F2EDE4', stencil), [tinter, stencil]);
  const chimney = useMemo(() => tinter.add('#2B2530', stencil), [tinter, stencil]);
  const ref = useRef<THREE.Group>(null);
  useStep((s) => { if (ref.current) ref.current.position.x = ((s * 0.003) % 6) - 3; });
  const dz = 1.6;
  return (
    <group position={[0, horizon(dz) - 0.06, -WALL_T - D(dz)]} scale={[S, S, 1]}>
      <group ref={ref}>
        <mesh material={hull} renderOrder={-9}><boxGeometry args={[0.36, 0.06, 0.01]} /></mesh>
        <mesh material={hull} position={[0, 0.06, 0]} renderOrder={-9}><boxGeometry args={[0.22, 0.06, 0.01]} /></mesh>
        <mesh material={chimney} position={[0.02, 0.12, 0]} renderOrder={-9}><boxGeometry args={[0.035, 0.07, 0.01]} /></mesh>
      </group>
    </group>
  );
}

function Balloons({ tinter, stencil }: { tinter: Tinter; stencil: number }) {
  const palette = [colors.clayRed, colors.clayMustard, colors.clayTeal, colors.clayPlum, colors.clayOrange];
  const mats = useMemo(() => palette.map((c) => tinter.add(c, stencil)), [tinter, stencil]); // eslint-disable-line react-hooks/exhaustive-deps
  const basket = useMemo(() => tinter.add('#6E4A33', stencil), [tinter, stencil]);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const vis = useRef<THREE.Group>(null);
  useStep((s) => {
    refs.current.forEach((g, i) => { if (g) g.position.y = 0.5 + hash(i, 3) * 1.1 + Math.sin(s * 0.02 + i) * 0.05; });
    if (vis.current) vis.current.visible = (sceneState.light?.dayFactor ?? 1) > 0.35 && (sceneState.light?.cloud ?? 0) < 0.8;
  });
  const dz = 1.9;
  return (
    <group ref={vis} position={[0, horizon(dz), -WALL_T - D(dz)]} scale={[S, S, 1]}>
      {Array.from({ length: 9 }).map((_, i) => (
        <group key={i} ref={(g) => { refs.current[i] = g; }} position={[(hash(i, 4) - 0.5) * 7, 1, 0]} scale={0.6 + hash(i, 5) * 0.6}>
          <mesh material={mats[i % mats.length]} renderOrder={-12}><circleGeometry args={[0.09, 20]} /></mesh>
          <mesh material={mats[i % mats.length]} position={[0, -0.09, 0]} renderOrder={-12}><coneGeometry args={[0.055, 0.07, 3]} /></mesh>
          <mesh material={basket} position={[0, -0.15, 0]} renderOrder={-12}><boxGeometry args={[0.035, 0.03, 0.005]} /></mesh>
        </group>
      ))}
    </group>
  );
}

/** Camın arkasında yağan 3D yağmur / kar. Adımlı (12 fps) hareket eder. */
function Precip({ weather, stencil, quality }: { weather: WeatherKind; stencil: number; quality: 'high' | 'low' }) {
  const reduce = useReduceMotion();
  const rain = isRainy(weather);
  const snow = weather === 'snow';
  const heavy = weather === 'heavyRain' || weather === 'thunder';
  const count = !rain && !snow ? 0 : Math.round((heavy ? 180 : 100) * (quality === 'low' || reduce ? 0.35 : 1));
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => (snow ? new THREE.SphereGeometry(0.014, 6, 4) : new THREE.BoxGeometry(0.005, 0.11, 0.005)), [snow]);
  const mat = useMemo(() => stencilMat(new THREE.MeshBasicMaterial({ color: snow ? '#F7F7FA' : '#B8CCE0', transparent: true, opacity: snow ? 0.95 : 0.55, depthWrite: false }), stencil), [snow, stencil]);
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => ({ x: (hash(i, 11) - 0.5) * 2.2, y: hash(i, 12) * 3.2 - 2, z: -WALL_T - 0.04 - hash(i, 13) * 0.4 })), [count]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useStep((s) => {
    const m = mesh.current;
    if (!m) return;
    const speed = snow ? 0.035 : heavy ? 0.42 : 0.3;
    seeds.forEach((p, i) => {
      let y = p.y - ((s * speed) % 3.2);
      if (y < -2) y += 3.2;
      const x = p.x + (snow ? Math.sin(s * 0.15 + i) * 0.04 : -(1.2 - y) * 0.05);
      dummy.position.set(x, y, p.z);
      dummy.rotation.set(0, 0, snow ? 0 : 0.08);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  if (!count) return null;
  return <instancedMesh ref={mesh} args={[geo, mat, count]} renderOrder={-5} frustumCulled={false} />;
}

/** Cam: hafif yansıma + yağmurda süzülen damlalar. */
function Glass({ w, h, weather }: { w: number; h: number; weather: WeatherKind }) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#CFE3EA', transparent: true, opacity: 0.1, roughness: 0.1, metalness: 0, depthWrite: false }), []);
  const dropMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#DDEBF2', transparent: true, opacity: 0.55, roughness: 0.15 }), []);
  const rain = isRainy(weather);
  const n = weather === 'heavyRain' || weather === 'thunder' ? 16 : 8;
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const reduce = useReduceMotion();
  useStep((s) => {
    refs.current.forEach((d, i) => {
      if (!d) return;
      const sp = 0.004 + hash(i, 21) * 0.01;
      const y = h - ((hash(i, 22) * h + (reduce ? 0 : s * sp)) % h);
      d.position.set((hash(i, 23) - 0.5) * (w - 0.1), y, -0.055);
      d.scale.set(1, 1 + sp * 120, 1);
    });
  });
  return (
    <group>
      <mesh material={mat} position={[0, h / 2, -0.06]} renderOrder={5}><planeGeometry args={[w, h]} /></mesh>
      {rain && Array.from({ length: n }).map((_, i) => (
        <mesh key={i} ref={(m) => { refs.current[i] = m; }} material={dropMat}><sphereGeometry args={[0.008, 8, 6]} /></mesh>
      ))}
    </group>
  );
}

/** Karda pervaz dibinde biriken kar. */
function SillSnow({ w, weather }: { w: number; weather: WeatherKind }) {
  const ref = useRef<THREE.Mesh>(null);
  const amount = useRef(0);
  useStep(() => {
    amount.current = Math.max(0, Math.min(1, amount.current + (weather === 'snow' ? 0.0015 : -0.004)));
    if (ref.current) { ref.current.visible = amount.current > 0.01; ref.current.scale.y = Math.max(0.01, amount.current); }
  });
  return (
    <mesh ref={ref} geometry={roundedBox(w - 0.08, 0.07, 0.1, 0.03)} position={[0, 0, -WALL_T + 0.05]} visible={false}>
      <meshStandardMaterial color="#F6F6F8" roughness={0.9} />
    </mesh>
  );
}

export function WindowView({ w, h, scenery, weather, stencil, quality }: { w: number; h: number; scenery: string; weather: WeatherKind; stencil: number; quality: 'high' | 'low' }) {
  const tinter = useMemo(() => new Tinter(), [scenery]); // eslint-disable-line react-hooks/exhaustive-deps
  const def = useMemo(() => (SCENERIES[scenery] ?? SCENERIES.istanbul)(), [scenery]);
  const lightsMat = useMemo(() => stencilMat(new THREE.MeshBasicMaterial({ color: colors.lampGlow, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), stencil), [stencil]);
  const fogMat = useMemo(() => tinter.add('#E9E6E4', stencil, { opacity: 0 }), [tinter, stencil]);
  const maskMat = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    m.stencilWrite = true; m.stencilRef = stencil; m.stencilFunc = THREE.AlwaysStencilFunc; m.stencilZPass = THREE.ReplaceStencilOp;
    return m;
  }, [stencil]);
  useStep((s) => {
    tinter.apply();
    const L = sceneState.light;
    if (!L) return;
    lightsMat.opacity = Math.min(1, L.cityLights * 1.1) * (0.85 + hash(3, Math.floor(s / 24)) * 0.15);
    const fog = (def.fog ?? 0) + (weather === 'fog' ? 0.55 : 0) + (weather === 'snow' ? 0.15 : 0);
    fogMat.opacity = Math.min(0.8, fog);
  });
  // Duvarın arkasındaki boyalı katmanlar tıklanmasın: yalnızca pencere açıklığı (maske) tıklanabilir.
  const root = useRef<THREE.Group>(null);
  useEffect(() => {
    root.current?.traverse((o) => { if (!o.userData.hit) o.raycast = NO_RAYCAST; });
  });
  return (
    <group ref={root}>
      {/* Maske: pencere açıklığında stencil'e yazar */}
      <mesh material={maskMat} position={[0, h / 2, 0.002]} renderOrder={-30} userData={{ hit: true }}><planeGeometry args={[w, h]} /></mesh>
      <Sky tinter={tinter} stencil={stencil} />
      <Clouds tinter={tinter} stencil={stencil} weather={weather} />
      {def.extras?.includes('balloons') && <Balloons tinter={tinter} stencil={stencil} />}
      {def.layers.map((l, i) => <LayerMesh key={`${scenery}${i}`} layer={l} tinter={tinter} stencil={stencil} lightsMat={lightsMat} order={-14 + i} />)}
      {def.extras?.includes('ferry') && <Ferry tinter={tinter} stencil={stencil} />}
      {[1.0, 1.6].map((dz) => (
        <mesh key={dz} material={fogMat} position={[0, horizon(dz) + 0.03, -WALL_T - D(dz) + 0.02]} renderOrder={-6}><planeGeometry args={[6, 0.3]} /></mesh>
      ))}
      <Precip weather={weather} stencil={stencil} quality={quality} />
      <Glass w={w} h={h} weather={weather} />
      <SillSnow w={w} weather={weather} />
    </group>
  );
}
