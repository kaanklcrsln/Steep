import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { storage, KEY } from './persist';

export interface DayStats { rounds: number; focusMin: number; water: number; goals: number }
const empty = (): DayStats => ({ rounds: 0, focusMin: 0, water: 0, goals: 0 });

interface StatsState {
  days: Record<string, DayStats>;
  addRound: (day: string, minutes: number) => void;
  addWater: (day: string) => void;
  addGoal: (day: string) => void;
}
export const useStats = create<StatsState>()(
  persist(
    (set) => ({
      days: {},
      addRound: (day, minutes) => set((s) => {
        const d = s.days[day] ?? empty();
        return { days: { ...s.days, [day]: { ...d, rounds: d.rounds + 1, focusMin: d.focusMin + minutes } } };
      }),
      addWater: (day) => set((s) => {
        const d = s.days[day] ?? empty();
        return { days: { ...s.days, [day]: { ...d, water: d.water + 1 } } };
      }),
      addGoal: (day) => set((s) => {
        const d = s.days[day] ?? empty();
        return { days: { ...s.days, [day]: { ...d, goals: d.goals + 1 } } };
      }),
    }),
    { name: KEY('stats'), storage },
  ),
);
export const dayStats = (days: Record<string, DayStats>, key: string) => days[key] ?? empty();

/** Bugünden geriye art arda en az bir tur tamamlanan gün sayısı. Bugün henüz tur yoksa dünden sayar. */
export function streak(days: Record<string, DayStats>, todayKey: string): number {
  const d = new Date(todayKey + 'T12:00:00Z');
  let n = 0;
  if (!(days[todayKey]?.rounds > 0)) d.setUTCDate(d.getUTCDate() - 1);
  for (;;) {
    const k = d.toISOString().slice(0, 10);
    if (!(days[k]?.rounds > 0)) break;
    n++;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return n;
}
