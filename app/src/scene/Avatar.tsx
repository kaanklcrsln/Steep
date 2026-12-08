import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { getFurniture } from '../data';
import { worldPose } from '../domain/room';
import { zonedParts } from '../domain/time';
import type { AvatarConfig } from '../store/avatar';
import { useAvatar } from '../store/avatar';
import { usePomodoro } from '../store/pomodoro';
import { useRoom } from '../store/room';
import { useSettings } from '../store/settings';
import { useUi } from '../store/ui';
import { audio } from '../services/audio';
import { colors } from '../theme/tokens';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { useNow } from '../hooks/useNow';
import { clay, hash } from './clay';
import { toWorld } from './coords';
import { sceneState } from './sceneState';
import { useStep } from './stopMotion';
import { Ball, Capsule, Cyl, RB, Strip } from './models/parts';

/**
 * Özgün kil karakter: tombul gövde, büyük kafa, büyük beyaz gözler, küçük siyah göz bebekleri,
 * pembe yanaklar, kil şeritlerinden saç. Mevcut hiçbir karaktere dayanmaz.
 */
/** Düzenleyicide dokunulabilen bölgeler; mesh grupları userData.region ile etiketlenir. */
export type Region = 'hair' | 'skin' | 'eyes' | 'top' | 'bottom' | 'shoes' | 'glasses' | 'hat';
const R = (region: Region) => ({ region });

export type Activity = 'stand' | 'showHair' | 'showTop' | 'hop' | 'read' | 'typing' | 'thinking' | 'stretch' | 'relax' | 'drink' | 'sleep' | 'idle';

interface Pose {
  standing: boolean; lean: number; bodyZ: number; bob: number;
  headX: number; headY: number; headZ: number;
  armL: [number, number]; armR: [number, number];
  eyesClosed: boolean; pupil: [number, number]; cup: boolean;
}

function computePose(act: Activity, t: number, s: number, lookYaw: number | null, beat: number): Pose {
  const p: Pose = { standing: false, lean: 0.02, bodyZ: 0, bob: 0, headX: 0, headY: 0, headZ: 0, armL: [-0.5, -0.12], armR: [-0.5, 0.12], eyesClosed: false, pupil: [0, 0], cup: false };
  let a = act;
  if (a === 'typing' && t % 26 > 22) a = 'thinking';
  switch (a) {
    // Karakter düzenleyicisi: ayakta, tüm parçalar görünür
    case 'stand':
      p.standing = true; p.lean = 0; p.armL = [0.04, 0.16]; p.armR = [0.04, -0.16];
      p.headY = Math.sin(t * 0.5) * 0.12; p.headX = -0.03; p.bob = Math.sin(t * 1.6) * 0.004;
      break;
    case 'showHair': // eliyle saçına dokunur
      p.standing = true; p.lean = 0; p.armL = [0.04, 0.16]; p.armR = [-0.25, -2.95 + (s % 4 < 2 ? 0.08 : 0)];
      p.headZ = 0.12; p.headX = -0.05; p.eyesClosed = true;
      break;
    case 'showTop': // kollarını açıp kıyafetini gösterir
      p.standing = true; p.lean = -0.05; p.armL = [0, 1.15 + (s % 4 < 2 ? 0.1 : 0)]; p.armR = [0, -1.15 - (s % 4 < 2 ? 0.1 : 0)];
      p.headX = 0.12; p.pupil = [0, -0.6];
      break;
    case 'hop': // yeni parça takılınca küçük zıplama
      p.standing = true; p.lean = 0; p.armL = [0, 0.5]; p.armR = [0, -0.5];
      p.bob = Math.abs(Math.sin(t * 9)) * 0.05;
      break;
    case 'read': {
      // Ekrandaki satırları soldan sağa tarar; bir eli farede (arada kaydırır), öbürü çoğu zaman çenesinde
      const line = (t % 3.2) / 3.2;
      p.lean = 0.1; p.headX = 0.1; p.headZ = 0.06; p.headY = (line - 0.5) * 0.12;
      p.pupil = [(line - 0.5) * 1.1, -0.15];
      p.armL = [-1.25 + (t % 9 < 0.5 ? 0.06 : 0), -0.22];
      p.armR = t % 40 < 26 ? [-2.45, 0.55] : [-1.2, 0.22];
      break;
    }
    case 'typing': {
      const tap = s % 2 ? 0.07 : -0.04;
      p.lean = 0.14; p.headX = 0.16; p.armL = [-1.25 + tap, -0.22]; p.armR = [-1.25 - tap, 0.22];
      p.pupil = [0, -0.4];
      break;
    }
    case 'thinking':
      p.lean = 0.04; p.headX = -0.08; p.headZ = 0.16; p.headY = 0.15;
      p.armL = [-1.2, -0.22]; p.armR = [-2.45, 0.55]; p.pupil = [0.4, 0.6];
      break;
    case 'stretch': {
      p.standing = true;
      const up = t % 7 < 5;
      p.armL = up ? [0, 2.75] : [0, 0.25]; p.armR = up ? [0, -2.75] : [0, -0.25];
      p.bodyZ = up ? Math.sin(t * 1.1) * 0.18 : 0; p.headZ = p.bodyZ * 0.6; p.headX = up ? -0.15 : 0;
      p.eyesClosed = up && t % 7 > 2 && t % 7 < 4;
      break;
    }
    case 'relax':
      p.armL = [-0.35, -0.3]; p.armR = [-0.35, 0.3]; p.headX = 0.03 + beat * 0.08; p.headZ = Math.sin(t * 0.8) * 0.08;
      break;
    case 'drink':
      p.lean = 0; p.headX = -0.28; p.armL = [-0.6, -0.15]; p.armR = [-2.15, 0.42]; p.cup = true; p.eyesClosed = true;
      break;
    case 'sleep':
      p.lean = 0.5; p.headX = 0.45; p.headZ = 0.2; p.armL = [-1.45, -0.35]; p.armR = [-1.45, 0.35];
      p.eyesClosed = true; p.bob = Math.sin(t * 1.4) * 0.006;
      break;
    case 'idle':
      p.armL = [-0.75, -0.18]; p.armR = [-0.75, 0.18]; p.headY = Math.sin(t * 0.35) * 0.45; p.headX = 0.02;
      p.pupil = [Math.sin(t * 0.35) * 0.5, 0];
      break;
  }
  if (lookYaw !== null && a !== 'sleep' && a !== 'drink') {
    p.headY = lookYaw; p.headX = -0.12; p.headZ = 0.05; p.pupil = [Math.sign(lookYaw) * 0.3, 0.2];
  }
  if (!p.eyesClosed && a !== 'sleep') p.eyesClosed = hash(17, Math.floor(s / 2)) < 0.035;
  return p;
}

const CHEEK = '#EFA1A0';

function Hair({ cfg }: { cfg: AvatarConfig }) {
  const c = cfg.hairColor;
  if (cfg.hairStyle === 'kel') return null;
  const cap = (
    <mesh material={clay(c)} rotation={[-0.35, 0, 0]} castShadow>
      <sphereGeometry args={[0.2, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.42]} />
    </mesh>
  );
  if (cfg.hairStyle === 'kivircik') {
    return (
      <group>
        {cap}
        {Array.from({ length: 18 }).map((_, i) => {
          const a = (i / 18) * Math.PI * 2;
          const ring = i % 2 ? 0.15 : 0.11;
          return <Ball key={i} r={0.055} color={c} position={[Math.cos(a) * ring, 0.13 + (i % 3) * 0.018, Math.sin(a) * ring - 0.03]} />;
        })}
      </group>
    );
  }
  if (cfg.hairStyle === 'topuz') {
    return (
      <group>
        {cap}
        <Ball r={0.085} color={c} position={[0, 0.2, -0.07]} />
        <Strip points={[[-0.07, 0.2, -0.07], [0, 0.25, -0.02], [0.07, 0.2, -0.07]]} r={0.016} color={c} />
      </group>
    );
  }
  const fringe = [-0.09, -0.03, 0.03, 0.09].map((x, i) => (
    <Strip key={i} points={[[x * 0.6, 0.19, 0.02], [x, 0.14, 0.13], [x * 1.15, 0.07, 0.175]]} r={0.026} color={c} />
  ));
  if (cfg.hairStyle === 'uzun') {
    return (
      <group>
        {cap}
        {fringe}
        {Array.from({ length: 9 }).map((_, i) => {
          const a = Math.PI * (0.05 + (i / 8) * 0.9) + Math.PI;
          const x = Math.cos(a) * 0.19, z = Math.sin(a) * 0.19;
          return <Strip key={i} points={[[x * 0.6, 0.17, z * 0.6], [x * 1.08, 0.02, z * 1.08], [x * 1.05, -0.17, z * 1.12], [x * 0.98, -0.28, z * 1.15]]} r={0.028} color={c} />;
        })}
      </group>
    );
  }
  return <group>{cap}{fringe}</group>;
}

function Accessories({ cfg }: { cfg: AvatarConfig }) {
  const ink = colors.clayInk;
  return (
    <group>
      {cfg.glasses !== 'yok' && (
        <group position={[0, 0.02, 0.2]} userData={R('glasses')}>
          {[-0.075, 0.075].map((x) => (
            <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, cfg.glasses === 'kare' ? Math.PI / 4 : 0]} material={clay(ink)}>
              <torusGeometry args={[cfg.glasses === 'kare' ? 0.07 : 0.058, 0.009, 8, cfg.glasses === 'kare' ? 4 : 24]} />
            </mesh>
          ))}
          <Capsule r={0.007} len={0.03} color={ink} rotation={[0, 0, Math.PI / 2]} />
        </group>
      )}
      {cfg.hat === 'bere' && (
        <group userData={R('hat')}>
          <mesh material={clay(colors.clayMustard)} rotation={[-0.2, 0, 0]} castShadow>
            <sphereGeometry args={[0.21, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.4]} />
          </mesh>
          <mesh material={clay(colors.clayMustard)} rotation={[Math.PI / 2 - 0.2, 0, 0]} position={[0, 0.06, -0.012]}>
            <torusGeometry args={[0.19, 0.022, 8, 28]} />
          </mesh>
          <Ball r={0.05} color={colors.cream} position={[0, 0.23, -0.04]} />
        </group>
      )}
      {cfg.hat === 'kep' && (
        <group userData={R('hat')}>
          <mesh material={clay(colors.clayNavy)} rotation={[-0.15, 0, 0]} castShadow>
            <sphereGeometry args={[0.205, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.38]} />
          </mesh>
          <Cyl rt={0.13} h={0.014} color={colors.clayNavy} position={[0, 0.11, 0.16]} rotation={[0.25, 0, 0]} scale={[1, 1, 0.9]} />
        </group>
      )}
    </group>
  );
}

/** Ayakkabı modelleri; kökeni tabanın ortası değil, eski tek modelin merkezi (uyumluluk). */
function Shoe({ kind, color }: { kind: string; color: string }) {
  if (kind === 'spor') {
    return (
      <group userData={R('shoes')}>
        <RB size={[0.092, 0.05, 0.15]} r={0.025} color={color} position={[0, 0.006, 0]} />
        <RB size={[0.096, 0.018, 0.156]} r={0.008} color={colors.cream} position={[0, -0.024, 0]} />
      </group>
    );
  }
  if (kind === 'bot') {
    return (
      <group userData={R('shoes')}>
        <RB size={[0.094, 0.06, 0.15]} r={0.028} color={color} />
        <Cyl rt={0.06} rb={0.062} h={0.09} color={color} position={[0, 0.06, -0.025]} />
      </group>
    );
  }
  return <RB size={[0.09, 0.06, 0.15]} r={0.03} color={color} userData={R('shoes')} />;
}

function Arm({ side, cfg, armRef, cupRef }: { side: 1 | -1; cfg: AvatarConfig; armRef: React.RefObject<THREE.Group | null>; cupRef?: React.RefObject<THREE.Group | null> }) {
  const sleeve = cfg.top === 'tisort' ? cfg.skin : cfg.topColor;
  return (
    <group ref={armRef} position={[side * 0.175, 0.3, 0]}>
      <Capsule r={0.048} len={0.16} color={sleeve} position={[0, -0.11, 0]} userData={R(cfg.top === 'tisort' ? 'skin' : 'top')} />
      {cfg.top === 'tisort' && <Cyl rt={0.058} h={0.08} color={cfg.topColor} position={[0, -0.03, 0]} userData={R('top')} />}
      <Ball r={0.052} color={cfg.skin} position={[0, -0.24, 0]} userData={R('skin')} />
      {cupRef && (
        <group ref={cupRef} position={[0, -0.27, 0.04]} visible={false}>
          <Cyl rt={0.04} rb={0.033} h={0.1} mat={clay('#BFE3F0', { opacity: 0.6, roughness: 0.3 })} />
        </group>
      )}
    </group>
  );
}

export function AvatarBody({ cfg, activity, lookYaw, still }: { cfg: AvatarConfig; activity: Activity; lookYaw: number | null; still?: boolean }) {
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const cup = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);
  const pupils = useRef<THREE.Group>(null);
  const legsSit = useRef<THREE.Group>(null);
  const legsStand = useRef<THREE.Group>(null);
  const root = useRef<THREE.Group>(null);
  const reduce = useReduceMotion();
  const eyeR = cfg.eyes === 'kocaman' ? 0.064 : 0.052;

  useStep((s, t) => {
    const beat = useUi.getState().radioPlaying ? Math.max(0, 1 - audio.beatPhase() * 3) : 0;
    const p = computePose(activity, reduce || still ? 0 : t, reduce || still ? 0 : s, lookYaw, beat);
    if (!body.current || !head.current || !armL.current || !armR.current || !root.current) return;
    root.current.position.y = (p.standing ? 0.5 : 0) + p.bob;
    body.current.rotation.set(p.lean, 0, p.bodyZ);
    head.current.rotation.set(p.headX, p.headY, p.headZ);
    armL.current.rotation.set(p.armL[0], 0, p.armL[1]);
    armR.current.rotation.set(p.armR[0], 0, p.armR[1]);
    if (cup.current) cup.current.visible = p.cup;
    if (eyes.current) eyes.current.scale.y = p.eyesClosed ? 0.12 : 1;
    if (pupils.current) pupils.current.position.set(p.pupil[0] * 0.012, p.pupil[1] * 0.012, 0);
    if (legsSit.current) legsSit.current.visible = !p.standing;
    if (legsStand.current) legsStand.current.visible = p.standing;
  });

  const legColor = cfg.bottom === 'pantolon' ? cfg.bottomColor : cfg.skin;
  const thighColor = cfg.bottom === 'etek' ? cfg.skin : cfg.bottomColor;
  const shoeColor = cfg.shoeColor ?? colors.clayInk;
  const thighR: Region = cfg.bottom === 'etek' ? 'skin' : 'bottom';
  const legR: Region = cfg.bottom === 'pantolon' ? 'bottom' : 'skin';

  return (
    <group ref={root}>
      {/* Bacaklar: oturur ve ayakta */}
      <group ref={legsSit}>
        {[-0.08, 0.08].map((x) => (
          <group key={x} position={[x, 0.05, 0]}>
            <Capsule r={0.065} len={0.2} color={thighColor} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.13]} userData={R(thighR)} />
            <Capsule r={0.058} len={0.26} color={legColor} position={[0, -0.18, 0.25]} userData={R(legR)} />
            <group position={[0, -0.42, 0.28]}><Shoe kind={cfg.shoes} color={shoeColor} /></group>
          </group>
        ))}
      </group>
      <group ref={legsStand} visible={false}>
        {[-0.08, 0.08].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <Capsule r={0.065} len={0.12} color={thighColor} position={[0, -0.08, 0]} userData={R(thighR)} />
            <Capsule r={0.058} len={0.2} color={legColor} position={[0, -0.27, 0]} userData={R(legR)} />
            <group position={[0, -0.47, 0.03]}><Shoe kind={cfg.shoes} color={shoeColor} /></group>
          </group>
        ))}
      </group>

      <group ref={body}>
        <Ball r={0.16} color={cfg.bottomColor} scale={[1, 0.55, 0.9]} position={[0, 0.06, 0]} userData={R('bottom')} />
        {cfg.bottom === 'etek' && <Cyl rt={0.14} rb={0.22} h={0.14} color={cfg.bottomColor} position={[0, 0.02, 0.02]} userData={R('bottom')} />}
        <Capsule r={0.16} len={0.1} color={cfg.topColor} position={[0, 0.2, 0]} scale={[1.05, 1, 0.9]} userData={R('top')} />
        {cfg.top === 'kazak' && <mesh material={clay(cfg.topColor)} position={[0, 0.33, 0]} rotation={[Math.PI / 2, 0, 0]} userData={R('top')}><torusGeometry args={[0.085, 0.03, 8, 20]} /></mesh>}
        {cfg.top === 'kapusonlu' && (
          <group userData={R('top')}>
            <mesh material={clay(cfg.topColor)} position={[0, 0.38, -0.12]} rotation={[0.9, 0, 0]}><torusGeometry args={[0.13, 0.05, 8, 20, Math.PI * 1.2]} /></mesh>
            <Strip points={[[-0.04, 0.33, 0.15], [-0.045, 0.24, 0.16]]} r={0.008} color={colors.cream} />
            <Strip points={[[0.04, 0.33, 0.15], [0.045, 0.24, 0.16]]} r={0.008} color={colors.cream} />
          </group>
        )}
        <Arm side={1} cfg={cfg} armRef={armL} />
        <Arm side={-1} cfg={cfg} armRef={armR} cupRef={cup} />

        <group ref={head} position={[0, 0.36, 0]}>
          <group position={[0, 0.17, 0]} userData={R('skin')}>
            <Ball r={0.19} color={cfg.skin} seg={28} />
            <Ball r={0.035} color={cfg.skin} position={[-0.185, -0.01, 0]} scale={[0.6, 1, 1]} />
            <Ball r={0.035} color={cfg.skin} position={[0.185, -0.01, 0]} scale={[0.6, 1, 1]} />
            <group ref={eyes} position={[0, 0.015, 0]} userData={R('eyes')}>
              {[-0.075, 0.075].map((x) => (
                <group key={x} position={[x, 0, 0.158]}>
                  <Ball r={eyeR} color={colors.clayWhite} scale={[1, 1, 0.55]} />
                  {cfg.eyes === 'uykulu' && <Ball r={1} color={cfg.skin} scale={[eyeR * 1.06, eyeR * 0.55, eyeR * 0.62]} position={[0, eyeR * 0.5, 0.004]} />}
                </group>
              ))}
              <group ref={pupils}>
                {[-0.075, 0.075].map((x) => (
                  <Ball key={x} r={0.021} color={colors.clayInk} position={[x, cfg.eyes === 'uykulu' ? -0.012 : 0, 0.158 + eyeR * 0.5]} scale={[1, 1, 0.57]} />
                ))}
              </group>
            </group>
            {[-0.12, 0.12].map((x) => <Ball key={x} r={1} color={CHEEK} scale={[0.038, 0.022, 0.015]} position={[x, -0.055, 0.15]} />)}
            <Ball r={0.024} color={cfg.skin} position={[0, -0.025, 0.188]} />
            <mesh material={clay('#6E3B3B')} position={[0, -0.075, 0.172]} rotation={[0.25, 0, Math.PI]}>
              <torusGeometry args={[0.026, 0.0075, 6, 12, Math.PI]} />
            </mesh>
            {/* Şapka takılıyken saç gizlenir: şapkanın içinden taşmasın */}
            {cfg.hat === 'yok' && <group userData={R('hair')}><Hair cfg={cfg} /></group>}
            <Accessories cfg={cfg} />
          </group>
        </group>
      </group>
    </group>
  );
}

/** Odadaki avatar: pomodoro, saat ve eşyalara göre nerede ve ne yaptığına karar verir. */
export function AvatarInRoom() {
  const cfg = useAvatar((s) => s.avatar);
  const items = useRoom((s) => s.items);
  const size = useRoom((s) => s.size);
  const phase = usePomodoro((s) => s.phase);
  const lastInteractionAt = useUi((s) => s.lastInteractionAt);
  const tz = useSettings((s) => s.timezone);
  const now = useNow(1000);
  const camera = useThree((s) => s.camera);
  void camera;

  const chair = items.find((i) => getFurniture(i.itemId).model.type === 'procedural' && (getFurniture(i.itemId).model as { id: string }).id === 'chair');
  const pouf = items.find((i) => i.itemId.startsWith('pouf'));
  const offset = useUi((s) => s.timeOffsetMin);
  const screenOpen = useUi((s) => s.screenOpen);
  const hour = zonedParts(now + offset * 60000, tz).hour;
  const night = hour >= 1 && hour < 6;
  const idleLong = now - lastInteractionAt > 5 * 60000;

  // Masada varsayılan hâl okumak: dışarıdan bakınca ekrandaki makaleyi okuyor görünür
  let activity: Activity = 'read';
  if (phase === 'short' || phase === 'long') activity = pouf ? 'relax' : 'stretch';
  else if (phase !== 'focus' && !screenOpen && (night || idleLong)) activity = 'sleep';

  const placement = useMemo(() => {
    if (!chair) return null;
    const cp = worldPose(chair, items, size);
    if (!cp) return null;
    const [cx, cz] = toWorld(cp.x, cp.z, size);
    if (activity === 'relax' && pouf) {
      const pp = worldPose(pouf, items, size)!;
      const [px, pz] = toWorld(pp.x, pp.z, size);
      const ry = Math.atan2(-px, -pz);
      return { pos: [px, 0.42, pz] as [number, number, number], rotY: ry, camYaw: ry + Math.PI };
    }
    if (activity === 'stretch') {
      const off = 0.55;
      const sx = cx + Math.cos(cp.rotY) * off, sz = cz - Math.sin(cp.rotY) * off;
      // Kameraya döner; kamera yine sandalyenin arkasında kalır.
      return { pos: [sx, 0, sz] as [number, number, number], rotY: cp.rotY, camYaw: cp.rotY };
    }
    const back = 0.03;
    return { pos: [cx - Math.sin(cp.rotY) * back, 0.485, cz - Math.cos(cp.rotY) * back] as [number, number, number], rotY: cp.rotY + Math.PI, camYaw: cp.rotY };
  }, [chair, pouf, items, size, activity]);

  useEffect(() => {
    sceneState.anchor = placement ? { x: placement.pos[0], z: placement.pos[2], yaw: placement.camYaw } : null;
  }, [placement]);

  if (!placement) return null;
  const lookYaw: number | null = null;
  return (
    <group
      position={placement.pos} rotation={[0, placement.rotY, 0]}
      onClick={(e) => {
        if (useUi.getState().editMode || e.delta > 6) return;
        e.stopPropagation();
        audio.pit(1.1);
        useUi.getState().set({ avatarOpen: true, paintPicker: null, windowPicker: null, preview: null });
      }}
      onPointerOver={(e) => { e.stopPropagation(); if (!useUi.getState().editMode && typeof document !== 'undefined') document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { if (typeof document !== 'undefined') document.body.style.cursor = 'default'; }}
    >
      <AvatarBody cfg={cfg} activity={activity} lookYaw={lookYaw} />
    </group>
  );
}
