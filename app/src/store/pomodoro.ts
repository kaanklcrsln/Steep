import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { storage, KEY } from './persist';

export type Phase = 'idle' | 'focus' | 'short' | 'long';
export interface PomodoroConfig { focusMin: number; shortMin: number; longMin: number; roundsUntilLong: number }

/**
 * Sayaç zaman damgasıyla çalışır (endsAt). Uygulama arka planda ya da kilitliyken
 * geri gelince kalan süre doğru hesaplanır. Faz 2'de startedAt/endsAt sunucuya doğrulatılacak.
 */
interface PomodoroState {
  phase: Phase;
  running: boolean;
  startedAt: number;
  endsAt: number;
  durationMs: number;
  remainingMs: number; // duraklatılmışken
  pausedOnce: boolean;
  doneInCycle: number;
  goal: string;
  goalToCheck: string | null;
  startFocus: (goal: string, cfg: PomodoroConfig) => void;
  pause: () => void;
  resume: () => void;
  cancel: () => void;
  startBreak: (cfg: PomodoroConfig) => void;
  skipBreak: () => void;
  /** Süre dolduysa fazı ilerletir, olayı döner. */
  tick: (now: number, cfg: PomodoroConfig) => null | { type: 'focusDone'; minutes: number; countable: boolean } | { type: 'breakDone' };
  clearGoalCheck: () => void;
}

const min = (m: number) => m * 60000;

export const usePomodoro = create<PomodoroState>()(
  persist(
    (set, get) => ({
      phase: 'idle', running: false, startedAt: 0, endsAt: 0, durationMs: 0, remainingMs: 0, pausedOnce: false,
      doneInCycle: 0, goal: '', goalToCheck: null,
      startFocus: (goal, cfg) => {
        const now = Date.now();
        set({ phase: 'focus', running: true, startedAt: now, durationMs: min(cfg.focusMin), endsAt: now + min(cfg.focusMin), pausedOnce: false, goal: goal.trim() });
      },
      pause: () => {
        const s = get();
        if (!s.running || s.phase === 'idle') return;
        set({ running: false, remainingMs: Math.max(0, s.endsAt - Date.now()), pausedOnce: s.phase === 'focus' ? true : s.pausedOnce });
      },
      resume: () => {
        const s = get();
        if (s.running || s.phase === 'idle') return;
        set({ running: true, endsAt: Date.now() + s.remainingMs });
      },
      cancel: () => set({ phase: 'idle', running: false, endsAt: 0, goal: '' }),
      startBreak: (cfg) => {
        const s = get();
        const long = s.doneInCycle > 0 && s.doneInCycle % cfg.roundsUntilLong === 0;
        const d = min(long ? cfg.longMin : cfg.shortMin);
        const now = Date.now();
        set({ phase: long ? 'long' : 'short', running: true, startedAt: now, durationMs: d, endsAt: now + d });
      },
      skipBreak: () => set((s) => ({ phase: 'idle', running: false, endsAt: 0, doneInCycle: s.phase === 'long' ? 0 : s.doneInCycle })),
      tick: (now, cfg) => {
        const s = get();
        if (!s.running || s.phase === 'idle' || now < s.endsAt) return null;
        if (s.phase === 'focus') {
          const doneInCycle = s.doneInCycle + 1;
          const long = doneInCycle % cfg.roundsUntilLong === 0;
          const d = min(long ? cfg.longMin : cfg.shortMin);
          // Mola, odak bittiği anda başlar (arka planda bitmiş olsa bile doğru sürer).
          set({ phase: long ? 'long' : 'short', running: true, startedAt: s.endsAt, durationMs: d, endsAt: s.endsAt + d, doneInCycle, goalToCheck: s.goal || null, goal: '' });
          // Duraklatılan tur ödül için sayılmaz (Faz 2 ekonomisi). İstatistik için yine sayılır.
          return { type: 'focusDone', minutes: Math.round(s.durationMs / 60000), countable: !s.pausedOnce };
        }
        set({ phase: 'idle', running: false, endsAt: 0, doneInCycle: s.phase === 'long' ? 0 : s.doneInCycle });
        return { type: 'breakDone' };
      },
      clearGoalCheck: () => set({ goalToCheck: null }),
    }),
    { name: KEY('pomodoro'), storage, partialize: ({ startFocus, pause, resume, cancel, startBreak, skipBreak, tick, clearGoalCheck, ...rest }) => rest },
  ),
);

export function remainingMs(s: { phase: Phase; running: boolean; endsAt: number; remainingMs: number }, now: number): number {
  if (s.phase === 'idle') return 0;
  return s.running ? Math.max(0, s.endsAt - now) : s.remainingMs;
}
