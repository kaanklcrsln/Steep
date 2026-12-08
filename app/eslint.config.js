// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // react-three-fiber: three.js nesneleri useFrame/useStep içinde bilerek yerinde değiştirilir,
    // JSX'te <mesh geometry=...> gibi DOM dışı özellikler kullanılır.
    files: ['src/scene/**/*.{ts,tsx}'],
    rules: {
      'react/no-unknown-property': 'off',
      'react-hooks/immutability': 'off',
    },
  },
]);
