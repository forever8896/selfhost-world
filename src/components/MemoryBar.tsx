import type { MemoryBreakdown } from '../types/hardware';
import { formatContext, formatGb } from './formatters';

interface MemoryBarProps {
  memory: MemoryBreakdown;
  unifiedMemory: boolean;
  isCpuOnly: boolean;
}

export function MemoryBar({ memory, unifiedMemory, isCpuOnly }: MemoryBarProps) {
  const ceiling = isCpuOnly ? memory.totalAddressableGb : memory.usableVramGb;
  const maxScale = Math.max(
    ceiling * 1.12,
    memory.totalNeededGb * 1.08,
    1
  );

  const weightsPct = Math.min(100, (memory.weightsGb / maxScale) * 100);
  const kvPct = Math.min(100 - weightsPct, (memory.kvCacheGb / maxScale) * 100);
  const overheadPct = Math.min(
    100 - weightsPct - kvPct,
    (memory.overheadGb / maxScale) * 100
  );
  const ceilingPct = ceiling > 0 ? Math.min(99, (ceiling / maxScale) * 100) : 0;
  const exceedsCeiling = ceiling > 0 && memory.totalNeededGb > ceiling;

  const poolLabel = isCpuOnly
    ? 'Usable System RAM'
    : unifiedMemory
    ? 'Usable Unified Pool'
    : 'Usable VRAM';

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
        <div className="flex items-baseline gap-1.5">
          <span className="font-medium text-[var(--text-secondary)]">Estimated Memory Footprint:</span>
          <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
            {formatGb(memory.totalNeededGb)}
          </span>
        </div>
        <div className="flex items-baseline gap-1.5 text-[var(--text-secondary)]">
          <span>{poolLabel}:</span>
          <span
            className={`font-mono font-semibold tabular-nums ${
              exceedsCeiling
                ? 'text-orange-700 dark:text-orange-300'
                : 'text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {formatGb(ceiling)}
          </span>
          {!isCpuOnly && !unifiedMemory && memory.totalAddressableGb > memory.usableVramGb ? (
            <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
              ({formatGb(memory.totalAddressableGb)} w/ RAM)
            </span>
          ) : null}
        </div>
      </div>

      {/* Stacked bar with marked ceiling marker */}
      <div className="relative pt-1 pb-1">
        <div
          className="relative h-4 w-full overflow-hidden rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
          role="img"
          aria-label={`Weights ${formatGb(memory.weightsGb)}, KV cache ${formatGb(memory.kvCacheGb)}, Overhead ${formatGb(memory.overheadGb)} out of ${formatGb(ceiling)} ${poolLabel}`}
        >
          <div className="flex h-full w-full">
            {weightsPct > 0 ? (
              <div
                style={{ width: `${weightsPct}%` }}
                className="h-full bg-[#2c5282] dark:bg-[#4c82d6] transition-[width] duration-200"
                title={`Model weights: ${formatGb(memory.weightsGb)}`}
              />
            ) : null}
            {kvPct > 0 ? (
              <div
                style={{ width: `${kvPct}%` }}
                className="h-full bg-[#b7791f] dark:bg-[#d69e2e] border-l border-white/25 transition-[width] duration-200"
                title={`KV cache: ${formatGb(memory.kvCacheGb)}`}
              />
            ) : null}
            {overheadPct > 0 ? (
              <div
                style={{ width: `${overheadPct}%` }}
                className="h-full bg-[#6b7280] dark:bg-[#7c8594] border-l border-white/25 transition-[width] duration-200"
                title={`Runtime overhead: ${formatGb(memory.overheadGb)}`}
              />
            ) : null}
          </div>
        </div>

        {/* Ceiling vertical hairline */}
        {ceilingPct > 0 ? (
          <div
            style={{ left: `${ceilingPct}%` }}
            className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[var(--text-primary)]"
            title={`${poolLabel} limit: ${formatGb(ceiling)}`}
          >
            <span className="sr-only">
              {poolLabel} ceiling at {formatGb(ceiling)}
            </span>
          </div>
        ) : null}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-[#2c5282] dark:bg-[#4c82d6]" />
          <span>Weights</span>
          <span className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
            {formatGb(memory.weightsGb)}
          </span>
        </span>
        {memory.kvCacheGb > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#b7791f] dark:bg-[#d69e2e]" />
            <span>KV Cache ({formatContext(memory.effectiveContext)})</span>
            <span className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
              {formatGb(memory.kvCacheGb)}
            </span>
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-[#6b7280] dark:bg-[#7c8594]" />
          <span>Overhead</span>
          <span className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
            {formatGb(memory.overheadGb)}
          </span>
        </span>
        {ceiling > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-0.5 bg-[var(--text-primary)]" />
            <span>
              {poolLabel} ({formatGb(ceiling)})
            </span>
          </span>
        ) : null}
      </div>
    </div>
  );
}
