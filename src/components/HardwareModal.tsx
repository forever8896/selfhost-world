import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Cpu,
  Info,
  Radar,
  SlidersHorizontal,
  X,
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

  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hardwareModalOpen) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const selector =
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const getFocusable = () =>
      dialog
        ? Array.from(dialog.querySelectorAll<HTMLElement>(selector)).filter(
            (el) => el.getClientRects().length > 0
          )
        : [];
    const frame = window.requestAnimationFrame(() => {
      (getFocusable()[0] ?? dialog)?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setHardwareModalOpen(false);
        return;
      }
      if (e.key !== 'Tab') return;
      const focusable = getFocusable();
      if (focusable.length === 0) {
        e.preventDefault();
        dialog?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === dialog || !dialog?.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || active === dialog || !dialog?.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [hardwareModalOpen, setHardwareModalOpen]);

  if (!hardwareModalOpen) return null;

  const usableVram = getUsableVramGb(hardware, prefs);
  const usableRam = getUsableSystemRamGb(hardware);

  const visibleGroups =
    selectedGroup === 'all'
      ? HARDWARE_CATEGORY_GROUPS
      : HARDWARE_CATEGORY_GROUPS.filter((g) => g.id === selectedGroup);

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#131210]/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hw-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setHardwareModalOpen(false);
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--link-wiki)]">
              <Cpu size={16} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="hw-modal-title"
                className="m-0 truncate font-display text-lg font-semibold text-[var(--text-primary)]"
              >
                Choose Your Device
              </h2>
              <p className="m-0 truncate text-xs text-[var(--text-muted)]">
                Active:{' '}
                <span className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
                  {hardware.shortName}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setHardwareModalOpen(false)}
            aria-label="Close hardware switcher"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="thin-scrollbar flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
          {/* Prominent Auto-Detect Action */}
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/80 p-4 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="m-0 text-sm font-semibold text-[var(--text-primary)]">
                  Auto-Detect My Device
                </p>
                <p className="m-0 text-xs text-[var(--text-secondary)]">
                  Checks GPU, OS, and CPU cores privately in your browser.
                </p>
              </div>
              <button
                type="button"
                disabled={isDetecting}
                onClick={() => void runAutoDetect()}
                className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--link-wiki)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 sm:min-h-10"
              >
                <Radar size={14} className={isDetecting ? 'animate-spin' : ''} aria-hidden="true" />
                <span>{isDetecting ? 'Detecting…' : 'Auto-Detect My Device'}</span>
              </button>
            </div>

            {detectionResult ? (
              <div className="mt-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-xs space-y-2">
                <div className="flex items-start gap-2">
                  <Info size={14} className="mt-1 shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
                  <p className="m-0 leading-relaxed text-[var(--text-secondary)]">
                    <span className="mr-2 font-mono text-xs font-semibold uppercase tracking-wide text-[var(--text-primary)]">
                      {detectionResult.confidence} confidence:
                    </span>
                    {detectionResult.explanation}
                  </p>
                </div>
                {detectionResult.suggestedPresetIds.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[11px] text-[var(--text-muted)]">Closest:</span>
                    {detectionResult.suggestedPresetIds.map((pid) => {
                      const preset = getPresetById(pid);
                      if (!preset) return null;
                      const isSelected = hardware.id === preset.id;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => setHardware(preset)}
                          className={`min-h-[36px] cursor-pointer rounded-full border px-3 py-1 font-mono text-[11px] tabular-nums transition-colors ${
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

          {/* Active Summary Strip */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] px-4 py-2 text-xs text-[var(--text-secondary)]">
            <span>
              <strong className="font-mono font-medium text-[var(--text-primary)]">
                {BACKEND_LABELS[hardware.backend]}
              </strong>
            </span>
            <span>
              Usable GPU:{' '}
              <strong className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
                {formatGb(usableVram)}
              </strong>
            </span>
            {!hardware.unifiedMemory ? (
              <span>
                RAM offload:{' '}
                <strong className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
                  {formatGb(usableRam)}
                </strong>
              </span>
            ) : null}
            <span>
              <strong className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
                {hardware.memoryBandwidthGBs} GB/s
              </strong>
            </span>
          </div>

          {/* Category Filter Pills */}
          <div
            className="thin-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
            role="tablist"
            aria-label="Filter device categories"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedGroup === 'all'}
              onClick={() => setSelectedGroup('all')}
              className={`min-h-[36px] shrink-0 cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                selectedGroup === 'all'
                  ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              All ({HARDWARE_PRESETS.length})
            </button>
            {HARDWARE_CATEGORY_GROUPS.map((group) => {
              const count = HARDWARE_PRESETS.filter((p) =>
                group.categories.includes(p.category)
              ).length;
              if (count === 0) return null;
              const active = selectedGroup === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedGroup(active ? 'all' : group.id)}
                  className={`min-h-[36px] shrink-0 cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {group.label}
                </button>
              );
            })}
          </div>

          {/* Grouped Scannable Presets */}
          <div className="space-y-4">
            {visibleGroups.map((group) => {
              const presets = HARDWARE_PRESETS.filter((p) =>
                group.categories.includes(p.category)
              );
              if (presets.length === 0) return null;
              return (
                <div key={group.id} className="space-y-2">
                  <h3 className="m-0 font-mono text-xs font-semibold uppercase tracking-widest text-[var(--text-muted)]">
                    {group.label}
                  </h3>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {presets.map((preset) => {
                      const active = hardware.id === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setHardware(preset)}
                          className={`flex min-w-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--link-wiki)] bg-[var(--link-wiki)]/8'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-page)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/70'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="truncate text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                                {preset.shortName}
                              </span>
                              <span className="shrink-0 font-mono text-xs tabular-nums text-[var(--text-muted)]">
                                {preset.memoryBandwidthGBs} GB/s
                              </span>
                            </div>
                            <p className="m-0 mt-1 truncate text-[11px] text-[var(--text-secondary)]">
                              {preset.name}
                            </p>
                          </div>
                          {active ? (
                            <Check
                              size={15}
                              className="shrink-0 text-[var(--link-wiki)]"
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

          {/* Collapsible Advanced Memory Settings */}
          <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]">
            <button
              type="button"
              onClick={() => setAdvancedOpen((v) => !v)}
              aria-expanded={advancedOpen}
              className="flex w-full items-center justify-between gap-2 px-4 py-2 text-left text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--text-primary)] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal size={12} aria-hidden="true" />
                <span>Advanced memory settings</span>
              </span>
              <ChevronDown
                size={14}
                className={`transition-transform ${advancedOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {advancedOpen ? (
              <div className="grid gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-4 sm:grid-cols-2">
                <div className="space-y-2">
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
                          className={`min-h-[36px] cursor-pointer rounded-lg border px-2 py-1 font-mono text-xs transition-colors ${
                            active
                              ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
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
                          className={`min-h-[36px] cursor-pointer rounded-lg border px-3 py-1 font-mono text-xs transition-colors ${
                            active
                              ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  {hardware.unifiedMemory ? (
                    <label className="mt-2 flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(prefs.highUnifiedLimit)}
                        onChange={(e) => updatePrefs({ highUnifiedLimit: e.target.checked })}
                        className="rounded border-[var(--border-strong)]"
                      />
                      <span>Raise macOS wired limit (85% pool)</span>
                    </label>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 sm:px-6 sm:py-4">
          <a
            href="#/hardware"
            onClick={() => setHardwareModalOpen(false)}
            className="inline-flex items-center gap-2 text-xs font-semibold wiki-link"
          >
            <span>Open Hardware Workbench</span>
            <ArrowRight size={13} aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={() => setHardwareModalOpen(false)}
            className="min-h-[44px] cursor-pointer rounded-full bg-[var(--text-primary)] px-4 py-2 text-xs font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90 sm:min-h-10"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
