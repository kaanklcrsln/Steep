const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Blender'dan gelen modeller ve ses dosyaları paketlenebilsin.
config.resolver.assetExts.push('glb', 'gltf');

module.exports = config;
