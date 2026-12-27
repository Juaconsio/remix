export interface DragPoint {
  x: number;
  y: number;
  /** Qué tan a la derecha de la caja va el dedo, de 0 a 1. */
  across: number;
}

export interface DropPlace {
  place: number;
  onStrip: boolean;
}

export function placeAcross(across: number, lastPlace: number): number {
  return Math.min(lastPlace, Math.max(0, Math.floor(across * (lastPlace + 1))));
}

/** El lugar bajo el dedo: el hueco más cercano si va sobre la línea de tiempo; si no, izquierda es antes y derecha es después. */
export function dropPlace({ x, y, across }: DragPoint, lastPlace: number): DropPlace {
  const strip = document.elementsFromPoint(x, y).find((el) => el.closest('[data-linea]'))?.closest('[data-linea]');
  const slots = strip ? [...strip.querySelectorAll<HTMLElement>('[data-lugar]')] : [];
  if (slots.length === 0) return { place: placeAcross(across, lastPlace), onStrip: false };

  const distance = (slot: HTMLElement) => {
    const { left, width } = slot.getBoundingClientRect();
    return Math.abs(left + width / 2 - x);
  };
  const nearest = slots.reduce((best, slot) => (distance(slot) < distance(best) ? slot : best));
  return { place: Number(nearest.dataset.lugar), onStrip: true };
}
