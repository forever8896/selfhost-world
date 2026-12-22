import { useEffect } from 'react';
import {
  Check,
  Cpu,
  Radar,
  SlidersHorizontal,
  X,
  ArrowRight,
  Info,
} from 'lucide-react';
import { useWiki } from '../context/WikiContext';
import { HARDWARE_PRESETS, getPresetById } from '../lib/hardwarePresets';
import { getUsableSystemRamGb, getUsableVramGb } from '../lib/pairing';
import {
  BACKEND_LABELS,
  CONTEXT_OPTIONS,
  HARDWARE_CATEGORY_GROUPS,
  KV_OPTIONS,
  formatGb,
} from './formatters';

export function HardwareModal() {
  const {
    hardware,
    setHardware,
    prefs,
    updatePrefs,
    detectionResult,
    isDetecting,
    runAutoDetect,
    hardwareModalOpen,
    setHardwareModalOpen,
  } = useWiki();

  useEffect(() => {
    if (!hardwareModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHardwareModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hardwareModalOpen, setHardwareModalOpen]);

  if (!hardwareModalOpen) return null;

  const usableVram = getUsableVramGb(hardware, prefs);
  const usableRam = getUsableSystemRamGb(hardware);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hw-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setHardwareModalOpen(false);
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl sm:rounded-xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <Cpu size={18} className="shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="hw-modal-title"
                className="truncate font-serif text-lg font-semibold text-[var(--text-primary)]"
              >
                Select Your Hardware Profile
              </h2>
              <p className="truncate text-xs text-[var(--text-secondary)]">
                Active: <span className="font-mono font-medium text-[var(--text-primary)]">{hardware.name}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setHardwareModalOpen(false)}
            aria-label="Close hardware switcher"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="thin-scrollbar flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
          {/* Auto-Detect Card */}
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Auto-Detect This Device
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Probes WebGPU &amp; WebGL renderer strings, OS, and logical CPU cores locally in your browser.
                </p>
              </div>
              <button
                type="button"
                disabled={isDetecting}
                onClick={() => void runAutoDetect()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-[var(--link-wiki)] px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                <Radar size={14} className={isDetecting ? 'animate-spin' : ''} aria-hidden="true" />
                <span>{isDetecting ? 'Detecting…' : 'Auto-Detect My Device'}</span>
              </button>
            </div>

            {detectionResult ? (
              <div className="mt-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-xs space-y-2">
                <div className="flex items-start gap-2">
                  <Info size={14} className="mt-0.5 shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
                  <p className="m-0 leading-relaxed text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)] uppercase tracking-wide text-[10px] mr-1.5">
                      {detectionResult.confidence} confidence:
                    </span>
                    {detectionResult.explanation}
                  </p>
                </div>
                {detectionResult.suggestedPresetIds.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Quick match:
                    </span>
                    {detectionResult.suggestedPresetIds.map((pid) => {
                      const preset = getPresetById(pid);
                      if (!preset) return null;
                      const isSelected = hardware.id === preset.id;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => setHardware(preset)}
                          className={`rounded border px-2 py-0.5 font-mono text-[11px] transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-[var(--link-wiki)] bg-[var(--link-wiki)] text-white'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          {preset.shortName}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Context Length & KV Cache Quick Controls */}
          <div className="grid gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[var(--text-primary)]">
                Target Context Window
              </span>
              <div className="flex flex-wrap gap-1">
                {CONTEXT_OPTIONS.map((opt) => {
                  const active = prefs.contextLength === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updatePrefs({ contextLength: opt.value })}
                      className={`rounded border px-2 py-1 font-mono text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[var(--text-primary)]">
                KV Cache Quantization
              </span>
              <div className="flex flex-wrap gap-1">
                {KV_OPTIONS.map((opt) => {
                  const active = prefs.kvCacheQuant === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updatePrefs({ kvCacheQuant: opt.value })}
                      title={opt.hint}
                      className={`rounded border px-2.5 py-1 font-mono text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {hardware.unifiedMemory ? (
                <label className="mt-1.5 flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(prefs.highUnifiedLimit)}
                    onChange={(e) => updatePrefs({ highUnifiedLimit: e.target.checked })}
                    className="rounded border-[var(--border-strong)]"
                  />
                  <span>Raise macOS wired limit (85% unified pool instead of 75%)</span>
                </label>
              ) : null}
            </div>
          </div>

          {/* Active memory summary strip */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)]">
            <span>
              Backend: <strong className="font-mono text-[var(--text-primary)]">{BACKEND_LABELS[hardware.backend]}</strong>
            </span>
            <span>
              Usable GPU Pool: <strong className="font-mono tabular-nums text-[var(--text-primary)]">{formatGb(usableVram)}</strong>
            </span>
            {!hardware.unifiedMemory ? (
              <span>
                Offloadable RAM: <strong className="font-mono tabular-nums text-[var(--text-primary)]">{formatGb(usableRam)}</strong>
              </span>
            ) : null}
            <span>
              Bandwidth: <strong className="font-mono tabular-nums text-[var(--text-primary)]">{hardware.memoryBandwidthGBs} GB/s</strong>
            </span>
          </div>

          {/* Grouped 1-tap Presets */}
          <div className="space-y-4">
            {HARDWARE_CATEGORY_GROUPS.map((group) => {
              const presets = HARDWARE_PRESETS.filter((p) =>
                group.categories.includes(p.category)
              );
              if (presets.length === 0) return null;
              return (
                <div key={group.id} className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {group.label}
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {presets.map((preset) => {
                      const active = hardware.id === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setHardware(preset)}
                          className={`flex items-start justify-between gap-2 rounded-md border p-2.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--link-wiki)] bg-[var(--link-wiki)]/8'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                                {preset.shortName}
                              </span>
                              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                                {preset.memoryBandwidthGBs} GB/s
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]">
                              {preset.name}
                            </p>
                          </div>
                          {active ? (
                            <Check
                              size={15}
                              className="mt-0.5 shrink-0 text-[var(--link-wiki)]"
                              aria-hidden="true"
                            />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 sm:px-5">
          <a
            href="#/hardware"
            onClick={() => setHardwareModalOpen(false)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold wiki-link"
          >
            <SlidersHorizontal size={13} aria-hidden="true" />
            <span>Open Custom Hardware Builder &amp; VRAM Calculator</span>
            <ArrowRight size={13} aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={() => setHardwareModalOpen(false)}
            className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-page)] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
