import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as THREE from 'three';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { getFurniture, type FurnitureDef } from '../data';
import { dragTo, isChair, isDesk, isValid, worldPose, type PlacedItem, type RoomSize, type Side } from '../domain/room';
import { useRoom } from '../store/room';
import { useSettings } from '../store/settings';
import { useUi } from '../store/ui';
import { colors } from '../theme/tokens';
import { useEffectiveWeather } from '../hooks/useEffectiveWeather';
import { useQuality } from '../hooks/useQuality';
import { strSeed } from './clay';
import { fromWorld, toWorld } from './coords';
import { Boil } from './stopMotion';
import { PROCEDURAL, Placeholder } from './models/procedural';
import { GltfModel } from './models/GltfModel';
import { WindowView } from './backdrop/WindowView';
import { onInteract } from './interact';

function Model({ def, uid }: { def: FurnitureDef; uid: string }) {
  if (def.model.type === 'gltf') {
    const fallback = <Placeholder def={def} uid={uid} />;
    return <Suspense fallback={fallback}><GltfModel asset={def.model.asset} scale={def.model.scale} yOffsetCm={def.model.yOffsetCm} /></Suspense>;
  }
  const C = PROCEDURAL[def.model.id] ?? Placeholder;
  return <C def={def} uid={uid} />;
}

const setCursor = (c: string) => { if (Platform.OS === 'web' && typeof document !== 'undefined') document.body.style.cursor = c; };

/** Eşyanın (taban merkezi orijinli, w×h ölçülü) ekrandaki dikdörtgeni (px). Fon katmanları hesaba girmez. */
function screenRect(obj: THREE.Object3D, w: number, h: number, cam: THREE.Camera, view: { width: number; height: number }) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const v = new THREE.Vector3();
  for (const [lx, ly] of [[-w / 2, 0], [w / 2, 0], [-w / 2, h], [w / 2, h]]) {
    v.set(lx, ly, 0).applyMatrix4(obj.matrixWorld).project(cam);
    const sx = ((v.x + 1) / 2) * view.width, sy = ((1 - v.y) / 2) * view.height;
    x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

interface Drag { uid: string; original: PlacedItem; planeY: number; offset: [number, number] }

export function Items({ size, visible }: { size: RoomSize; visible: Side[] }) {
  const items = useRoom((s) => s.items);
  const update = useRoom((s) => s.update);
  const editMode = useUi((s) => s.editMode);
  const selectedUid = useUi((s) => s.selectedUid);
  const savedScenery = useSettings((s) => s.scenery);
  const preview = useUi((s) => s.preview);
  const scenery = preview?.scenery ?? savedScenery;
  const weather = useEffectiveWeather();
  const view = useThree((s) => s.size);
  const quality = useQuality();
  const [drag, setDrag] = useState<Drag | null>(null);
  const plane = useMemo(() => new THREE.Plane(), []);
  const hit = useMemo(() => new THREE.Vector3(), []);

  const rayToRoom = (e: ThreeEvent<PointerEvent>, y: number): [number, number] | null => {
    plane.set(new THREE.Vector3(0, 1, 0), -y);
    if (!e.ray.intersectPlane(plane, hit)) return null;
    return fromWorld(hit.x, hit.z, size);
  };

  const onDown = (p: PlacedItem, pose: { x: number; z: number; y: number }) => (e: ThreeEvent<PointerEvent>) => {
    if (!editMode) return;
    e.stopPropagation();
    useUi.getState().set({ selectedUid: p.uid });
    const planeY = p.mode === 'wall' ? 0 : pose.y / 100;
    const at = rayToRoom(e, planeY);
    const offset: [number, number] = at && p.mode !== 'wall' ? [pose.x - at[0], pose.z - at[1]] : [0, 0];
    setDrag({ uid: p.uid, original: p, planeY, offset });
  };
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (!drag) return;
    const at = rayToRoom(e, drag.planeY);
    if (!at) return;
    const cur = useRoom.getState().items.find((o) => o.uid === drag.uid);
    if (!cur) return;
    const next = dragTo(cur, at[0] + drag.offset[0], at[1] + drag.offset[1], useRoom.getState().items, size, visible);
    if (JSON.stringify(next) !== JSON.stringify(cur)) update(next);
  };
  const dragRef = useRef<Drag | null>(null);
  useEffect(() => { dragRef.current = drag; }, [drag]);
  const onUp = () => {
    const d = dragRef.current;
    if (!d) return;
    dragRef.current = null;
    const all = useRoom.getState().items;
    const cur = all.find((o) => o.uid === d.uid);
    // Masa ve sandalye birlikte taşınır; biri sığmazsa ikisi birlikte eski yerine döner
    if (cur && (!isValid(cur, all, size) || all.some((o) => (isChair(o) || isDesk(o)) && !isValid(o, all, size)))) {
      update(d.original);
      useUi.getState().showToast('Buraya sığmıyor, eski yerine döndü.');
    }
    setDrag(null);
  };
  // Web: imleç tuvalin dışında bırakılsa da sürükleme biter.
  useEffect(() => {
    if (!drag || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const end = () => setTimeout(onUp, 0);
    window.addEventListener('pointerup', end);
    return () => window.removeEventListener('pointerup', end);
  });

  return (
    <group>
      {items.map((p, idx) => {
        if (p.mode === 'wall' && !visible.includes(p.side)) return null;
        const def = getFurniture(p.itemId);
        const pose = worldPose(p, items, size);
        if (!pose) return null;
        const valid = isValid(p, items, size);
        const [wx, wz] = toWorld(pose.x, pose.z, size);
        const selected = editMode && selectedUid === p.uid;
        const w = def.size.w / 100, d = def.size.d / 100, h = def.size.h / 100;
        const isWindow = p.mode === 'wall';
        return (
          <group
            key={p.uid}
            position={[wx, pose.y / 100, wz]}
            rotation={[0, pose.rotY, 0]}
            userData={{ interaction: def.interaction }}
            onPointerDown={onDown(p, pose)}
            onClick={(e) => {
              if (editMode) return;
              e.stopPropagation();
              // Sürükleyerek döndürmenin sonunda gelen tıklamayı yok say
              if (e.delta > 6) return;
              onInteract(def, p.uid, screenRect(e.eventObject, def.size.w / 100, def.size.h / 100, e.camera, view));
            }}
            onPointerOver={(e) => { e.stopPropagation(); setCursor(editMode ? 'grab' : def.interaction ? 'pointer' : 'default'); }}
            onPointerOut={() => setCursor('default')}
          >
            <Boil seed={strSeed(p.uid)} amount={isWindow ? 0.4 : 1}><Model def={def} uid={p.uid} /></Boil>
            {isWindow && <WindowView w={w - 0.04} h={h - 0.04} scenery={scenery} weather={weather} stencil={idx + 1} quality={quality} />}
            {/* Küçük eşyalar için büyütülmüş dokunma alanı (≥ 25 cm) */}
            <mesh position={[0, isWindow ? h / 2 : Math.max(h, 0.25) / 2, isWindow ? 0.06 : 0]}>
              <boxGeometry args={[Math.max(w, 0.25), Math.max(h, 0.25), isWindow ? 0.1 : Math.max(d, 0.25)]} />
              <meshBasicMaterial colorWrite={false} depthWrite={false} />
            </mesh>
            {editMode && (selected || !valid) && (
              <mesh position={[0, isWindow ? h / 2 : Math.max(h, 0.06) / 2 + 0.005, isWindow ? 0.05 : 0]} renderOrder={10}>
                <boxGeometry args={[w + 0.02, Math.max(h, 0.06) + 0.01, isWindow ? 0.12 : d + 0.02]} />
                <meshBasicMaterial color={valid ? colors.valid : colors.invalid} transparent opacity={valid ? 0.18 : 0.38} depthWrite={false} />
              </mesh>
            )}
          </group>
        );
      })}
      {drag && (
        <mesh position={[0, drag.planeY, 0]} rotation={[-Math.PI / 2, 0, 0]} onPointerMove={onMove} onPointerUp={onUp}>
          <planeGeometry args={[60, 60]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}
