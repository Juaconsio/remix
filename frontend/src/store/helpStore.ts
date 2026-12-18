import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface HelpState {
  isOpen: boolean;
  /** Si ya vio la ayuda memoria. Se abre sola hasta la primera vez que se cierra. */
  seen: boolean;
  open: () => void;
  close: () => void;
}

export const useHelpStore = create<HelpState>()(
  persist(
    (set) => ({
      isOpen: false,
      seen: false,
      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false, seen: true }),
    }),
    {
      name: 'help-seen',
      partialize: (state) => ({ seen: state.seen }),
      // localStorage puede lanzar (modo privado, cuota llena): la ayuda se sigue cerrando igual.
      storage: createJSONStorage(() => ({
        getItem: (key) => { try { return localStorage.getItem(key); } catch { return null; } },
        setItem: (key, value) => { try { localStorage.setItem(key, value); } catch { /* sin persistencia */ } },
        removeItem: (key) => { try { localStorage.removeItem(key); } catch { /* sin persistencia */ } },
      })),
    },
  ),
);
