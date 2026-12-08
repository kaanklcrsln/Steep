import { useRef, type ReactNode } from 'react';
import { useFrame, type RootState } from '@react-three/fiber';
import type * as THREE from 'three';
import { FPS, hash } from './clay';
import { useReduceMotion } from '../hooks/useReduceMotion';

/**
 * Stop-motion saati: animasyonlar saniyede FPS (12) kareye kilitli.
 * cb yalnızca adım değiştiğinde çağrılır; t = adımlanmış süre (saniye).
 */
export function useStep(cb: (step: number, t: number, state: RootState) => void, priority = 0) {
  const last = useRef(-1);
  useFrame((state) => {
    const s = Math.floor(state.clock.elapsedTime * FPS);
    if (s === last.current) return;
    last.current = s;
    cb(s, s / FPS, state);
  }, priority);
}

/** Kaynama (boil): dururken bile hafif kıpırdama, "ikişerli" (6 değişim/sn) adımlarla. */
export function Boil({ children, seed, amount = 1 }: { children: ReactNode; seed: number; amount?: number }) {
  const ref = useRef<THREE.Group>(null);
  const reduce = useReduceMotion();
  useStep((step) => {
    const g = ref.current;
    if (!g) return;
    if (reduce || amount === 0) {
      g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(1);
      return;
    }
    const s = Math.floor(step / 2);
    const a = amount;
    g.position.set((hash(seed, s) - 0.5) * 0.004 * a, (hash(seed + 1, s) - 0.5) * 0.002 * a, (hash(seed + 2, s) - 0.5) * 0.004 * a);
    g.rotation.set((hash(seed + 3, s) - 0.5) * 0.008 * a, (hash(seed + 4, s) - 0.5) * 0.01 * a, (hash(seed + 5, s) - 0.5) * 0.008 * a);
    g.scale.set(1 + (hash(seed + 6, s) - 0.5) * 0.01 * a, 1 + (hash(seed + 7, s) - 0.5) * 0.01 * a, 1 + (hash(seed + 8, s) - 0.5) * 0.01 * a);
  });
  return <group ref={ref}>{children}</group>;
}
