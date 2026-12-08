import { useMemo } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useUi } from '../store/ui';
import * as THREE from 'three';
import { FINISHES, getFurniture } from '../data';
import { GRID_CM, WALL_HEIGHT_CM, WINDOW_SILL_CM, type PlacedItem, type RoomSize, type Side } from '../domain/room';
import { colors } from '../theme/tokens';
import { clayBump, finishTexture, roundedBox } from './clay';

const T = 0.12; // duvar kalınlığı (m)
const H = WALL_HEIGHT_CM / 100;

function finishMat(id: string, repeat: [number, number]): THREE.MeshStandardMaterial {
  const f = FINISHES.find((x) => x.id === id) ?? FINISHES[0];
  const map = finishTexture(f.pattern, f.base, f.accent).clone();
  map.needsUpdate = true;
  map.repeat.set(repeat[0], repeat[1]);
  const bump = clayBump().clone();
  bump.needsUpdate = true;
  bump.repeat.set(repeat[0] * 1.5, repeat[1] * 1.5);
  return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.35, roughness: 0.92, metalness: 0 });
}

function wallGeometry(len: number, holes: { x: number; w: number; y0: number; h: number }[]): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-len / 2, 0); s.lineTo(len / 2, 0); s.lineTo(len / 2, H); s.lineTo(-len / 2, H); s.closePath();
  for (const h of holes) {
    const p = new THREE.Path();
    p.moveTo(h.x - h.w / 2, h.y0); p.lineTo(h.x - h.w / 2, h.y0 + h.h); p.lineTo(h.x + h.w / 2, h.y0 + h.h); p.lineTo(h.x + h.w / 2, h.y0); p.closePath();
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: T - 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -T + 0.015);
  return g;
}

const NO_RAYCAST = () => {};
const SHADOW_ONLY = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

export function RoomShell({ size, items, floorFinish, wallFinish, visible, editMode }: {
  size: RoomSize; items: PlacedItem[]; floorFinish: string; wallFinish: string; visible: Side[]; editMode: boolean;
}) {
  const W = size.w / 100, D = size.d / 100;
  // Boya seçicide üzerine gelinen kaplama canlı önizlenir
  const preview = useUi((s) => s.preview);
  floorFinish = preview?.floor ?? floorFinish;
  wallFinish = preview?.wall ?? wallFinish;
  const view = useThree((s) => s.size);
  const paint = (kind: 'floor' | 'wall') => (e: ThreeEvent<MouseEvent>) => {
    if (editMode || e.delta > 6) return;
    e.stopPropagation();
    const x = ((e.pointer.x + 1) / 2) * view.width, y = ((1 - e.pointer.y) / 2) * view.height;
    useUi.getState().set({ paintPicker: { kind, x: x - 8, y: y - 8, w: 16, h: 16 }, windowPicker: null, preview: null });
  };
  const floorPattern = FINISHES.find((f) => f.id === floorFinish)?.pattern;
  const tile = floorPattern === 'karo' ? 1 : floorPattern === 'hali' ? 2 : 1.6;
  const floorMat = useMemo(() => finishMat(floorFinish, [W / tile, D / tile]), [floorFinish, W, D, tile]);
  const wallMat = useMemo(() => finishMat(wallFinish, [1, 1]), [wallFinish]);

  const walls = useMemo(() => ([0, 1, 2, 3] as Side[]).map((side) => {
    const roomLen = side % 2 === 0 ? size.w : size.d;
    const len = (side % 2 === 0 ? W + 2 * T : D);
    const holes = items.filter((p): p is Extract<PlacedItem, { mode: 'wall' }> => p.mode === 'wall' && p.side === side).map((p) => {
      const def = getFurniture(p.itemId);
      const sign = side < 2 ? 1 : -1;
      return { x: (sign * (p.x - roomLen / 2)) / 100, w: (def.size.w - 4) / 100, y0: WINDOW_SILL_CM / 100, h: (def.size.h - 4) / 100 };
    });
    const pos: [number, number, number] = [[0, 0, -D / 2], [W / 2, 0, 0], [0, 0, D / 2], [-W / 2, 0, 0]][side] as [number, number, number];
    const rot = [0, -Math.PI / 2, Math.PI, Math.PI / 2][side];
    return { side, geo: wallGeometry(len, holes), pos, rot, len };
  }), [items, size, W, D]);

  const grid = useMemo(() => {
    const pts: number[] = [];
    for (let x = 0; x <= size.w + 0.1; x += GRID_CM) pts.push(x / 100 - W / 2, 0.004, -D / 2, x / 100 - W / 2, 0.004, D / 2);
    for (let z = 0; z <= size.d + 0.1; z += GRID_CM) pts.push(-W / 2, 0.004, z / 100 - D / 2, W / 2, 0.004, z / 100 - D / 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [size, W, D]);

  return (
    <group>
      {/* Diorama tablası */}
      <mesh geometry={roundedBox(W + 2 * T + 0.3, 0.22, D + 2 * T + 0.3, 0.06)} position={[0, -0.23, 0]} receiveShadow>
        <meshStandardMaterial color={colors.woodDark} roughness={0.9} bumpMap={clayBump()} />
      </mesh>
      <mesh geometry={roundedBox(W, 0.12, D, 0.03)} material={floorMat} position={[0, -0.06, 0]} receiveShadow onClick={paint('floor')} />
      {walls.map((w) => {
        const isVisible = visible.includes(w.side);
        return (
          <group key={w.side} position={w.pos} rotation={[0, w.rot, 0]}>
            <mesh geometry={w.geo} material={isVisible ? wallMat : SHADOW_ONLY} castShadow receiveShadow={isVisible} onClick={isVisible ? paint('wall') : undefined} raycast={isVisible ? undefined : NO_RAYCAST} />
            {!isVisible && (
              <mesh geometry={roundedBox(w.len, 0.12, T, 0.03)} position={[0, 0.06, -T / 2]} receiveShadow>
                <meshStandardMaterial color={colors.plaster} roughness={0.9} bumpMap={clayBump()} />
              </mesh>
            )}
            {isVisible && (
              <mesh geometry={roundedBox(w.len - 0.02, 0.08, 0.025, 0.01)} position={[0, 0.04, 0.012]} receiveShadow>
                <meshStandardMaterial color={colors.creamDark} roughness={0.9} />
              </mesh>
            )}
          </group>
        );
      })}
      {editMode && (
        <lineSegments geometry={grid}>
          <lineBasicMaterial color={colors.cream} transparent opacity={0.35} />
        </lineSegments>
      )}
    </group>
  );
}
