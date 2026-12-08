import { useEffect, useState } from 'react';
import { useAvatar } from '../store/avatar';
import { usePomodoro } from '../store/pomodoro';
import { useRoom } from '../store/room';
import { useSettings } from '../store/settings';
import { useStats } from '../store/stats';
import { usePet } from '../store/pet';
import { useWallet } from '../store/wallet';
import { useWeather } from '../store/weather';

const STORES = [useSettings, useAvatar, useRoom, useStats, useWeather, usePomodoro, useWallet, usePet];

/** Cihazdaki kayıtlı veriler yüklenene kadar bekle. */
export function useHydrated(): boolean {
  const [done, setDone] = useState(() => STORES.every((s) => s.persist.hasHydrated()));
  useEffect(() => {
    if (done) return;
    const check = () => { if (STORES.every((s) => s.persist.hasHydrated())) setDone(true); };
    const unsubs = STORES.map((s) => s.persist.onFinishHydration(check));
    check();
    return () => unsubs.forEach((u) => u());
  }, [done]);
  return done;
}
