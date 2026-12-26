import { useState } from 'react';
import { ChevronDown, ChevronUp, Cpu, Info, Radar, SlidersHorizontal } from 'lucide-react';
import { useWiki } from '../context/WikiContext';
import { getPresetById } from '../lib/hardwarePresets';
import { getUsableSystemRamGb, getUsableVramGb } from '../lib/pairing';
import { CONTEXT_OPTIONS, KV_OPTIONS, formatGb } from './formatters';

const FRIENDLY_QUICK_PRESETS: { id: string; label: string }[] = [
  { id: 'apple-m2-16gb', label: 'MacBook (16 GB)' },
  { id: 'apple-m3-max-64gb', label: 'MacBook Pro (64 GB)' },
  { id: 'nvidia-rtx-3060-12gb', label: 'Gaming PC (12 GB)' },
  { id: 'nvidia-rtx-4090-24gb', label: 'RTX 4090 (24 GB)' },
  { id: 'cpu-laptop-16gb', label: 'Regular Laptop (CPU)' },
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

  const [showAdvanced, setShowAdvanced] = useState(false);

  const usableVram = getUsableVramGb(hardware, prefs);
  const usableRam = getUsableSystemRamGb(hardware);

  const plainMemorySummary =
    hardware.backend === 'cpu'
      ? `~${formatGb(usableRam)} available system memory (runs on CPU)`
      : hardware.unifiedMemory
      ? `~${formatGb(usableVram)} usable memory shared for AI models`
      : `~${formatGb(usableVram)} dedicated graphics memory (+ ${formatGb(usableRam)} system RAM backup)`;

  return (
    <section
      aria-label="Active device selector"
      className="editorial-card rounded-2xl p-4 sm:p-6 space-y-4"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Active device summary */}
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--accent-cobalt)]">
            <Cpu size={17} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Matched to your device
              </span>
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                {hardware.name}
              </span>
            </div>
            <p className="mt-1 text-xs tabular-nums text-[var(--text-secondary)]">
              {plainMemorySummary}
            </p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isDetecting}
            onClick={() => void runAutoDetect()}
            className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-2 rounded-full bg-[var(--text-primary)] px-4 py-2 text-xs font-semibold text-[var(--bg-surface)] transition-opacity duration-200 hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            <Radar size={13} className={isDetecting ? 'animate-spin' : ''} aria-hidden="true" />
            <span>{isDetecting ? 'Detecting…' : 'Auto-Detect My Device'}</span>
          </button>
          <button
            type="button"
            onClick={() => setHardwareModalOpen(true)}
            className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors duration-200 hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <SlidersHorizontal size={13} aria-hidden="true" />
            <span>All Devices</span>
          </button>
          <a
            href="#/hardware"
            className="inline-flex min-h-[40px] sm:min-h-[36px] items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] no-underline transition-colors duration-200 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            Custom Rig →
          </a>
        </div>
      </div>

      {/* Detection feedback banner */}
      {detectionResult ? (
        <div className="flex items-start gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 text-xs text-[var(--text-secondary)]">
          <Info size={14} className="mt-0.5 shrink-0 text-[var(--accent-cobalt)]" aria-hidden="true" />
          <div className="min-w-0 space-y-2">
            <p className="m-0 leading-relaxed">{detectionResult.explanation}</p>
            {detectionResult.suggestedPresetIds.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-[var(--text-muted)]">Closest matches:</span>
                {detectionResult.suggestedPresetIds.map((pid) => {
                  const preset = getPresetById(pid);
                  if (!preset) return null;
                  const active = hardware.id === preset.id;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => setHardware(preset)}
                      className={`inline-flex min-h-[32px] items-center rounded-full border px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent-cobalt)] bg-[var(--accent-cobalt)] text-white'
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

      {/* Friendly Device Chips + Progressive Disclosure for Advanced Memory Tuning */}
      <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {FRIENDLY_QUICK_PRESETS.map(({ id, label }) => {
            const preset = getPresetById(id);
            if (!preset) return null;
            const active = hardware.id === preset.id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setHardware(preset)}
                className={`inline-flex min-h-[36px] sm:min-h-[32px] items-center rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-200 cursor-pointer ${
                  active
                    ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          aria-expanded={showAdvanced}
          className="inline-flex min-h-[36px] sm:min-h-[32px] shrink-0 items-center gap-1 self-start text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] sm:self-auto cursor-pointer"
        >
          <span>Advanced memory tuning</span>
          {showAdvanced ? (
            <ChevronUp size={13} aria-hidden="true" />
          ) : (
            <ChevronDown size={13} aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Collapsible Advanced Controls (hidden by default for beginner serenity) */}
      {showAdvanced ? (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            <label htmlFor="hw-bar-ctx" className="text-[11px] font-medium text-[var(--text-muted)]">
              Conversation length (Context):
            </label>
            <select
              id="hw-bar-ctx"
              value={prefs.contextLength}
              onChange={(e) => updatePrefs({ contextLength: Number(e.target.value) })}
              className="min-h-[36px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs tabular-nums text-[var(--text-primary)]"
            >
              {CONTEXT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              Memory compression (KV Cache):
            </span>
            <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1">
              {KV_OPTIONS.map((opt) => {
                const active = prefs.kvCacheQuant === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updatePrefs({ kvCacheQuant: opt.value })}
                    title={opt.hint}
                    className={`min-h-[32px] rounded-lg px-3 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-subtle)] font-semibold text-[var(--text-primary)]'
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
      ) : null}
    </section>
  );
}
