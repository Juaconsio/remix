import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useHelpStore } from '../../store/helpStore';
import type { HelpItem } from '../../utils/rules';

/** Ayuda memoria: las reglas completas del modo que se está jugando. */
export function HelpSheet({ items }: { items: HelpItem[] }) {
  const { isOpen, close } = useHelpStore();
  const doneButton = useRef<HTMLButtonElement>(null);

  // Al abrir, el foco pasa a la hoja; al cerrar, vuelve a donde estaba.
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    doneButton.current?.focus();
    return () => previous?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, close]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={close}
            className="fixed inset-0 z-[600] bg-black/55"
          />

          <motion.div
            role="dialog"
            aria-label="cómo se juega"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 340 }}
            className="fixed bottom-0 left-0 right-0 z-[601] bg-cream text-ground px-5 pt-4 pb-[max(2rem,calc(env(safe-area-inset-bottom)+1rem))] max-w-107.5 mx-auto max-h-[90dvh] overflow-y-auto overscroll-contain"
          >
            <div className="w-12 h-1.5 bg-tono-crema mx-auto mb-5" />

            <p className="font-display mb-4" style={{ fontSize: 26 }}>cómo se juega.</p>

            <dl className="flex flex-col gap-3">
              {items.map((item) => (
                <div key={item.title}>
                  <dt className="font-display" style={{ fontSize: 20, lineHeight: 1.1 }}>{item.title}</dt>
                  <dd className="font-label opacity-80">{item.text}</dd>
                </div>
              ))}
            </dl>

            <button ref={doneButton} onClick={close} className="btn btn-signal w-full mt-6">entendido.</button>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
