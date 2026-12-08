import { useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useRoom } from '../store/room';
import { useUi } from '../store/ui';
import { colors } from '../theme/tokens';
import { useQuality } from '../hooks/useQuality';
import { FPS } from './clay';
import { CAMERA_ELEV_DEG, CAM_STEP, sidesVisibleFrom } from './coords';
import { sceneState } from './sceneState';
import { RoomShell } from './RoomShell';
import { Items } from './Items';
import { Lighting } from './Lighting';
import { AvatarInRoom } from './Avatar';
import { Cat } from './Cat';

/** Saniyede FPS kez çizim ister. Uygulama arka plandayken hiç çizim yapılmaz. */
function Ticker({ active }: { active: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!active) return;
    invalidate();
    const id = setInterval(() => invalidate(), 1000 / FPS);
    return () => clearInterval(id);
  }, [active, invalidate]);
  return null;
}

/**
 * Perspektif kamera, avatarın arkasından takip eder.
 * ↺/↻ 45° döndürür, boş alanda yatay sürükleme serbest döndürür; tekerlek / iki parmak mesafeyi değiştirir.
 */
function CameraRig() {
  const { camera, size, invalidate, gl } = useThree();
  const room = useRoom((s) => s.size);
  const cur = useRef<{ yaw: number; R: number; x: number; z: number; y: number } | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = gl.domElement;
    const clamp = (z: number) => Math.min(2.6, Math.max(0.7, z));
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const z = useUi.getState().zoom;
      useUi.getState().set({ zoom: clamp(z * Math.exp(-e.deltaY * 0.0015)) });
    };
    const pts = new Map<number, { x: number; y: number }>();
    let startDist = 0, startZoom = 1;
    // Tek parmak / fare ile döndürme (düzenleme modunda eşya sürüklemeye bırakılır)
    let orbit: { id: number; x0: number; rot0: number; moving: boolean } | null = null;
    const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const onDown = (e: PointerEvent) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { startDist = dist(); startZoom = useUi.getState().zoom; orbit = null; }
      else if (pts.size === 1 && !useUi.getState().editMode) orbit = { id: e.pointerId, x0: e.clientX, rot0: useUi.getState().camRot, moving: false };
    };
    const onMove = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && startDist > 0) useUi.getState().set({ zoom: clamp(startZoom * (dist() / startDist)) });
      else if (orbit && orbit.id === e.pointerId) {
        const dx = e.clientX - orbit.x0;
        if (!orbit.moving && Math.abs(dx) > 6) orbit.moving = true;
        // Ekran genişliği kadar sürükleme = 180°
        if (orbit.moving) useUi.getState().set({ camRot: orbit.rot0 - (dx / el.clientWidth) * 4 });
      }
    };
    const onUp = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) startDist = 0;
      if (orbit?.id === e.pointerId) orbit = null;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.style.touchAction = 'none';
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
    };
  }, [gl]);

  useFrame(() => {
    const ui = useUi.getState();
    const f = ui.screenOpen ? sceneState.focus : null;
    const a = f ?? sceneState.anchor ?? { x: 0, z: 0, yaw: Math.PI / 4 };
    const aspect = size.width / size.height;
    const tYaw = f ? f.yaw : a.yaw + ui.camRot * CAM_STEP;
    // Dar (dikey) ekranda biraz geri çekil ki masa ve pencere sığsın; ekran açıkken ekranın dibine gel
    const tR = f ? 0.42 : (2.7 / ui.zoom) * Math.min(1.7, Math.max(1, 1.15 / aspect));
    const tY = f ? f.y : 0.95;
    const c = cur.current ?? (cur.current = { yaw: tYaw, R: tR, x: a.x, z: a.z, y: tY });
    const dYaw = Math.atan2(Math.sin(tYaw - c.yaw), Math.cos(tYaw - c.yaw));
    c.yaw += dYaw * 0.18;
    c.R += (tR - c.R) * 0.2;
    c.x += (a.x - c.x) * 0.15;
    c.z += (a.z - c.z) * 0.15;
    c.y += (tY - c.y) * 0.15;
    sceneState.camYaw = c.yaw;

    const el = ((f ? 4 : CAMERA_ELEV_DEG) * Math.PI) / 180;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    const px = c.x + fx * c.R * Math.cos(el), pz = c.z + fz * c.R * Math.cos(el);
    camera.position.set(px, c.y + c.R * Math.sin(el), pz);
    // Avatarın biraz önüne bak: masa ve pencere kadrajın ortasında kalsın (ekran açıkken doğrudan ekrana)
    const ahead = f ? 0 : 0.45;
    camera.lookAt(c.x - fx * ahead, c.y - (f ? 0 : 0.1), c.z - fz * ahead);
    camera.updateProjectionMatrix();

    const walls = sidesVisibleFrom(px, pz, room);
    if (walls.join() !== ui.walls.join()) ui.set({ walls });
    if (Math.abs(dYaw) > 0.001 || Math.abs(tR - c.R) > 0.005 || Math.abs(a.x - c.x) + Math.abs(a.z - c.z) + Math.abs(tY - c.y) > 0.005) invalidate();
  });
  return null;
}

/** Kenarlarda hafif kararma; ekran uzayında tam ekran dörtgen (kameradan bağımsız). */
function Vignette() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { strength: { value: 0.6 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform float strength; void main(){ vec2 p = vUv - 0.5; float d = length(p * vec2(1.0, 1.15)); float a = smoothstep(0.32, 0.8, d) * strength; gl_FragColor = vec4(0.0, 0.0, 0.0, a); }',
  }), []);
  useFrame(() => { mat.uniforms.strength.value = 0.45 + 0.35 * (1 - (sceneState.light?.dayFactor ?? 0.5)); });
  return <mesh material={mat} frustumCulled={false} renderOrder={1000}><planeGeometry args={[1, 1]} /></mesh>;
}

export function RoomScene({ active }: { active: boolean }) {
  const size = useRoom((s) => s.size);
  const items = useRoom((s) => s.items);
  const floorFinish = useRoom((s) => s.floorFinish);
  const wallFinish = useRoom((s) => s.wallFinish);
  const visible = useUi((s) => s.walls);
  const editMode = useUi((s) => s.editMode);
  const quality = useQuality();

  return (
    <View style={styles.wrap} accessibilityLabel="Kil oda sahnesi" accessible>
      <Canvas
        frameloop="demand"
        shadows={quality === 'high' ? 'percentage' : false}
        dpr={quality === 'high' ? [1, 2] : 1}
        gl={{ stencil: true, antialias: true, powerPreference: 'low-power', toneMappingExposure: 1.15 }}
        camera={{ position: [3, 2, 3], fov: 50, near: 0.05, far: 200 }}
        onPointerMissed={() => useUi.getState().set({ selectedUid: null })}
      >
        <color attach="background" args={[colors.void]} />
        <Ticker active={active} />
        <CameraRig />
        <Lighting items={items} size={size} quality={quality} />
        <RoomShell size={size} items={items} floorFinish={floorFinish} wallFinish={wallFinish} visible={visible} editMode={editMode} />
        <Items size={size} visible={visible} />
        <AvatarInRoom />
        <Cat />
        <Vignette />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { ...StyleSheet.absoluteFill, backgroundColor: colors.void } });
