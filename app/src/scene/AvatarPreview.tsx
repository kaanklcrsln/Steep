import { useEffect } from 'react';
import { View } from 'react-native';
import { Canvas, useThree } from '@react-three/fiber';
import type { AvatarConfig } from '../store/avatar';
import { colors } from '../theme/tokens';
import { FPS, roundedBox, clay } from './clay';
import { AvatarBody } from './Avatar';

function Tick() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => { const id = setInterval(() => invalidate(), 1000 / FPS); return () => clearInterval(id); }, [invalidate]);
  return null;
}

/** Avatar düzenlerken küçük 3D önizleme (aynı kil karakter bileşeni). */
export function AvatarPreview({ cfg, height = 240 }: { cfg: AvatarConfig; height?: number }) {
  return (
    <View style={{ height, borderRadius: 24, overflow: 'hidden', backgroundColor: colors.night }} accessible accessibilityLabel="Avatar önizlemesi">
      <Canvas frameloop="demand" shadows="percentage" camera={{ position: [0.9, 0.95, 2.6], fov: 30 }} onCreated={({ camera }) => camera.lookAt(0, 0.45, 0)}>
        <color attach="background" args={[colors.panel]} />
        <Tick />
        <hemisphereLight args={['#FFE6CC', '#5A4030', 1.1]} />
        <directionalLight position={[1.5, 3, 2]} intensity={2.2} castShadow />
        <pointLight position={[-1, 1, 1]} intensity={1.5} color={colors.lampGlow} />
        <group rotation={[0, -0.25, 0]}>
          <mesh geometry={roundedBox(0.5, 0.46, 0.5, 0.06)} material={clay(colors.clayTeal)} position={[0, 0.23, -0.05]} castShadow receiveShadow />
          <group position={[0, 0.5, 0]}><AvatarBody cfg={cfg} activity="idle" lookYaw={0.25} /></group>
          <mesh geometry={roundedBox(2.4, 0.06, 2.4, 0.03)} material={clay(colors.woodDark)} position={[0, -0.03, 0]} receiveShadow />
        </group>
      </Canvas>
    </View>
  );
}
