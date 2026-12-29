import type { FitStatus } from '../types/hardware';
import { formatFitLabel } from '../lib/pairing';

interface FitBadgeProps {
  status: FitStatus;
  size?: 'xs' | 'sm' | 'md';
  detail?: string;
  inline?: boolean;
  className?: string;
}

const STATUS_META: Record<
  FitStatus,
  {
    bars: number;
    tone: string;
    labelClass: string;
  }
> = {
  'runs-great': {
    bars: 4,
    tone: 'var(--forest)',
    labelClass: 'text-[var(--text-primary)]',
  },
  'tight-fit': {
    bars: 3,
    tone: 'var(--ochre)',
    labelClass: 'text-[var(--text-primary)]',
  },
  'partial-offload': {
    bars: 2,
    tone: 'var(--signal)',
    labelClass: 'text-[var(--text-secondary)]',
  },
  'wont-fit': {
    bars: 0,
    tone: 'var(--plum)',
    labelClass: 'text-[var(--plum)]',
  },
};

const BAR_HEIGHTS = [5, 7, 10, 13];

/**
 * Precision Swiss 4-bar hardware fit gauge — colorblind-safe, border-clean,
 * and free of generic translucent SaaS pill bubbles.
 */
export function FitBadge({
  status,
  size = 'sm',
  detail,
  inline = false,
  className = '',
}: FitBadgeProps) {
  const { bars, tone, labelClass } = STATUS_META[status];
  const label = formatFitLabel(status);

  const scale = size === 'xs' ? 0.85 : size === 'md' ? 1.05 : 0.95;
  const textSize = size === 'xs' ? 'text-[11px]' : 'text-xs';

  const chrome = inline
    ? 'gap-1.5'
    : size === 'xs'
    ? 'gap-1.5 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 py-1'
    : 'gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 py-1';

  return (
    <span
      className={`inline-flex items-center font-medium tracking-[-0.01em] leading-none whitespace-nowrap ${chrome} ${textSize} ${labelClass} ${className}`}
      title={`${label}${detail ? ` (${detail})` : ''}`}
    >
      <span
        className="inline-flex items-end gap-[2px] shrink-0"
        aria-hidden="true"
        style={{ height: `${Math.round(13 * scale)}px` }}
      >
        {BAR_HEIGHTS.map((h, i) => {
          const active = i < bars;
          return (
            <span
              key={i}
              style={{
                width: `${size === 'xs' ? 2.5 : 3}px`,
                height: `${Math.round(h * scale)}px`,
                borderRadius: '1px',
                backgroundColor: active ? tone : 'var(--border-strong)',
                opacity: active ? 1 : status === 'wont-fit' ? 0.38 : 0.42,
              }}
            />
          );
        })}
      </span>
      <span className="font-semibold">{label}</span>
      {detail ? (
        <span className="font-mono text-[11px] font-normal tabular-nums text-[var(--text-muted)]">
          · {detail}
        </span>
      ) : null}
    </span>
  );
}
