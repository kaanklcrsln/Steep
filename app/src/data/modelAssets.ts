/**
 * Blender'dan dışa aktarılan GLB dosyalarının kaydı.
 * 1) Dosyayı assets/models/ altına koy (ör. assets/models/desk_oak.glb).
 * 2) Buraya ekle:  desk_oak: require('../../assets/models/desk_oak.glb'),
 * 3) furniture.json'da ilgili kaydın modelini değiştir:
 *    "model": { "type": "gltf", "asset": "desk_oak" }
 * Model metre ölçeğinde, tabanı y=0'da, ön yüzü +Z'ye bakacak şekilde dışa aktarılmalı.
 * (Metro'nun .glb'yi paketlemesi için metro.config.js'de assetExts'e "glb" eklendi.)
 */
export const MODEL_ASSETS: Record<string, number | string> = {};
