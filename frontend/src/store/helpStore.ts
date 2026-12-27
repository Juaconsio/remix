import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const TIP_IDS = ['objetivo', 'ubicar', 'fichas', 'esperar', 'robar'] as const;
export type TipId = (typeof TIP_IDS)[number];

interface HelpState {
  isOpen: boolean;
  /** Consejos que esta persona ya alcanzó a leer: cada uno sale una sola vez. */
  seenTips: TipId[];
  open: () => void;
  close: () => void;
  markTipSeen: (id: TipId) => void;
}

export const useHelpStore = create<HelpState>()(
  persist(
    (set) => ({
      isOpen: false,
      seenTips: [],
      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),
      markTipSeen: (id) => set((state) => (
        state.seenTips.includes(id) ? state : { seenTips: [...state.seenTips, id] }
      )),
    }),
    {
      name: 'help-seen',
      version: 1,
      partialize: (state) => ({ seenTips: state.seenTips }),
      // La versión 0 guardaba si ya había cerrado la ayuda completa: esa persona ya sabe jugar.
      migrate: (old) => ({ seenTips: (old as { seen?: boolean } | undefined)?.seen ? [...TIP_IDS] : [] }),
      // localStorage puede lanzar (modo privado, cuota llena): los consejos funcionan igual.
      storage: createJSONStorage(() => ({
        getItem: (key) => { try { return localStorage.getItem(key); } catch { return null; } },
        setItem: (key, value) => { try { localStorage.setItem(key, value); } catch { /* sin persistencia */ } },
        removeItem: (key) => { try { localStorage.removeItem(key); } catch { /* sin persistencia */ } },
      })),
    },
  ),
);
