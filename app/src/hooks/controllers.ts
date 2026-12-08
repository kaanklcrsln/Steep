import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { t } from '../i18n';
import { dateKey } from '../domain/time';
import { audio } from '../services/audio';
import { notifier } from '../services/notifications';
import { refreshWeather } from '../services/weather';
import { usePomodoro } from '../store/pomodoro';
import { useSettings } from '../store/settings';
import { useStats } from '../store/stats';
import { money, useWallet } from '../store/wallet';
import { ECONOMY } from '../config';
import { useUi } from '../store/ui';
import { useEffectiveWeather } from './useEffectiveWeather';

/** Uygulama ön planda mı? Arka planda 3D çizim tamamen durur. */
export function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  return active;
}

/** Sayaç: süre dolunca fazı ilerletir; bitiş bildirimi zamanlanır (arka plan / kilit ekranı için). */
export function usePomodoroController() {
  useEffect(() => {
    const tick = () => {
      const cfg = useSettings.getState().pomodoro;
      const ev = usePomodoro.getState().tick(Date.now(), cfg);
      if (!ev) return;
      const tz = useSettings.getState().timezone;
      audio.chime();
      if (ev.type === 'focusDone') {
        useStats.getState().addRound(dateKey(Date.now(), tz), ev.minutes);
        // Her tamamlanan odak turu sabit kazanç. Faz 2: sunucu doğrulamalı olacak.
        useWallet.getState().earn(ECONOMY.perFocusRound);
        useUi.getState().showToast(`${t('pomodoro.finishedTitle')} · +${money(ECONOMY.perFocusRound)}`);
      } else {
        useUi.getState().showToast(t('pomodoro.breakOverBody'));
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  // Faz değişince bitiş bildirimini yeniden planla
  useEffect(() => usePomodoro.subscribe((s, prev) => {
    if (s.phase === prev.phase && s.running === prev.running && s.endsAt === prev.endsAt) return;
    if (s.running && s.phase !== 'idle') {
      const focus = s.phase === 'focus';
      void notifier.schedule('pomodoro', s.endsAt, focus ? t('pomodoro.finishedTitle') : t('pomodoro.breakOverTitle'), focus ? t('pomodoro.finishedBody') : t('pomodoro.breakOverBody'));
    } else void notifier.cancel('pomodoro');
  }), []);
}

/** Hava: açılışta ve 30 dk'da bir (önbellek tazeyse istek atılmaz). */
export function useWeatherController() {
  const provinceId = useSettings((s) => s.provinceId);
  useEffect(() => {
    void refreshWeather(provinceId);
    const id = setInterval(() => void refreshWeather(provinceId), 5 * 60000);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') void refreshWeather(provinceId); });
    return () => { clearInterval(id); sub.remove(); };
  }, [provinceId]);
}

/** Ses: ses düzeyleri, havaya bağlı ortam sesi. */
export function useAudioController() {
  const vol = useSettings((s) => s.audio);
  const weather = useEffectiveWeather();
  useEffect(() => { audio.setVolumes({ music: vol.music, ambient: vol.ambient, ui: vol.ui }); }, [vol.music, vol.ambient, vol.ui]);
  useEffect(() => {
    // Tarayıcılar sesi ancak bir kullanıcı dokunuşundan sonra başlatır.
    const start = () => audio.setWeather(weather, vol.ambient > 0);
    if (typeof document === 'undefined') return;
    document.addEventListener('pointerdown', start, { once: true });
    start();
    return () => document.removeEventListener('pointerdown', start);
  }, [weather, vol.ambient]);
}
