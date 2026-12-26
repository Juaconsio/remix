import { cn } from '../../utils/cn';

const PATHS = {
  menos: 'M4 10h16v4H4z',
  mas: 'M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z',
  si: 'M9.4 19.4 2.6 12.6l3-3 3.8 3.8 9-9 3 3z',
  no: 'M5.6 2.8 12 9.2l6.4-6.4 2.8 2.8-6.4 6.4 6.4 6.4-2.8 2.8-6.4-6.4-6.4 6.4-2.8-2.8L9.2 12 2.8 5.6z',
  dejar: 'M10 3h4v8h5l-7 7-7-7h5zM4 19h16v3H4z',
  saltar: 'M4 4.5v15L14.5 12zM16 4.5h4v15h-4z',
  nota: 'M9 3h11v4h-7v10.5A3.75 3.75 0 1 1 9 14z',
  persona: 'M12 2.5a4.75 4.75 0 1 1 0 9.5 4.75 4.75 0 0 1 0-9.5zM3 21.5c0-5 4-8 9-8s9 3 9 8z',
  ver: 'M12 5c5 0 8.8 3.6 10.5 7-1.7 3.4-5.5 7-10.5 7S3.2 15.4 1.5 12C3.2 8.6 7 5 12 5zm0 2.8a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4zm0 2.2a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  mazo: 'M5 2h14v2.5H5zM3.5 6h17v2.5h-17zM2 10h20v12H2z',
} as const;

export type IconName = keyof typeof PATHS;

/** Íconos macizos, del mismo peso que la tipografía. Siempre acompañan un texto o un aria-label. */
export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" className={cn('size-5 shrink-0', className)} aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
