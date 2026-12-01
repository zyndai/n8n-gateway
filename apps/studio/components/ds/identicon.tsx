import { IDENTICON_SIZE, identiconCells, identiconTone, type IdenticonTone } from '@/lib/identicon';
import { cn } from '@/lib/utils';

const fill: Record<IdenticonTone, string> = {
  foreground: 'fill-foreground',
  violet: 'fill-violet',
  cyan: 'fill-cyan',
  gold: 'fill-gold',
  mint: 'fill-mint',
};

/** The small picture drawn from a key (C1). The same seed draws the same picture wherever it is shown. */
export function Identicon({ seed, size = 40, label, className }: { seed: string; size?: number; label?: string; className?: string }) {
  const cells = identiconCells(seed);
  const tone = fill[identiconTone(seed)];
  return (
    <svg
      viewBox={`-0.5 -0.5 ${IDENTICON_SIZE + 1} ${IDENTICON_SIZE + 1}`}
      width={size}
      height={size}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('shrink-0 rounded-lg bg-muted', className)}
      data-seed={seed}
    >
      {cells.flatMap((row, y) => row.map((on, x) => (on ? <rect key={`${y}-${x}`} x={x} y={y} width={1} height={1} rx={0.12} className={tone} /> : null)))}
    </svg>
  );
}
