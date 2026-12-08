import { useMemo, useRef } from 'react';
import { Platform } from 'react-native';
import * as THREE from 'three';
import { catSpot } from '../domain/room';
import { audio } from '../services/audio';
import { CAT_COATS, usePet } from '../store/pet';
import { useRoom } from '../store/room';
import { useUi } from '../store/ui';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { clay } from './clay';
import { toWorld } from './coords';
import { Ball, Capsule, Cyl, Strip } from './models/parts';
import { useStep } from './stopMotion';

const setCursor = (c: string) => { if (Platform.OS === 'web' && typeof document !== 'undefined') document.body.style.cursor = c; };

/** Masanın solunda (sandalyeden bakınca) yerde kıvrılıp uyuyan kil kedi. Tıklayınca rengi değişir. */
export function Cat() {
  const items = useRoom((s) => s.items);
  const size = useRoom((s) => s.size);
  const coat = CAT_COATS[usePet((s) => s.coat)];
  const editMode = useUi((s) => s.editMode);
  const reduce = useReduceMotion();
  const body = useRef<THREE.Group>(null);

  const pose = useMemo(() => {
    const c = catSpot(items, size);
    if (!c) return null;
    const [x, z] = toWorld(c.x, c.z, size);
    return { x, z, rotY: c.rotY };
  }, [items, size]);

  const mats = useMemo(() => ({ body: clay(coat.body), light: clay(coat.light), ear: clay(coat.ear), ink: clay('#2B2530'), nose: clay('#D98A8A') }), [coat]);

  useStep((_, t) => {
    if (!body.current) return;
    const k = reduce ? 0 : Math.sin(t * 2.2) * 0.035;
    body.current.scale.set(1 - k * 0.3, 1 + k, 1 - k * 0.3);
  });

  if (!pose) return null;
  return (
    <group
      position={[pose.x, 0, pose.z]} rotation={[0, pose.rotY, 0]}
      onClick={(e) => {
        if (editMode || e.delta > 6) return;
        e.stopPropagation();
        usePet.getState().nextCoat();
        audio.pit(1.35);
        useUi.getState().showToast(CAT_COATS[usePet.getState().coat].name);
      }}
      onPointerOver={(e) => { e.stopPropagation(); if (!editMode) setCursor('pointer'); }}
      onPointerOut={() => setCursor('default')}
    >
      <group ref={body}>
        {/* gövde ve arka bacak */}
        <Ball r={0.14} mat={mats.body} position={[0, 0.07, 0]} scale={[1.15, 0.5, 0.85]} />
        <Ball r={0.09} mat={mats.body} position={[-0.08, 0.075, -0.04]} scale={[1, 0.7, 1]} />
        <Ball r={0.07} mat={mats.light} position={[0.06, 0.05, 0.07]} scale={[1.1, 0.5, 0.8]} />
      </group>
      {/* baş, yere yaslanmış */}
      <group position={[0.14, 0.08, 0.07]} rotation={[0.25, 0.35, -0.15]}>
        <Ball r={0.072} mat={mats.body} scale={[1, 0.85, 0.95]} />
        {[[-0.03, 1], [0.035, -1]].map(([z, s], i) => (
          <group key={i} position={[-0.005, 0.055, z]} rotation={[s * 0.35, 0, 0.1]}>
            <Cyl rt={0.002} rb={0.024} h={0.045} mat={mats.body} position={[0, 0.018, 0]} />
            <Cyl rt={0.001} rb={0.013} h={0.03} mat={mats.ear} position={[0.008, 0.014, 0]} />
          </group>
        ))}
        <Ball r={0.03} mat={mats.light} position={[0.058, -0.022, 0.003]} scale={[0.8, 0.7, 1.1]} />
        <Ball r={0.008} mat={mats.nose} position={[0.08, -0.01, 0.003]} />
        {/* kapalı gözler */}
        <Capsule r={0.0035} len={0.02} mat={mats.ink} position={[0.062, 0.012, -0.026]} rotation={[Math.PI / 2, 0, 0.15]} />
        <Capsule r={0.0035} len={0.02} mat={mats.ink} position={[0.062, 0.012, 0.032]} rotation={[Math.PI / 2, 0, -0.15]} />
      </group>
      {/* ön patiler ve öne kıvrılan kuyruk */}
      <Ball r={0.024} mat={mats.light} position={[0.2, 0.018, 0.12]} scale={[1.3, 0.7, 1]} />
      <Ball r={0.024} mat={mats.light} position={[0.18, 0.018, 0.16]} scale={[1.3, 0.7, 1]} />
      <Strip points={[[-0.17, 0.05, -0.02], [-0.15, 0.035, 0.1], [-0.04, 0.025, 0.17], [0.08, 0.022, 0.19]]} r={0.022} mat={mats.body} />
      <Ball r={0.023} mat={mats.light} position={[0.09, 0.022, 0.19]} />
    </group>
  );
}
