import { cn } from '../../utils/cn';
import { MAX_TOKENS } from '../../utils/rules';

const plural = (n: number) => `${n} ${n === 1 ? 'ficha' : 'fichas'}`;

function Token({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={cn('size-4 shrink-0', className)} aria-hidden="true">
      <circle cx="10" cy="10" r="10" fill="currentColor" />
      <circle cx="10" cy="10" r="6" fill="none" stroke="var(--ficha-borde, var(--color-ground))" strokeWidth="1.6" opacity="0.55" />
    </svg>
  );
}

/** Las fichas de alguien: llenas las que tiene, apagadas las que le caben. */
export function TokenPips({ count, spending = false }: { count: number; spending?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={plural(count)}>
      {Array.from({ length: MAX_TOKENS }, (_, i) => (
        <Token key={i} className={cn(i >= count && 'opacity-25', spending && i === count - 1 && 'ficha-en-juego text-signal')} />
      ))}
    </span>
  );
}

/** Lo que una acción le hace a tus fichas: "−1" o "+1" y la ficha. */
export function TokenChange({ amount }: { amount: 1 | -1 }) {
  return (
    <span className="inline-flex items-center gap-1 bg-ground text-cream px-2 py-1.5 not-italic" style={{ fontSize: 15, lineHeight: 1 }}>
      <span aria-hidden="true">{amount > 0 ? '+1' : '−1'}</span>
      <Token />
      <span className="sr-only">{amount > 0 ? 'gana 1 ficha' : 'cuesta 1 ficha'}</span>
    </span>
  );
}

export interface TokenMove {
  playerId: string;
  name: string;
  amount: 1 | -1;
}

/** Quién ganó o gastó una ficha en la jugada. */
export function TokenMoves({ moves }: { moves: TokenMove[] }) {
  if (moves.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="fichas de esta jugada">
      {moves.map(({ playerId, name, amount }) => (
        <li key={`${playerId}${amount}`} className={cn('flex items-center gap-2 py-1 pl-2.5 pr-1 text-ground', amount > 0 ? 'bg-success' : 'bg-cream')}>
          <span className="font-display max-w-24 truncate" style={{ fontSize: 16, fontWeight: 700 }}>{name}</span>
          <TokenChange amount={amount} />
        </li>
      ))}
    </ul>
  );
}
