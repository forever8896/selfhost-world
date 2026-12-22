import { Cpu, Radar, SlidersHorizontal, Info } from 'lucide-react';
import { useWiki } from '../context/WikiContext';
import { getPresetById } from '../lib/hardwarePresets';
import { getUsableVramGb, getUsableSystemRamGb } from '../lib/pairing';
import { CONTEXT_OPTIONS, KV_OPTIONS, formatGb } from './formatters';

const QUICK_PRESET_IDS = [
  'apple-m2-16gb',
  'apple-m3-max-64gb',
  'nvidia-rtx-3060-12gb',
  'nvidia-rtx-4090-24gb',
  'nvidia-2x-3090-48gb',
  'cpu-laptop-16gb',
];

export function HardwareBar() {
  const {
    hardware,
    setHardware,
    prefs,
    updatePrefs,
    detectionResult,
    isDetecting,
    runAutoDetect,
    setHardwareModalOpen,
  } = useWiki();

  const usableVram = getUsableVramGb(hardware, prefs);
  const usableRam = getUsableSystemRamGb(hardware);

  return (
    <section
      aria-label="Active hardware pairing controls"
      className="wiki-surface rounded-lg p-3.5 sm:p-4"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Active hardware summary */}
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--link-wiki)]">
            <Cpu size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Pairing for
              </span>
              <span className="font-semibold text-sm text-[var(--text-primary)]">
                {hardware.name}
              </span>
            </div>
            <p className="mt-0.5 font-mono text-xs text-[var(--text-secondary)] tabular-nums">
              {hardware.backend === 'cpu'
                ? `${formatGb(usableRam)} usable RAM · CPU-only · ${hardware.memoryBandwidthGBs} GB/s`
                : hardware.unifiedMemory
                ? `${formatGb(usableVram)} usable unified pool · ${hardware.memoryBandwidthGBs} GB/s`
                : `${formatGb(usableVram)} usable VRAM + ${formatGb(usableRam)} offload RAM · ${hardware.memoryBandwidthGBs} GB/s`}
            </p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isDetecting}
            onClick={() => void runAutoDetect()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--link-wiki)] px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            <Radar size={13} className={isDetecting ? 'animate-spin' : ''} aria-hidden="true" />
            <span>{isDetecting ? 'Detecting…' : 'Auto-Detect'}</span>
          </button>
          <button
            type="button"
            onClick={() => setHardwareModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <SlidersHorizontal size={13} aria-hidden="true" />
            <span>All Presets</span>
          </button>
          <a
            href="#/hardware"
            className="inline-flex items-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] no-underline hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            Custom Rig →
          </a>
        </div>
      </div>

      {/* Detection feedback banner */}
      {detectionResult ? (
        <div className="mt-3 flex items-start gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)]">
          <Info size={14} className="mt-0.5 shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
          <div className="min-w-0 space-y-1.5">
            <p className="m-0 leading-relaxed">{detectionResult.explanation}</p>
            {detectionResult.suggestedPresetIds.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[11px] text-[var(--text-muted)] mr-1">Suggested:</span>
                {detectionResult.suggestedPresetIds.map((pid) => {
                  const preset = getPresetById(pid);
                  if (!preset) return null;
                  const active = hardware.id === preset.id;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => setHardware(preset)}
                      className={`rounded border px-2 py-0.5 font-mono text-[11px] transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--link-wiki)] bg-[var(--link-wiki)] text-white'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {preset.shortName}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Quick Presets + Context/KV Controls Row */}
      <div className="mt-3 flex flex-col gap-2.5 border-t border-[var(--border-hairline)] pt-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[var(--text-muted)] mr-0.5">
            Quick presets:
          </span>
          {QUICK_PRESET_IDS.map((pid) => {
            const preset = getPresetById(pid);
            if (!preset) return null;
            const active = hardware.id === preset.id;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => setHardware(preset)}
                className={`rounded border px-2 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                }`}
              >
                {preset.shortName}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <label htmlFor="hw-bar-ctx" className="text-[11px] font-medium text-[var(--text-muted)]">
              Context:
            </label>
            <select
              id="hw-bar-ctx"
              value={prefs.contextLength}
              onChange={(e) => updatePrefs({ contextLength: Number(e.target.value) })}
              className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 font-mono text-xs text-[var(--text-primary)]"
            >
              {CONTEXT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">KV Cache:</span>
            <div className="inline-flex rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5">
              {KV_OPTIONS.map((opt) => {
                const active = prefs.kvCacheQuant === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updatePrefs({ kvCacheQuant: opt.value })}
                    title={opt.hint}
                    className={`rounded px-1.5 py-0.5 font-mono text-[11px] transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-surface)] font-semibold text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
