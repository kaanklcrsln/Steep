import type { WeatherKind } from '../../domain/weather';

export interface Station { name: string; bpm: number; chords: number[][]; scale: number[] }
export interface AudioEngine {
  readonly available: boolean;
  stations: Station[];
  play(station: number): void;
  stop(): void;
  isPlaying(): boolean;
  /** 0..1, o anki vuruşun neresindeyiz (radyonun zıplaması için). */
  beatPhase(): number;
  setVolumes(v: { music: number; ambient: number; ui: number }): void;
  setWeather(kind: WeatherKind, enabled: boolean): void;
  pit(pitch?: number): void;
  chime(): void;
  suspend(): void;
  resume(): void;
}

/** Yer tutucu istasyonlar: gerçek CC0 parçalar gelene kadar koddan üretilir. */
export const STATIONS: Station[] = [
  { name: 'Çay Ocağı', bpm: 74, chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], scale: [72, 74, 76, 79, 81] },
  { name: 'Yağmurlu Pencere', bpm: 66, chords: [[57, 60, 64, 67], [50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59]], scale: [69, 72, 74, 76, 79] },
  { name: 'Gece Vapuru', bpm: 82, chords: [[51, 55, 58, 62], [53, 56, 60, 63], [48, 51, 55, 58], [50, 53, 56, 60]], scale: [70, 72, 75, 77, 79] },
];
