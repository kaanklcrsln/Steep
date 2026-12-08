import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import type { WeatherKind } from '../../domain/weather';
import { isRainy } from '../../domain/weather';
import { useSettings } from '../../store/settings';
import { useUi } from '../../store/ui';
import { colors } from '../../theme/tokens';
import { useEffectiveWeather } from '../../hooks/useEffectiveWeather';
import { useQuality } from '../../hooks/useQuality';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { hash } from '../clay';
import { sceneState } from '../sceneState';
import { useStep } from '../stopMotion';
import { cloud } from './shapes';
import { SCENERIES, type Layer } from './sceneries';

/**
 * Sayfa arka planı: penceredeki manzaranın kısılmış hâli (gökyüzü, siluet, şehir ışıkları)
 * ve düşük opaklıkta yağmur/kar. Ayrı bir sahnede, ekran uzayında çizilir; oda sahnesi
 * hemen ardından üstüne çizilir. Dikkat dağıtmasın diye renkler gece zeminine doğru bastırılır.
 */
const NIGHT = new THREE.Color(colors.night);
/** Renklerin gece zeminine ne kadar bastırılacağı (0 = penceredeki gibi, 1 = tamamen zemin). */
const MUTE = 0.6;
const HORIZON = -0.5;

type Mat = THREE.MeshBasicMaterial;

/** Gündüz/gece/altın saat tonuna göre boyayıp zemine bastır. */
class Muter {
  list: { m: Mat; base: THREE.Color; mute: number }[] = [];
  add(color: string, opts: { opacity?: number; mute?: number } = {}): Mat {
    const m = new THREE.MeshBasicMaterial({ color, transparent: opts.opacity !== undefined, opacity: opts.opacity ?? 1, depthWrite: false, depthTest: false, fog: false });
    this.list.push({ m, base: new THREE.Color(color), mute: opts.mute ?? MUTE });
    return m;
  }
  apply() {
    const L = sceneState.light;
    if (!L) return;
    const tint = new THREE.Color(0.22, 0.24, 0.42).lerp(new THREE.Color(1, 1, 1), L.dayFactor);
    tint.lerp(new THREE.Color(1.1, 0.82, 0.68), L.golden * 0.6);
    for (const { m, base, mute } of this.list) m.color.copy(base).multiply(tint).lerp(NIGHT, mute);
  }
}

function Sky({ aspect }: { aspect: number }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 2.2, 1, 12);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, depthWrite: false, depthTest: false }), []);
  const stars = useMemo(() => {
    const pts = new Float32Array(220 * 3);
    for (let i = 0; i < 220; i++) { pts[i * 3] = (hash(i, 31) - 0.5) * 2; pts[i * 3 + 1] = hash(i, 32) * 1.1 - 0.15; pts[i * 3 + 2] = 0; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    return g;
  }, []);
  const starMat = useMemo(() => new THREE.PointsMaterial({ color: '#FFF6E0', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, depthTest: false }), []);
  const moonMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#E9E0C8', transparent: true, opacity: 0, depthWrite: false, depthTest: false }), []);
  const top = useMemo(() => new THREE.Color(), []), bot = useMemo(() => new THREE.Color(), []), c = useMemo(() => new THREE.Color(), []);
  useStep(() => {
    const L = sceneState.light;
    if (!L) return;
    top.setRGB(...L.skyTop, THREE.SRGBColorSpace).lerp(NIGHT, 0.62);
    bot.setRGB(...L.skyBottom, THREE.SRGBColorSpace).lerp(NIGHT, 0.5);
    if (sceneState.flash > 0) { top.lerp(new THREE.Color('#ffffff'), sceneState.flash * 0.25); bot.lerp(new THREE.Color('#ffffff'), sceneState.flash * 0.25); }
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const col = geo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      c.copy(bot).lerp(top, THREE.MathUtils.smoothstep(pos.getY(i), -0.6, 1.1));
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
    starMat.opacity = L.stars * 0.45;
    moonMat.opacity = (1 - L.dayFactor) * (1 - L.cloud * 0.7) * 0.55;
  });
  return (
    <group>
      <mesh geometry={geo} material={mat} scale={[aspect * 2 + 0.2, 1, 1]} renderOrder={0} />
      <points geometry={stars} material={starMat} scale={[aspect, 1, 1]} renderOrder={1} />
      <mesh material={moonMat} position={[aspect * 0.62, 0.62, 0]} renderOrder={1}><circleGeometry args={[0.055, 28]} /></mesh>
    </group>
  );
}

function Skyline({ layers, k, muter, lightsMat }: { layers: Layer[]; k: number; muter: Muter; lightsMat: Mat }) {
  const meshes = useMemo(() => layers.map((l) => ({
    geo: new THREE.ShapeGeometry(l.shapes, 6),
    mat: muter.add(l.color, { mute: MUTE + (0.25 - Math.min(0.25, (l.dz - 0.7) * 0.12)) * 0.4 }),
    lights: l.lights?.length ? new THREE.ShapeGeometry(l.lights.map(([x, y, w, h]) => {
      const s = new THREE.Shape();
      s.moveTo(x, y); s.lineTo(x + w, y); s.lineTo(x + w, y + h); s.lineTo(x, y + h); s.closePath();
      return s;
    })) : null,
  })), [layers, muter]);
  return (
    <group position={[0, HORIZON, 0]} scale={[k, k, 1]}>
      {meshes.map((m, i) => (
        <group key={i}>
          <mesh geometry={m.geo} material={m.mat} renderOrder={10 + i * 2} />
          {m.lights && <mesh geometry={m.lights} material={lightsMat} renderOrder={11 + i * 2} />}
        </group>
      ))}
    </group>
  );
}

function Clouds({ weather, aspect, muter }: { weather: WeatherKind; aspect: number; muter: Muter }) {
  const n = weather === 'clear' ? 0 : weather === 'partly' ? 4 : 7;
  const dark = weather === 'heavyRain' || weather === 'thunder';
  const mat = useMemo(() => muter.add(dark ? '#8C93A3' : '#F1EEEA', { opacity: 0.35, mute: 0.5 }), [muter, dark]);
  const geo = useMemo(() => {
    if (!n) return null;
    return new THREE.ShapeGeometry(Array.from({ length: n }).flatMap((_, i) => cloud((hash(i, 41) - 0.5) * 4, 0.15 + hash(i, 42) * 0.7, 0.18 + hash(i, 43) * 0.16)), 8);
  }, [n]);
  const ref = useRef<THREE.Mesh>(null);
  const reduce = useReduceMotion();
  useStep((s) => { if (ref.current && !reduce) ref.current.position.x = ((s * 0.0008) % 1) - 0.5; });
  if (!geo) return null;
  return <mesh ref={ref} geometry={geo} material={mat} scale={[Math.max(1, aspect / 1.5), 1, 1]} renderOrder={5} />;
}

/** Ekran boyu yağmur / kar, düşük opaklık. Hareketi azalt açıksa gösterilmez. */
function Precip({ weather, aspect, quality }: { weather: WeatherKind; aspect: number; quality: 'high' | 'low' }) {
  const reduce = useReduceMotion();
  const rain = isRainy(weather), snow = weather === 'snow';
  const heavy = weather === 'heavyRain' || weather === 'thunder';
  const count = reduce || (!rain && !snow) ? 0 : Math.round((snow ? 130 : heavy ? 170 : 110) * (quality === 'low' ? 0.4 : 1));
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => (snow ? new THREE.CircleGeometry(0.0055, 8) : new THREE.PlaneGeometry(0.0022, 0.055)), [snow]);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: snow ? '#F4F2F8' : '#AFC4DC', transparent: true, opacity: snow ? 0.32 : heavy ? 0.2 : 0.15, depthWrite: false, depthTest: false }), [snow, heavy]);
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => ({ x: hash(i, 51) * 2 - 1, y: hash(i, 52) * 2.4 - 1.2, s: 0.6 + hash(i, 53) * 0.8 })), [count]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useStep((step) => {
    const m = mesh.current;
    if (!m) return;
    const speed = snow ? 0.012 : heavy ? 0.16 : 0.11;
    seeds.forEach((p, i) => {
      let y = p.y - ((step * speed * p.s) % 2.4);
      if (y < -1.2) y += 2.4;
      const x = p.x * aspect * 1.05 + (snow ? Math.sin(step * 0.08 + i) * 0.02 : -(1.2 - y) * 0.03);
      dummy.position.set(x, y, 0);
      dummy.rotation.set(0, 0, snow ? 0 : 0.12);
      dummy.scale.setScalar(snow ? p.s : 1);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  if (!count) return null;
  return <instancedMesh ref={mesh} args={[geo, mat, count]} renderOrder={50} frustumCulled={false} />;
}

function Content({ aspect }: { aspect: number }) {
  const saved = useSettings((s) => s.scenery);
  const scenery = useUi((s) => s.preview?.scenery) ?? saved;
  const weather = useEffectiveWeather();
  const quality = useQuality();
  const muter = useMemo(() => new Muter(), [scenery]); // eslint-disable-line react-hooks/exhaustive-deps
  const def = useMemo(() => (SCENERIES[scenery] ?? SCENERIES.istanbul)(), [scenery]);
  const lightsMat = useMemo(() => new THREE.MeshBasicMaterial({ color: colors.lampGlow, transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false }), []);
  const fogMat = useMemo(() => muter.add('#E9E6E4', { opacity: 0, mute: 0.45 }), [muter]);
  useStep(() => {
    muter.apply();
    const L = sceneState.light;
    if (!L) return;
    lightsMat.opacity = Math.min(1, L.cityLights) * 0.45;
    fogMat.opacity = Math.min(0.35, (def.fog ?? 0) * 0.5 + (weather === 'fog' ? 0.3 : 0) + (weather === 'snow' ? 0.08 : 0));
  });
  // Siluet, ekran genişliğine yayılsın (tasarım koordinatları ~ -3.5..3.5).
  const k = Math.max(0.2, (aspect * 2) / 6.5);
  return (
    <group>
      <Sky aspect={aspect} />
      <Clouds weather={weather} aspect={aspect} muter={muter} />
      <Skyline layers={def.layers} k={k} muter={muter} lightsMat={lightsMat} />
      <mesh material={fogMat} position={[0, HORIZON + 0.04, 0]} renderOrder={40}><planeGeometry args={[aspect * 2 + 0.2, 0.22]} /></mesh>
      <Precip weather={weather} aspect={aspect} quality={quality} />
    </group>
  );
}

/** Arka plan sahnesini ayrı kamerayla önce çizer, ardından oda sahnesini üstüne çizer. */
export function PageBackdrop() {
  const bgScene = useMemo(() => {
    const s = new THREE.Scene();
    s.background = new THREE.Color(colors.night);
    return s;
  }, []);
  const bgCam = useMemo(() => new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10), []);
  const size = useThree((s) => s.size);
  const aspect = size.width / Math.max(1, size.height);
  useEffect(() => {
    bgCam.left = -aspect; bgCam.right = aspect; bgCam.top = 1; bgCam.bottom = -1;
    bgCam.updateProjectionMatrix();
  }, [aspect, bgCam]);
  useFrame(({ gl, scene, camera }) => {
    gl.autoClear = false;
    gl.clear(true, true, true);
    gl.render(bgScene, bgCam);
    gl.clear(false, true, true);
    gl.render(scene, camera);
  }, 1);
  return createPortal(<Content aspect={aspect} />, bgScene);
}
