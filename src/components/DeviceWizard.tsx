import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  HelpCircle,
  Loader2,
  Radar,
  Smartphone,
} from 'lucide-react';
import { useWiki } from '../context/WikiContext';
import { getPresetById } from '../lib/hardwarePresets';
import { HardwareIllustration, type HardwareIllustrationFamily } from './VisualGraphics';

interface MemoryOption {
  label: string;
  presetId: string;
  sub?: string;
}

const MAC_RAM_OPTIONS: MemoryOption[] = [
  { label: '8 GB', presetId: 'apple-m1-8gb' },
  { label: '16 GB', presetId: 'apple-m2-16gb' },
  { label: '24 GB', presetId: 'apple-m4-pro-24gb' },
  { label: '36 GB', presetId: 'apple-m3-pro-36gb' },
  { label: '48 GB', presetId: 'apple-m4-pro-48gb' },
  { label: '64 GB', presetId: 'apple-m3-max-64gb' },
  { label: '128 GB+', presetId: 'apple-m4-max-128gb' },
];

const NVIDIA_VRAM_OPTIONS: MemoryOption[] = [
  { label: '12 GB', presetId: 'nvidia-rtx-3060-12gb', sub: 'RTX 3060' },
  { label: '16 GB', presetId: 'nvidia-rtx-4060ti-16gb', sub: '4060 Ti / 4080' },
  { label: '24 GB', presetId: 'nvidia-rtx-4090-24gb', sub: 'RTX 3090 / 4090' },
  { label: '32 GB', presetId: 'nvidia-rtx-5090-32gb', sub: 'RTX 5090' },
  { label: '48 GB+', presetId: 'nvidia-rtx-6000-ada-48gb', sub: '2×24 / 6000 Ada' },
];

const AMD_VRAM_OPTIONS: MemoryOption[] = [
  { label: '24 GB', presetId: 'amd-rx-7900-xtx-24gb', sub: 'RX 7900 XTX' },
  { label: '128 GB', presetId: 'amd-strix-halo-128gb', sub: 'Strix Halo' },
  { label: '64 GB RAM', presetId: 'cpu-workstation-64gb', sub: 'Desktop / CPU' },
];

const FAMILY_CARDS: {
  id: HardwareIllustrationFamily;
  title: string;
  subtitle: string;
  instantPresetId?: string;
}[] = [
  {
    id: 'apple',
    title: 'Mac (M1–M4)',
    subtitle: 'Air, Pro, Studio, Mini',
  },
  {
    id: 'nvidia',
    title: 'NVIDIA PC',
    subtitle: 'GeForce RTX / CUDA',
  },
  {
    id: 'cpu',
    title: 'Regular Laptop',
    subtitle: 'No dedicated GPU',
    instantPresetId: 'cpu-laptop-16gb',
  },
  {
    id: 'amd',
    title: 'AMD / Custom',
    subtitle: 'Radeon, Strix, Server',
  },
];

const FRIENDLY_BADGE_LABELS: Record<string, string> = {
  'apple-m1-8gb': 'Mac · 8 GB',
  'apple-m2-16gb': 'MacBook · 16 GB',
  'apple-m4-pro-24gb': 'MacBook Pro · 24 GB',
  'apple-m3-pro-36gb': 'MacBook Pro · 36 GB',
  'apple-m4-pro-48gb': 'MacBook Pro · 48 GB',
  'apple-m3-max-64gb': 'MacBook Pro · 64 GB',
  'apple-m4-max-128gb': 'MacBook Pro · 128 GB',
  'apple-m2-ultra-192gb': 'Mac Studio · 192 GB',
  'apple-m3-ultra-512gb': 'Mac Studio · 512 GB',
  'nvidia-rtx-3060-12gb': 'RTX 3060 · 12 GB',
  'nvidia-rtx-4060ti-16gb': 'NVIDIA PC · 16 GB',
  'nvidia-rtx-3090-24gb': 'RTX 3090 · 24 GB',
  'nvidia-rtx-4090-24gb': 'RTX 4090 · 24 GB',
  'nvidia-rtx-5090-32gb': 'RTX 5090 · 32 GB',
  'nvidia-2x-3090-48gb': 'Dual RTX 3090 · 48 GB',
  'nvidia-2x-4090-48gb': 'Dual RTX 4090 · 48 GB',
  'nvidia-rtx-6000-ada-48gb': 'RTX 6000 Ada · 48 GB',
  'nvidia-h100-80gb': 'H100 · 80 GB',
  'amd-rx-7900-xtx-24gb': 'RX 7900 XTX · 24 GB',
  'amd-strix-halo-128gb': 'Strix Halo · 128 GB',
  'cpu-laptop-16gb': 'Regular Laptop · 16 GB',
  'cpu-workstation-64gb': 'Desktop PC · 64 GB',
};

export function DeviceWizard() {
  const {
    hardware,
    hardwareConfirmed,
    confirmHardware,
    resetHardwareConfirmation,
    detectionResult,
    isDetecting,
    runAutoDetect,
  } = useWiki();

  const [selectedFamily, setSelectedFamily] = useState<HardwareIllustrationFamily | null>(null);
  const [forceChooser, setForceChooser] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const friendlyLabel = FRIENDLY_BADGE_LABELS[hardware.id] ?? hardware.shortName;

  const handleConfirmPreset = (presetId: string) => {
    const preset = getPresetById(presetId);
    if (!preset) return;
    setSelectedFamily(null);
    setForceChooser(false);
    setShowHelp(false);
    confirmHardware(preset);
  };

  const handleFamilyTap = (card: (typeof FAMILY_CARDS)[number]) => {
    if (card.instantPresetId) {
      handleConfirmPreset(card.instantPresetId);
      return;
    }
    setSelectedFamily((prev) => (prev === card.id ? null : card.id));
    setShowHelp(false);
  };

  // Compact verified status pill bar when hardware is 100% confirmed
  if (hardwareConfirmed) {
    return (
      <div
        className="ow-animate-in flex w-full max-w-full flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:inline-flex sm:w-auto sm:flex-nowrap sm:rounded-full sm:py-1.5 sm:pl-2.5 sm:pr-3.5"
        role="status"
        aria-live="polite"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--accent-emerald)_14%,transparent)] text-[var(--accent-emerald)]"
            aria-hidden="true"
          >
            <Check size={12} strokeWidth={2.8} />
          </span>
          <span className="truncate text-xs text-[var(--text-secondary)]">
            Matched to your{' '}
            <strong className="font-semibold text-[var(--text-primary)]">{friendlyLabel}</strong>
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 text-xs">
          <span className="hidden h-3.5 w-px bg-[var(--border-hairline)] sm:block" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              setSelectedFamily(null);
              setForceChooser(true);
              setShowHelp(false);
              resetHardwareConfirmation();
            }}
            className="font-medium text-[var(--accent-cobalt)] transition-opacity hover:opacity-75 cursor-pointer whitespace-nowrap"
          >
            Switch computer
          </button>
          <button
            type="button"
            disabled={isDetecting}
            onClick={() => {
              setSelectedFamily(null);
              setForceChooser(false);
              void runAutoDetect();
            }}
            className="inline-flex items-center gap-1 font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            title="Run browser hardware detection again"
          >
            <Radar size={12} className={isDetecting ? 'animate-spin' : ''} aria-hidden="true" />
            <span>{isDetecting ? 'Scanning…' : 'Re-detect'}</span>
          </button>
        </div>
      </div>
    );
  }

  const mode = forceChooser ? 'needs-device' : detectionResult?.certaintyMode;
  const isNeedsRam = mode === 'needs-ram';
  const isNeedsVram = mode === 'needs-vram';
  const isMobileVisitor = mode === 'mobile-visitor' || detectionResult?.isMobileDevice === true;

  const vramOptions =
    detectionResult?.detectedFamily === 'amd' ? AMD_VRAM_OPTIONS : NVIDIA_VRAM_OPTIONS;

  const step2Options =
    selectedFamily === 'apple'
      ? MAC_RAM_OPTIONS
      : selectedFamily === 'nvidia'
      ? NVIDIA_VRAM_OPTIONS
      : selectedFamily === 'amd'
      ? AMD_VRAM_OPTIONS
      : null;

  const step2Hint =
    selectedFamily === 'apple'
      ? 'Click the Apple menu (top-left) › About This Mac › Memory.'
      : selectedFamily === 'nvidia'
      ? 'Windows: Task Manager (Ctrl+Shift+Esc) › Performance › GPU · Linux: nvidia-smi.'
      : selectedFamily === 'amd'
      ? 'Windows: Task Manager › Performance › GPU · Linux: rocm-smi.'
      : '';

  return (
    <section
      aria-label="Confirm your computer"
      className="studio-surface ow-animate-in relative w-full max-w-full overflow-hidden rounded-2xl p-4 sm:p-5"
    >
      {/* Delicate architectural dot-grid backdrop */}
      <div
        className="ow-dot-grid ow-dot-grid-fade pointer-events-none absolute inset-0"
        aria-hidden="true"
      />

      <div className="relative z-10 min-w-0 space-y-4">
        {/* Top micro status row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            {isDetecting ? (
              <>
                <Loader2 size={11} className="animate-spin text-[var(--accent-cobalt)]" aria-hidden="true" />
                <span>Checking your device…</span>
              </>
            ) : isNeedsRam ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-emerald)]" aria-hidden="true" />
                <span>Apple Silicon Mac detected</span>
              </>
            ) : isNeedsVram ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-cobalt)]" aria-hidden="true" />
                <span>
                  {detectionResult?.detectedFamily === 'amd' ? 'AMD GPU detected' : 'NVIDIA GPU detected'}
                </span>
              </>
            ) : isMobileVisitor && !forceChooser ? (
              <>
                <Smartphone size={11} className="text-[var(--accent-cobalt)]" aria-hidden="true" />
                <span>Mobile visitor</span>
              </>
            ) : (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-muted)]" aria-hidden="true" />
                <span>1–2 quick taps</span>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={isDetecting}
            onClick={() => {
              setSelectedFamily(null);
              setForceChooser(false);
              void runAutoDetect();
            }}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] disabled:opacity-50 cursor-pointer"
          >
            <Radar size={11} className={isDetecting ? 'animate-spin' : ''} aria-hidden="true" />
            <span>Re-detect</span>
          </button>
        </div>

        {/* SUB-VIEW 1: Apple Silicon Mac — 1-tap RAM confirmation */}
        {isNeedsRam && (
          <div className="space-y-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <h2 className="m-0 font-display text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-[19px]">
                  We detected your Mac — how much memory (RAM) does it have?
                </h2>
                <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Browsers keep your exact unified memory private. Tap once to lock in exact model speeds.
                </p>
              </div>
              <HardwareIllustration
                family="apple"
                className="hidden h-12 w-20 shrink-0 text-[var(--text-primary)] sm:block"
              />
            </div>

            <div className="flex flex-wrap gap-2" role="group" aria-label="Select Mac memory size">
              {MAC_RAM_OPTIONS.map((opt) => {
                const isSuggested = hardware.id === opt.presetId;
                return (
                  <button
                    key={opt.presetId}
                    type="button"
                    onClick={() => handleConfirmPreset(opt.presetId)}
                    className={`ow-card-hover inline-flex min-h-[40px] items-center justify-center rounded-xl border px-3.5 py-2 text-sm font-semibold tabular-nums cursor-pointer ${
                      isSuggested
                        ? 'border-[var(--accent-cobalt)] bg-[color-mix(in_srgb,var(--accent-cobalt)_8%,var(--bg-surface))] text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setShowHelp((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
                aria-expanded={showHelp}
              >
                <HelpCircle size={13} aria-hidden="true" />
                <span>How do I check? (3 sec)</span>
                <ChevronDown
                  size={13}
                  className={`transition-transform duration-200 ${showHelp ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  setForceChooser(true);
                  setSelectedFamily(null);
                  setShowHelp(false);
                }}
                className="text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
              >
                Not a Mac?
              </button>
            </div>

            {showHelp && (
              <div className="ow-animate-in rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Click the <strong className="font-semibold text-[var(--text-primary)]">Apple menu</strong>{' '}
                (top-left corner) ›{' '}
                <strong className="font-semibold text-[var(--text-primary)]">About This Mac</strong> › check{' '}
                <strong className="font-semibold text-[var(--text-primary)]">Memory</strong> (e.g. 16 GB or 24 GB).
              </div>
            )}
          </div>
        )}

        {/* SUB-VIEW 2: NVIDIA / AMD GPU detected, VRAM ambiguous */}
        {isNeedsVram && (
          <div className="space-y-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <h2 className="m-0 font-display text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-[19px]">
                  We detected your GPU — how much video memory (VRAM)?
                </h2>
                <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {detectionResult?.signals.gpuRenderer
                    ? `Detected ${detectionResult.signals.gpuRenderer}. Pick your VRAM tier to lock in exact compatibility.`
                    : 'Your browser hid the exact card tier. Tap your VRAM size below for accurate fit checks.'}
                </p>
              </div>
              <HardwareIllustration
                family={detectionResult?.detectedFamily === 'amd' ? 'amd' : 'nvidia'}
                className="hidden h-12 w-20 shrink-0 text-[var(--text-primary)] sm:block"
              />
            </div>

            <div className="flex flex-wrap gap-2" role="group" aria-label="Select GPU VRAM size">
              {vramOptions.map((opt) => (
                <button
                  key={opt.presetId}
                  type="button"
                  onClick={() => handleConfirmPreset(opt.presetId)}
                  className="ow-card-hover flex min-h-[42px] flex-col items-start justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-left hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <span className="text-sm font-semibold leading-tight text-[var(--text-primary)] tabular-nums">
                    {opt.label}
                  </span>
                  {opt.sub && (
                    <span className="mt-0.5 text-[10px] leading-tight text-[var(--text-muted)]">
                      {opt.sub}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setShowHelp((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
                aria-expanded={showHelp}
              >
                <HelpCircle size={13} aria-hidden="true" />
                <span>How to check: Task Manager › Performance › GPU</span>
                <ChevronDown
                  size={13}
                  className={`transition-transform duration-200 ${showHelp ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  setForceChooser(true);
                  setSelectedFamily(null);
                  setShowHelp(false);
                }}
                className="text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
              >
                Pick different computer
              </button>
            </div>

            {showHelp && (
              <div className="ow-animate-in rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {detectionResult?.quickHelpHint ||
                  'Windows: press Ctrl+Shift+Esc › Performance › GPU › look at Dedicated GPU memory. Linux: run nvidia-smi.'}
              </div>
            )}
          </div>
        )}

        {/* SUB-VIEW 3: Mobile visitor, privacy-shielded browser, or manual switcher */}
        {!isNeedsRam && !isNeedsVram && (
          <div className="space-y-4">
            <div className="min-w-0 space-y-1">
              <h2 className="m-0 font-display text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-[19px]">
                {isMobileVisitor && !forceChooser
                  ? "Browsing on your phone? Pick the computer you'll run AI on"
                  : 'What computer will you run AI on? (2 quick taps)'}
              </h2>
              <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)]">
                {isMobileVisitor && !forceChooser
                  ? 'Every recommendation and copy-paste command will tailor itself to that machine.'
                  : 'Pick your machine type below so every speed estimate and download size is accurate.'}
              </p>
            </div>

            {/* Step 1: 4 tactile visual cards */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {FAMILY_CARDS.map((card) => {
                const isSelected = selectedFamily === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleFamilyTap(card)}
                    className={`ow-card-hover group flex min-w-0 flex-col items-center justify-between gap-2 rounded-xl border px-3 py-3 text-center cursor-pointer ${
                      isSelected
                        ? 'border-[var(--accent-cobalt)] bg-[color-mix(in_srgb,var(--accent-cobalt)_6%,var(--bg-surface))] shadow-[0_0_0_1px_var(--accent-cobalt)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <HardwareIllustration
                      family={card.id}
                      className="h-11 w-16 text-[var(--text-primary)] transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-semibold leading-snug text-[var(--text-primary)] sm:text-[13px]">
                        {card.title}
                      </div>
                      <div className="text-[11px] leading-tight text-[var(--text-muted)]">
                        {card.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Step 2: Smoothly revealed 1-tap RAM / VRAM pills */}
            {step2Options && selectedFamily && (
              <div className="ow-animate-in space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {selectedFamily === 'apple'
                      ? 'Step 2 · How much memory (RAM) does your Mac have?'
                      : selectedFamily === 'nvidia'
                      ? 'Step 2 · How much video memory (VRAM) does your GPU have?'
                      : 'Step 2 · Pick your AMD or workstation setup'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedFamily(null)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <ArrowLeft size={11} aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {step2Options.map((opt) => (
                    <button
                      key={opt.presetId}
                      type="button"
                      onClick={() => handleConfirmPreset(opt.presetId)}
                      className="ow-card-hover flex min-h-[38px] flex-col items-start justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-left hover:border-[var(--border-strong)] cursor-pointer"
                    >
                      <span className="text-xs font-semibold text-[var(--text-primary)] tabular-nums sm:text-[13px]">
                        {opt.label}
                      </span>
                      {opt.sub && (
                        <span className="text-[10px] leading-tight text-[var(--text-muted)]">
                          {opt.sub}
                        </span>
                      )}
                    </button>
                  ))}

                  {selectedFamily === 'amd' && (
                    <a
                      href="#/hardware"
                      className="ow-card-hover inline-flex min-h-[38px] items-center rounded-xl border border-dashed border-[var(--border-strong)] bg-transparent px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] no-underline hover:bg-[var(--bg-surface)]"
                    >
                      Custom Rig →
                    </a>
                  )}
                </div>

                {step2Hint && (
                  <p className="m-0 pt-0.5 text-[11px] text-[var(--text-muted)]">
                    Tip: {step2Hint}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
