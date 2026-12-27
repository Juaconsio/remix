import { useEffect } from 'react';
import { useHelpStore, type TipId } from '../../store/helpStore';

const READ_MS = 1500;

/** Una regla, dicha la primera vez que hace falta. Cuenta como leída si estuvo un rato en pantalla. */
export function Tip({ id, children }: { id: TipId; children: string }) {
  const markTipSeen = useHelpStore((s) => s.markTipSeen);

  useEffect(() => {
    const shownAt = Date.now();
    return () => { if (Date.now() - shownAt >= READ_MS) markTipSeen(id); };
  }, [id, markTipSeen]);

  return <p className="font-label bg-tono-2 border-l-4 border-signal px-3 py-2.5" role="note">{children}</p>;
}
