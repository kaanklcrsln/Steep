import type { AudioEngine } from './types';
import { STATIONS } from './types';

/**
 * Mobil yer tutucu: Faz 1 web'de test ediliyor. Mobile geçişte expo-audio ile
 * assets/audio/ içindeki CC0 parçalar, arka plan çalma ve kilit ekranı kontrolleri buraya gelecek.
 */
export const audio: AudioEngine = {
  available: false,
  stations: STATIONS,
  play() {}, stop() {}, isPlaying: () => false, beatPhase: () => 0,
  setVolumes() {}, setWeather() {}, pit() {}, chime() {}, suspend() {}, resume() {},
};
