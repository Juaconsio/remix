import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useHelpStore } from '../../store/helpStore';

interface HelpSheetProps {
  winScore: number;
  startingTokens: number;
  maxTokens: number;
  stealSeconds: number;
}

interface HelpItem {
  title: string;
  text: string;
}

/** Ayuda memoria del modo classic: lo que alguien nuevo necesita para jugar un turno. */
export function HelpSheet({ winScore, startingTokens, maxTokens, stealSeconds }: HelpSheetProps) {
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

  const items: HelpItem[] = [
    {
      title: 'objetivo.',
      text: `arma tu caja con discos ordenados por año. gana quien llega a ${winScore}; si se acaba el mazo antes, la partida termina ahí.`,
    },
    {
      title: 'tu turno.',
      text: 'saca un disco, escúchalo y déjalo donde crees que va por año: uno de 1982 va entre uno de 1975 y uno de 1990. si aciertas, se queda en tu caja y sumas 1. si fallas y nadie roba, se descarta.',
    },
    {
      title: 'robar.',
      text: `cuando otro deja un disco, tienes ${stealSeconds} s para pagar 1 ficha y apostar por otro lugar de su caja. si él falló, el primero que acierta se queda el disco. la ficha se gasta igual.`,
    },
    {
      title: 'fichas.',
      text: `empiezas con ${startingTokens} (máximo ${maxTokens}). ganas 1 cuando nombras título y artista y el anfitrión te la da. sirven para robar o para saltar una canción.`,
    },
  ];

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
