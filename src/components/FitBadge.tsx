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
      'bg-emerald-500/[0.09] text-emerald-800 border-emerald-500/25 dark:bg-emerald-400/[0.11] dark:text-emerald-300 dark:border-emerald-400/25',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
    ring: 'ring-emerald-500/25 dark:ring-emerald-400/25',
  },
  'tight-fit': {
    container:
      'bg-amber-500/[0.10] text-amber-900 border-amber-500/30 dark:bg-amber-400/[0.11] dark:text-amber-300 dark:border-amber-400/25',
    dot: 'bg-amber-500 dark:bg-amber-400',
    ring: 'ring-amber-500/25 dark:ring-amber-400/25',
  },
  'partial-offload': {
    container:
      'bg-orange-500/[0.10] text-orange-900 border-orange-500/30 dark:bg-orange-400/[0.11] dark:text-orange-300 dark:border-orange-400/25',
    dot: 'bg-orange-500 dark:bg-orange-400',
    ring: 'ring-orange-500/25 dark:ring-orange-400/25',
  },
  'wont-fit': {
    container:
      'bg-rose-500/[0.09] text-rose-800 border-rose-500/25 dark:bg-rose-400/[0.11] dark:text-rose-300 dark:border-rose-400/25',
    dot: 'bg-rose-500 dark:bg-rose-400',
    ring: 'ring-rose-500/25 dark:ring-rose-400/25',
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
