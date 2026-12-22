import type { MemoryBreakdown } from '../types/hardware';
import { formatContext, formatGb } from './formatters';

interface MemoryBarProps {
  memory: MemoryBreakdown;
  unifiedMemory: boolean;
  isCpuOnly: boolean;
}

export function MemoryBar({ memory, unifiedMemory, isCpuOnly }: MemoryBarProps) {
  const ceiling = isCpuOnly ? memory.totalAddressableGb : memory.usableVramGb;
  const maxScale = Math.max(ceiling * 1.14, memory.totalNeededGb * 1.08, 1);

  const weightsPct = Math.min(100, (memory.weightsGb / maxScale) * 100);
  const kvPct = Math.min(100 - weightsPct, (memory.kvCacheGb / maxScale) * 100);
  const overheadPct = Math.min(
    100 - weightsPct - kvPct,
    (memory.overheadGb / maxScale) * 100
  );
  const ceilingPct = ceiling > 0 ? Math.min(98.5, Math.max(1.5, (ceiling / maxScale) * 100)) : 0;
  const exceedsCeiling = ceiling > 0 && memory.totalNeededGb > ceiling;
  const deltaGb = Math.abs(ceiling - memory.totalNeededGb);

  const poolLabel = isCpuOnly
    ? 'Usable RAM'
    : unifiedMemory
    ? 'Unified memory'
    : 'Usable VRAM';

  return (
    <div className="space-y-3">
      {/* Top metrics row */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
          <span className="font-medium text-[var(--text-secondary)]">Memory used</span>
          <span className="font-mono text-sm font-semibold tabular-nums tracking-[-0.02em] text-[var(--text-primary)]">
            {formatGb(memory.totalNeededGb)}
          </span>
          {ceiling > 0 ? (
            <span
              className={`font-mono text-[11px] font-medium tabular-nums ${
                exceedsCeiling
                  ? 'text-orange-700 dark:text-orange-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {exceedsCeiling ? `(${formatGb(deltaGb)} over)` : `(${formatGb(deltaGb)} free)`}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-baseline gap-x-1.5 text-xs text-[var(--text-secondary)]">
          <span>{poolLabel}:</span>
          <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
            {formatGb(ceiling)}
          </span>
          {!isCpuOnly && !unifiedMemory && memory.totalAddressableGb > memory.usableVramGb ? (
            <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
              ({formatGb(memory.totalAddressableGb)} w/ RAM)
            </span>
          ) : null}
        </div>
      </div>

      {/* Rounded tactile memory gauge with ceiling marker */}
      <div className="relative py-1.5">
        <div
          className="relative h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)] ring-1 ring-inset ring-black/[0.07] dark:ring-white/[0.09]"
          role="img"
          aria-label={`Model weights ${formatGb(memory.weightsGb)}, chat memory ${formatGb(memory.kvCacheGb)}, app overhead ${formatGb(memory.overheadGb)} out of ${formatGb(ceiling)} ${poolLabel}`}
        >
          <div className="flex h-full w-full">
            {weightsPct > 0 ? (
              <div
                style={{ width: `${weightsPct}%` }}
                className="h-full bg-[#2563eb] dark:bg-[#60a5fa] transition-all duration-300 ease-out"
                title={`Model weights: ${formatGb(memory.weightsGb)}`}
              />
            ) : null}
            {kvPct > 0 ? (
              <div
                style={{ width: `${kvPct}%` }}
                className="h-full border-l border-white/45 bg-[#d97706] dark:border-black/30 dark:bg-[#fbbf24] transition-all duration-300 ease-out"
                title={`Chat memory (KV cache): ${formatGb(memory.kvCacheGb)}`}
              />
            ) : null}
            {overheadPct > 0 ? (
              <div
                style={{ width: `${overheadPct}%` }}
                className="h-full border-l border-white/45 bg-[#64748b] dark:border-black/30 dark:bg-[#94a3b8] transition-all duration-300 ease-out"
                title={`App overhead: ${formatGb(memory.overheadGb)}`}
              />
            ) : null}
          </div>
        </div>

        {/* Crisp ceiling indicator marker */}
        {ceilingPct > 0 ? (
          <div
            style={{ left: `${ceilingPct}%` }}
            className="pointer-events-none absolute top-0 bottom-0 -translate-x-1/2 flex flex-col items-center transition-all duration-300 ease-out"
            title={`${poolLabel} limit: ${formatGb(ceiling)}`}
          >
            <span
              className={`h-full w-[2px] rounded-full ${
                exceedsCeiling
                  ? 'bg-orange-600 shadow-[0_0_0_2px_rgba(234,88,12,0.18)] dark:bg-orange-400'
                  : 'bg-[var(--text-primary)] shadow-[0_0_0_2px_rgba(255,255,255,0.6)] dark:shadow-[0_0_0_2px_rgba(14,16,19,0.75)]'
              }`}
            />
            <span className="sr-only">
              {poolLabel} ceiling at {formatGb(ceiling)}
            </span>
          </div>
        ) : null}
      </div>

      {/* Plain-English uncluttered legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#2563eb] dark:bg-[#60a5fa]" aria-hidden="true" />
          <span>Model weights</span>
          <span className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
            {formatGb(memory.weightsGb)}
          </span>
        </span>
        {memory.kvCacheGb > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#d97706] dark:bg-[#fbbf24]" aria-hidden="true" />
            <span>Chat memory ({formatContext(memory.effectiveContext)})</span>
            <span className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
              {formatGb(memory.kvCacheGb)}
            </span>
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#64748b] dark:bg-[#94a3b8]" aria-hidden="true" />
          <span>Overhead</span>
          <span className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
            {formatGb(memory.overheadGb)}
          </span>
        </span>
        {ceiling > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`h-3 w-[2px] rounded-full ${
                exceedsCeiling ? 'bg-orange-600 dark:bg-orange-400' : 'bg-[var(--text-primary)]'
              }`}
              aria-hidden="true"
            />
            <span>Limit</span>
            <span className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
              {formatGb(ceiling)}
            </span>
          </span>
        ) : null}
      </div>
    </div>
  );
}
