import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getFurniture, getProvince } from '../data';
import { computeLighting, lerpLight } from '../domain/lighting';
import { worldPose, type PlacedItem, type RoomSize } from '../domain/room';
import { useSettings } from '../store/settings';
import { appNow, useUi } from '../store/ui';
import { colors } from '../theme/tokens';
import { useEffectiveWeather } from '../hooks/useEffectiveWeather';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { toWorld } from './coords';
import { sceneState } from './sceneState';
import { useStep } from './stopMotion';

/**
 * Işık: pencereden güneş (gündüz oranı, altın saat, hava), masa lambası, monitör.
 * Hedef ışık her 2 sn'de yeniden hesaplanır, her adımda yumuşakça yaklaşılır (ani sıçrama yok).
 */
export function Lighting({ items, size, quality }: { items: PlacedItem[]; size: RoomSize; quality: 'high' | 'low' }) {
  const provinceId = useSettings((s) => s.provinceId);
  const lampMode = useSettings((s) => s.lampMode);
  const weather = useEffectiveWeather();
  const reduce = useReduceMotion();
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const lamp = useRef<THREE.PointLight>(null);
  const monitor = useRef<THREE.PointLight>(null);
  const lastAuto = useRef<boolean | null>(null);
  const target = useMemo(() => new THREE.Object3D(), []);

  const prov = getProvince(provinceId) ?? { lat: 41.01, lon: 28.98 };

  const anchors = useMemo(() => {
    const find = (pred: (id: string) => boolean) => items.find((p) => pred(p.itemId));
    const win = find((id) => getFurniture(id).interaction === 'window');
    const lampItem = find((id) => getFurniture(id).interaction === 'lamp');
    const comp = find((id) => getFurniture(id).interaction === 'pomodoro');
    const wpos = (p?: PlacedItem, dy = 0, fwd = 0): [number, number, number] | null => {
      if (!p) return null;
      const pose = worldPose(p, items, size);
      if (!pose) return null;
      const [x, z] = toWorld(pose.x, pose.z, size);
      return [x + Math.sin(pose.rotY) * fwd, pose.y / 100 + dy, z + Math.cos(pose.rotY) * fwd];
    };
    let sunPos: [number, number, number] = [-3, 5, -4];
    if (win) {
      const pose = worldPose(win, items, size)!;
      const [x, z] = toWorld(pose.x, pose.z, size);
      const ox = -Math.sin(pose.rotY), oz = -Math.cos(pose.rotY);
      sunPos = [x + ox * 4 + oz * 1.2, 4.2, z + oz * 4 - ox * 1.2];
    }
    return { sunPos, lamp: wpos(lampItem, 0.34, 0.06), monitor: wpos(comp, 0.27, 0.05) };
  }, [items, size]);

  useStep((s) => {
    const now = appNow();
    if (!sceneState.target || s % 24 === 0) sceneState.target = computeLighting(now, prov.lat, prov.lon, weather);
    sceneState.light = sceneState.light ? lerpLight(sceneState.light, sceneState.target, 0.12) : sceneState.target;
    const L = sceneState.light!;

    // Lamba: otomatik modda hava kararınca yanar; elle açıp kapatma, bir sonraki gün doğumu/batımına kadar geçerli.
    if (lastAuto.current !== null && lastAuto.current !== L.lampAuto) useUi.getState().set({ lampOn: null });
    lastAuto.current = L.lampAuto;
    const override = useUi.getState().lampOn;
    sceneState.lampOn = override ?? (lampMode === 'on' ? true : lampMode === 'off' ? false : L.lampAuto);

    // Fırtınada şimşek
    if (weather === 'thunder' && !reduce && Math.random() < 0.004) sceneState.flash = 1;
    else sceneState.flash = Math.max(0, sceneState.flash - 0.25);

    if (sun.current) {
      sun.current.intensity = L.sunIntensity + sceneState.flash * 2;
      sun.current.color.setRGB(...L.sunColor, THREE.SRGBColorSpace);
    }
    if (hemi.current) {
      hemi.current.intensity = L.ambientIntensity + sceneState.flash * 0.6;
      hemi.current.color.setRGB(...L.ambientColor, THREE.SRGBColorSpace);
    }
    if (lamp.current) lamp.current.intensity = sceneState.lampOn ? 4.5 : 0;
    if (monitor.current) monitor.current.intensity = L.monitor * 0.9;
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={['#FFE6CC', '#5A4030', 0.5]} />
      <primitive object={target} position={[0, 0.4, 0]} />
      <directionalLight
        ref={sun}
        position={anchors.sunPos}
        target={target}
        intensity={1}
        castShadow={quality === 'high'}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-camera-near={0.5}
        shadow-camera-far={20}
        shadow-bias={-0.0008}
        shadow-normalBias={0.02}
      />
      {anchors.lamp && (
        <pointLight ref={lamp} position={anchors.lamp} color={colors.lampGlow} intensity={0} distance={6} decay={1.6}
          castShadow={quality === 'high'} shadow-mapSize-width={512} shadow-mapSize-height={512} shadow-bias={-0.002} />
      )}
      {anchors.monitor && <pointLight ref={monitor} position={anchors.monitor} color={colors.screenGlow} intensity={0.5} distance={2.2} decay={2} />}
    </>
  );
}
