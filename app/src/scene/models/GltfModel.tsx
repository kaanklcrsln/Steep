import { useMemo } from 'react';
import { Image } from 'react-native';
import { useLoader } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type * as THREE from 'three';
import { MODEL_ASSETS } from '../../data/modelAssets';

function resolveUri(asset: string): string {
  const src = MODEL_ASSETS[asset];
  if (src === undefined) throw new Error(`modelAssets.ts içinde kayıt yok: ${asset}`);
  if (typeof src === 'string') return src;
  // Web'de require() bir URL döner; mobil geçişte expo-asset ile yerel URI'ye çevrilecek.
  return Image.resolveAssetSource(src)?.uri ?? String(src);
}

export function GltfModel({ asset, scale = 1, yOffsetCm = 0 }: { asset: string; scale?: number; yOffsetCm?: number }) {
  const gltf = useLoader(GLTFLoader, resolveUri(asset));
  const scene = useMemo(() => {
    const s = gltf.scene.clone(true) as THREE.Object3D;
    s.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true; } });
    return s;
  }, [gltf]);
  return <primitive object={scene} scale={scale} position={[0, yOffsetCm / 100, 0]} />;
}
