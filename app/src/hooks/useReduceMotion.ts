import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';
import { create } from 'zustand';
import { useSettings } from '../store/settings';

const useSys = create<{ reduce: boolean }>(() => ({ reduce: false }));

/** Uygulama başında bir kez: sistemdeki "Hareketi azalt" ayarını dinle. */
export function useSystemReduceMotionListener() {
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => useSys.setState({ reduce })).catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (reduce) => useSys.setState({ reduce }));
    return () => sub.remove();
  }, []);
}
export function useSystemReduceMotion() { return useSys((s) => s.reduce); }
export function useReduceMotion(): boolean {
  const mode = useSettings((s) => s.reduceMotion);
  const sys = useSys((s) => s.reduce);
  return mode === 'on' || (mode === 'system' && sys);
}
