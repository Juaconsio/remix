import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

const SETTLE_MS = 700;

/**
 * Al cambiar `step` los botones cambian bajo el dedo: el segundo toque de un doble toque caía en
 * otra acción (saltar, dejar, robar). Lo que se envuelve con guard() ignora toques hasta que se
 * asienta, y también justo después de actuar, mientras responde el servidor.
 */
export function useTapGuard(step: string) {
  const quietSince = useRef(-Infinity);
  const tappedAt = useRef(0);

  // Con el celular ocupado el toque se procesa tarde: cuenta la hora del dedo, no la del handler.
  useEffect(() => {
    const track = (e: Event) => { tappedAt.current = e.timeStamp; };
    window.addEventListener('pointerup', track, true);
    window.addEventListener('click', track, true);
    return () => {
      window.removeEventListener('pointerup', track, true);
      window.removeEventListener('click', track, true);
    };
  }, []);

  useLayoutEffect(() => { quietSince.current = performance.now(); }, [step]);

  return useCallback((action: () => void) => {
    if (tappedAt.current - quietSince.current < SETTLE_MS) return;
    quietSince.current = performance.now();
    action();
  }, []);
}
