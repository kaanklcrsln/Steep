import { APP_NAME } from '../../config';
import type { WeatherKind } from '../../domain/weather';
import type { AudioEngine } from './types';
import { STATIONS } from './types';

/**
 * Web ses motoru (WebAudio). Klasörde ses dosyası olmadığı için müzik, yağmur ve
 * arayüz sesleri koddan sentezlenir. Gerçek CC0 dosyalar gelince play() bir <audio>
 * kaynağına bağlanacak; arayüz aynı kalır.
 */
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

class WebAudioEngine implements AudioEngine {
  available = typeof window !== 'undefined' && !!(window.AudioContext || (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext);
  stations = STATIONS;
  private ctx: AudioContext | null = null;
  private music!: GainNode;
  private amb!: GainNode;
  private ui!: GainNode;
  private musicFilter!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private crackle: AudioBufferSourceNode | null = null;
  private rain: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private thunderTimer: ReturnType<typeof setTimeout> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private station = 0;
  private step = 0;
  private nextTime = 0;
  private startTime = 0;
  private playing = false;
  private vol = { music: 0.6, ambient: 0.5, ui: 0.5 };
  private seed = 1;

  private ensure(): AudioContext | null {
    if (!this.available) return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctor();
      this.ctx = ctx;
      this.music = ctx.createGain();
      this.musicFilter = ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 1600;
      this.music.connect(this.musicFilter).connect(ctx.destination);
      this.amb = ctx.createGain();
      this.amb.connect(ctx.destination);
      this.ui = ctx.createGain();
      this.ui.connect(ctx.destination);
      const len = ctx.sampleRate * 2;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }
  private rand() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  private applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.music.gain.setTargetAtTime(this.vol.music * 0.5, t, 0.1);
    this.amb.gain.setTargetAtTime(this.vol.ambient * 0.6, t, 0.2);
    this.ui.gain.setTargetAtTime(this.vol.ui * 0.5, t, 0.05);
  }
  setVolumes(v: { music: number; ambient: number; ui: number }) {
    this.vol = v;
    this.applyVolumes();
  }

  play(station: number) {
    const ctx = this.ensure();
    if (!ctx) return;
    this.stop();
    this.station = ((station % STATIONS.length) + STATIONS.length) % STATIONS.length;
    this.playing = true;
    this.step = 0;
    this.seed = 7 + this.station * 31;
    this.nextTime = this.startTime = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 50);
    this.startCrackle();
    this.mediaSession();
  }
  stop() {
    this.playing = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    try { this.crackle?.stop(); } catch { /* zaten durmuş */ }
    this.crackle = null;
  }
  isPlaying() { return this.playing; }
  beatPhase() {
    if (!this.ctx || !this.playing) return 0;
    const beat = 60 / STATIONS[this.station].bpm;
    return (((this.ctx.currentTime - this.startTime) % beat) + beat) % beat / beat;
  }

  private schedule() {
    const ctx = this.ctx!;
    const st = STATIONS[this.station];
    const six = 60 / st.bpm / 4;
    while (this.nextTime < ctx.currentTime + 0.25) {
      const s = this.step % 16;
      const swing = s % 2 ? six * 0.18 : 0;
      this.playStep(st, this.step, this.nextTime + swing, six);
      this.nextTime += six;
      this.step++;
    }
  }
  private playStep(st: (typeof STATIONS)[number], step: number, t: number, six: number) {
    const s = step % 16;
    const bar = Math.floor(step / 16) % st.chords.length;
    if (s === 0) st.chords[bar].forEach((n, i) => this.pad(midi(n), t + i * 0.02, six * 16));
    if (s === 0) this.pad(midi(st.chords[bar][0] - 12), t, six * 16, 0.18, 'sine');
    if (s === 0 || s === 7 || s === 10) this.kick(t);
    if (s === 4 || s === 12) this.snare(t);
    if (s % 2 === 0) this.hat(t, s % 4 === 0 ? 0.05 : 0.03);
    if ((s === 6 || s === 14 || s === 3) && this.rand() < 0.55) {
      const n = st.scale[Math.floor(this.rand() * st.scale.length)];
      this.pluck(midi(n), t);
    }
  }
  private env(g: GainNode, t: number, a: number, peak: number, dur: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  private pad(f: number, t: number, dur: number, peak = 0.07, type: OscillatorType = 'triangle') {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = (this.rand() - 0.5) * 14; // eski kaset kayması
    this.env(g, t, 0.25, peak, dur);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  private pluck(f: number, t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    this.env(g, t, 0.01, 0.08, 0.9);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + 1);
  }
  private kick(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    this.env(g, t, 0.005, 0.35, 0.3);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + 0.32);
  }
  private noiseHit(t: number, freq: number, q: number, peak: number, dur: number, out: AudioNode) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    this.env(g, t, 0.003, peak, dur);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random());
    src.stop(t + dur + 0.02);
  }
  private snare(t: number) { this.noiseHit(t, 1800, 0.8, 0.12, 0.18, this.music); }
  private hat(t: number, peak: number) { this.noiseHit(t, 7000, 1.2, peak, 0.05, this.music); }

  private startCrackle() {
    const ctx = this.ctx!;
    const len = ctx.sampleRate * 3;
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() < 0.0006 ? (Math.random() - 0.5) * 0.6 : (Math.random() - 0.5) * 0.004;
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.loop = true;
    src.connect(this.music);
    src.start();
    this.crackle = src;
  }

  setWeather(kind: WeatherKind, enabled: boolean) {
    const ctx = this.ensure();
    if (!ctx) return;
    const intensity = !enabled ? 0 : kind === 'heavyRain' || kind === 'thunder' ? 1 : kind === 'lightRain' ? 0.5 : 0;
    if (intensity > 0 && !this.rain) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2200;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 300;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(hp).connect(lp).connect(gain).connect(this.amb);
      src.start();
      this.rain = { src, gain };
    }
    if (this.rain) this.rain.gain.gain.setTargetAtTime(intensity * 0.35, ctx.currentTime, 1.5);
    if (this.thunderTimer) clearTimeout(this.thunderTimer);
    this.thunderTimer = null;
    if (enabled && kind === 'thunder') this.queueThunder();
  }
  private queueThunder() {
    this.thunderTimer = setTimeout(() => {
      const ctx = this.ctx;
      if (ctx) {
        const t = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = this.noise;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 140;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.9, t + 0.4);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
        src.connect(lp).connect(g).connect(this.amb);
        src.start(t);
        src.stop(t + 4.1);
      }
      this.queueThunder();
    }, 15000 + Math.random() * 30000);
  }

  pit(pitch = 1) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(520 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(260 * pitch, t + 0.08);
    this.env(g, t, 0.004, 0.25, 0.1);
    o.connect(g).connect(this.ui);
    o.start(t);
    o.stop(t + 0.12);
  }
  chime() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    [72, 79, 84].forEach((n, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = midi(n);
      this.env(g, t + i * 0.18, 0.01, 0.18, 2.2);
      o.connect(g).connect(this.ui);
      o.start(t + i * 0.18);
      o.stop(t + i * 0.18 + 2.3);
    });
  }
  suspend() { void this.ctx?.suspend(); }
  resume() { if (this.playing || this.rain) void this.ctx?.resume(); }

  private mediaSession() {
    const ms = typeof navigator !== 'undefined' ? navigator.mediaSession : undefined;
    if (!ms || typeof MediaMetadata === 'undefined') return;
    ms.metadata = new MediaMetadata({ title: STATIONS[this.station].name, artist: `${APP_NAME} Radyo` });
  }
}

export const audio: AudioEngine = new WebAudioEngine();
