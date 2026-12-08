import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { FINISHES, priceOf } from '../data';
import { storage, KEY } from './persist';

interface WalletState {
  /** Bakiye (dolar). Her tamamlanan odak turu ECONOMY.perFocusRound kazandırır. */
  balance: number;
  /** Satın alınmış boya/zemin kimlikleri (başlangıç kaplamaları zaten sahipli). */
  ownedFinishes: string[];
  earn: (amount: number) => void;
  /** Yeterli bakiye varsa düşer, true döner. */
  spend: (amount: number) => boolean;
  ownsFinish: (id: string) => boolean;
  buyFinish: (id: string) => boolean;
}

export const useWallet = create<WalletState>()(
  persist(
    (set, get) => ({
      balance: 0,
      ownedFinishes: [],
      earn: (amount) => set((s) => ({ balance: s.balance + amount })),
      spend: (amount) => {
        if (get().balance < amount) return false;
        set((s) => ({ balance: s.balance - amount }));
        return true;
      },
      ownsFinish: (id) => !!FINISHES.find((f) => f.id === id)?.starter || get().ownedFinishes.includes(id),
      buyFinish: (id) => {
        const f = FINISHES.find((x) => x.id === id);
        if (!f || get().ownsFinish(id)) return true;
        if (!get().spend(priceOf(f))) return false;
        set((s) => ({ ownedFinishes: [...s.ownedFinishes, id] }));
        return true;
      },
    }),
    { name: KEY('wallet'), storage, partialize: (s) => ({ balance: s.balance, ownedFinishes: s.ownedFinishes }) },
  ),
);

export const money = (n: number) => `$${n}`;
