import type { FitStatus } from '../types/hardware';
import { formatFitLabel } from '../lib/pairing';

interface FitBadgeProps {
  status: FitStatus;
  size?: 'xs' | 'sm' | 'md';
  detail?: string;
  className?: string;
}

const STATUS_STYLES: Record<
  FitStatus,
  {
    container: string;
    dot: string;
    ring: string;
  }
> = {
  'runs-great': {
    container:
      'bg-[var(--forest)]/[0.09] text-[var(--forest)] border-[var(--forest)]/25',
    dot: 'bg-[var(--forest)]',
    ring: 'ring-[var(--forest)]/25',
  },
  'tight-fit': {
    container:
      'bg-[var(--ochre)]/[0.10] text-[var(--ochre)] border-[var(--ochre)]/30',
    dot: 'bg-[var(--ochre)]',
    ring: 'ring-[var(--ochre)]/25',
  },
  'partial-offload': {
    container:
      'bg-[var(--signal)]/[0.10] text-[var(--signal)] border-[var(--signal)]/30',
    dot: 'bg-[var(--signal)]',
    ring: 'ring-[var(--signal)]/25',
  },
  'wont-fit': {
    container:
      'bg-[var(--plum)]/[0.09] text-[var(--plum)] border-[var(--plum)]/25',
    dot: 'bg-[var(--plum)]',
    ring: 'ring-[var(--plum)]/25',
  },
};

export function FitBadge({ status, size = 'sm', detail, className = '' }: FitBadgeProps) {
  const { container, dot, ring } = STATUS_STYLES[status];
  const label = formatFitLabel(status);

  const sizeClasses =
    size === 'xs'
      ? 'px-2 py-0.5 text-[11px] gap-1.5'
      : size === 'md'
      ? 'px-3 py-1 text-xs gap-2'
      : 'px-2.5 py-0.5 text-[11.5px] gap-1.5';

  const dotSize = size === 'md' ? 'h-2 w-2 ring-2' : 'h-1.5 w-1.5 ring-2';

  return (
    <span
      className={`inline-flex items-center rounded-full border font-medium tracking-[-0.01em] leading-tight whitespace-nowrap ${container} ${sizeClasses} ${className}`}
    >
      <span
        className={`shrink-0 rounded-full ${dotSize} ${dot} ${ring}`}
        aria-hidden="true"
      />
      <span>{label}</span>
      {detail ? (
        <span className="font-mono text-[10.5px] tabular-nums opacity-75 before:content-['·'] before:mr-1.5">
          {detail}
        </span>
      ) : null}
    </span>
  );
}
