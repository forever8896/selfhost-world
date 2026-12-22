import {
  CheckCircle2,
  AlertTriangle,
  Layers,
  XCircle,
} from 'lucide-react';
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
    Icon: typeof CheckCircle2;
  }
> = {
  'runs-great': {
    container:
      'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70',
    dot: 'text-emerald-600 dark:text-emerald-400',
    Icon: CheckCircle2,
  },
  'tight-fit': {
    container:
      'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70',
    dot: 'text-amber-600 dark:text-amber-400',
    Icon: AlertTriangle,
  },
  'partial-offload': {
    container:
      'bg-orange-50 text-orange-900 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/70',
    dot: 'text-orange-600 dark:text-orange-400',
    Icon: Layers,
  },
  'wont-fit': {
    container:
      'bg-rose-50 text-rose-900 border-rose-200 dark:bg-rose-950/45 dark:text-rose-300 dark:border-rose-800/70',
    dot: 'text-rose-600 dark:text-rose-400',
    Icon: XCircle,
  },
};

export function FitBadge({ status, size = 'sm', detail, className = '' }: FitBadgeProps) {
  const { container, dot, Icon } = STATUS_STYLES[status];
  const label = formatFitLabel(status);

  const sizeClasses =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[11px] gap-1'
      : size === 'md'
      ? 'px-2.5 py-1 text-xs gap-1.5'
      : 'px-2 py-0.5 text-xs gap-1';

  const iconSize = size === 'xs' ? 11 : size === 'md' ? 14 : 12;

  return (
    <span
      className={`inline-flex items-center rounded-full border font-medium leading-tight whitespace-nowrap ${container} ${sizeClasses} ${className}`}
    >
      <Icon size={iconSize} className={`shrink-0 ${dot}`} aria-hidden="true" />
      <span>{label}</span>
      {detail ? (
        <span className="font-mono text-[11px] opacity-80 before:content-['·'] before:mr-1">
          {detail}
        </span>
      ) : null}
    </span>
  );
}
