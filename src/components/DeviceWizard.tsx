import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ClipboardPaste,
  Copy,
  HelpCircle,
  Loader2,
  Radar,
  Smartphone,
  Terminal,
} from 'lucide-react';
import type { HostOS } from '../types/hardware';
import { ALL_MODELS } from '../data/models';
import { useWiki } from '../context/WikiContext';
import { getPresetById } from '../lib/hardwarePresets';
import {
  getExactProbeCommand,
  parseExactHardwareReceipt,
  type ExactProbeReceipt,
} from '../lib/detectHardware';
import { OS_LABELS } from './formatters';
import { HardwareIllustration, type HardwareIllustrationFamily } from './VisualGraphics';

interface ChoiceOption {
  label: string;
  presetId: string;
  sub?: string;
}

const MAC_SIMPLE_TIERS: ChoiceOption[] = [
  { label: 'Standard (8–16 GB)', presetId: 'apple-m2-16gb', sub: 'Everyday Air or base Pro' },
  { label: 'Upgraded (24–36 GB)', presetId: 'apple-m4-pro-24gb', sub: 'MacBook Pro / Mini upgrade' },
  { label: 'Pro Max / Studio (64–128 GB+)', presetId: 'apple-m3-max-64gb', sub: 'Large creative setups' },
];

const MAC_EXACT_OPTIONS: ChoiceOption[] = [
  { label: '8 GB', presetId: 'apple-m1-8gb' },
  { label: '16 GB', presetId: 'apple-m2-16gb' },
  { label: '24 GB', presetId: 'apple-m4-pro-24gb' },
  { label: '36 GB', presetId: 'apple-m3-pro-36gb' },
  { label: '48 GB', presetId: 'apple-m4-pro-48gb' },
  { label: '64 GB', presetId: 'apple-m3-max-64gb' },
  { label: '128 GB', presetId: 'apple-m4-max-128gb' },
  { label: '192 GB', presetId: 'apple-m2-ultra-192gb' },
  { label: '512 GB', presetId: 'apple-m3-ultra-512gb' },
];

const GAMING_SIMPLE_TIERS: ChoiceOption[] = [
  { label: 'Mid-range (RTX 3060 / 4060)', presetId: 'nvidia-rtx-3060-12gb', sub: 'Popular starter gaming PC' },
  { label: 'High-end (RTX 4070 / 4080)', presetId: 'nvidia-rtx-4060ti-16gb', sub: 'Strong modern desktop' },
  { label: 'Flagship (RTX 3090 / 4090 / 5090)', presetId: 'nvidia-rtx-4090-24gb', sub: 'Top single-card speed' },
];

const GAMING_EXACT_OPTIONS: ChoiceOption[] = [
  { label: 'RTX 3060 (12 GB)', presetId: 'nvidia-rtx-3060-12gb' },
  { label: 'RTX 4060 Ti / 4080 (16 GB)', presetId: 'nvidia-rtx-4060ti-16gb' },
  { label: 'RTX 3090 (24 GB)', presetId: 'nvidia-rtx-3090-24gb' },
  { label: 'RTX 4090 (24 GB)', presetId: 'nvidia-rtx-4090-24gb' },
  { label: 'RTX 5090 (32 GB)', presetId: 'nvidia-rtx-5090-32gb' },
  { label: 'AMD RX 7900 XTX (24 GB)', presetId: 'amd-rx-7900-xtx-24gb' },
];

const WORKSTATION_OPTIONS: ChoiceOption[] = [
  { label: 'Dual RTX 3090 (48 GB)', presetId: 'nvidia-2x-3090-48gb', sub: 'Multi-card home rig' },
  { label: 'Dual RTX 4090 (48 GB)', presetId: 'nvidia-2x-4090-48gb', sub: 'Heavy local lab' },
  { label: 'AMD Strix Halo (128 GB)', presetId: 'amd-strix-halo-128gb', sub: 'Compact giant memory' },
  { label: 'Desktop PC (64 GB)', presetId: 'cpu-workstation-64gb', sub: 'High-memory desktop' },
  { label: 'RTX 6000 Ada (48 GB)', presetId: 'nvidia-rtx-6000-ada-48gb', sub: 'Pro workstation card' },
  { label: 'H100 (80 GB)', presetId: 'nvidia-h100-80gb', sub: 'Server / cloud class' },
  { label: 'Mac Studio (192 GB)', presetId: 'apple-m2-ultra-192gb', sub: 'Ultra desktop' },
  { label: 'Mac Studio (512 GB)', presetId: 'apple-m3-ultra-512gb', sub: 'Flagship Ultra' },
];

const FAMILY_CARDS: {
  id: HardwareIllustrationFamily;
  title: string;
  subtitle: string;
  instantPresetId?: string;
  accentClass: string;
}[] = [
  {
    id: 'cpu',
    title: 'Basic Laptop',
    subtitle: 'Everyday school or work laptop',
    instantPresetId: 'cpu-laptop-16gb',
    accentClass:
      'hover:border-[var(--ochre)] hover:bg-[color-mix(in_srgb,var(--ochre)_7%,var(--bg-surface))]',
  },
  {
    id: 'apple',
    title: 'Modern Mac',
    subtitle: 'MacBook Air, Pro, Mini, or Studio',
    accentClass:
      'hover:border-[var(--ultra)] hover:bg-[color-mix(in_srgb,var(--ultra)_7%,var(--bg-surface))]',
  },
  {
    id: 'nvidia',
    title: 'Gaming PC',
    subtitle: 'Desktop or laptop with a graphics card',
    accentClass:
      'hover:border-[var(--forest)] hover:bg-[color-mix(in_srgb,var(--forest)_7%,var(--bg-surface))]',
  },
  {
    id: 'amd',
    title: 'Heavy Workstation',
    subtitle: 'Multi-GPU rig, AMD Strix, or 64–512 GB workstation',
    accentClass:
      'hover:border-[var(--plum)] hover:bg-[color-mix(in_srgb,var(--plum)_7%,var(--bg-surface))]',
  },
];

const FRIENDLY_BADGE_LABELS: Record<string, string> = {
  'apple-m1-8gb': 'Mac · 8 GB',
  'apple-m2-16gb': 'Modern Mac · 16 GB',
  'apple-m4-pro-24gb': 'MacBook Pro · 24 GB',
  'apple-m3-pro-36gb': 'MacBook Pro · 36 GB',
  'apple-m4-pro-48gb': 'MacBook Pro · 48 GB',
  'apple-m3-max-64gb': 'Mac Pro Max / Studio · 64 GB',
  'apple-m4-max-128gb': 'MacBook Pro · 128 GB',
  'apple-m2-ultra-192gb': 'Mac Studio · 192 GB',
  'apple-m3-ultra-512gb': 'Mac Studio · 512 GB',
  'nvidia-rtx-3060-12gb': 'Gaming PC · RTX 3060',
  'nvidia-rtx-4060ti-16gb': 'Gaming PC · RTX 4070/4080 tier',
  'nvidia-rtx-3090-24gb': 'Gaming PC · RTX 3090',
  'nvidia-rtx-4090-24gb': 'Gaming PC · RTX 4090',
  'nvidia-rtx-5090-32gb': 'Gaming PC · RTX 5090',
  'nvidia-2x-3090-48gb': 'Workstation · Dual RTX 3090',
  'nvidia-2x-4090-48gb': 'Workstation · Dual RTX 4090',
  'nvidia-rtx-6000-ada-48gb': 'Workstation · RTX 6000 Ada',
  'nvidia-h100-80gb': 'Workstation · H100',
  'amd-rx-7900-xtx-24gb': 'Gaming PC · RX 7900 XTX',
  'amd-strix-halo-128gb': 'Workstation · Strix Halo',
  'cpu-laptop-16gb': 'Basic Laptop',
  'cpu-workstation-64gb': 'Workstation · 64 GB',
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
  const [showExactPicker, setShowExactPicker] = useState(false);
  const [forceChooser, setForceChooser] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [probeOpen, setProbeOpen] = useState(false);
  const [probeInput, setProbeInput] = useState('');
  const [probeError, setProbeError] = useState('');
  const [probeTab, setProbeTab] = useState<HostOS | null>(null);
  const [probeCopied, setProbeCopied] = useState(false);
  const [receipt, setReceipt] = useState<ExactProbeReceipt | null>(null);

  const detectedOs: HostOS = detectionResult?.signals.os ?? hardware.os;
  const activeProbeOs: HostOS = probeTab ?? detectedOs;
  const probeInfo = getExactProbeCommand(activeProbeOs);
  const friendlyLabel = FRIENDLY_BADGE_LABELS[hardware.id] ?? hardware.shortName;

  // Preserve the visitor's real detected OS whenever choosing non-Apple presets
  const handleConfirmPreset = (presetId: string) => {
    const preset = getPresetById(presetId);
    if (!preset) return;
    const realOs = detectionResult?.signals.os;
    const nextProfile =
      realOs && preset.category !== 'apple-silicon' ? { ...preset, os: realOs } : preset;
    setSelectedFamily(null);
    setShowExactPicker(false);
    setForceChooser(false);
    setShowHelp(false);
    setProbeOpen(false);
    setProbeError('');
    setReceipt(null);
    confirmHardware(nextProfile);
  };

  const applyProbeText = (text: string) => {
    const parsed = parseExactHardwareReceipt(text, activeProbeOs);
    if (!parsed) {
      setProbeError(
        'Could not recognize that output. Run the command above and paste the full result (or type something like "M4 Pro 48GB" or "RTX 4080 16GB").'
      );
      return;
    }
    setProbeError('');
    setProbeOpen(false);
    setSelectedFamily(null);
    setShowExactPicker(false);
    setForceChooser(false);
    setShowHelp(false);
    setReceipt(parsed);
    confirmHardware(parsed.profile);
  };

  const handleApplyProbe = () => applyProbeText(probeInput);

  const handleChangeDevice = () => {
    setSelectedFamily(null);
    setShowExactPicker(false);
    setForceChooser(true);
    setShowHelp(false);
    setReceipt(null);
    resetHardwareConfirmation();
  };

  const handleCopyProbe = () => {
    void navigator.clipboard
      ?.writeText(probeInfo.command)
      .then(() => {
        setProbeCopied(true);
        window.setTimeout(() => setProbeCopied(false), 1800);
      })
      .catch(() => setProbeError('Copy was blocked by your browser. Select the command and copy it manually.'));
  };

  const handlePasteFromClipboard = () => {
    if (!navigator.clipboard?.readText) {
      setProbeError('Your browser does not allow clipboard reads. Click the box below and press Ctrl+V (or Cmd+V).');
      return;
    }
    navigator.clipboard
      .readText()
      .then((text) => {
        setProbeInput(text);
        applyProbeText(text);
      })
      .catch(() =>
        setProbeError('Clipboard access was blocked. Click the box below and press Ctrl+V (or Cmd+V).')
      );
  };

  // Instant magic: Ctrl+V / Cmd+V anywhere on the page while the exact panel is open
  useEffect(() => {
    if (!probeOpen) return;
    const onPaste = (e: ClipboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.tagName?.toLowerCase() === 'textarea' || el?.tagName?.toLowerCase() === 'input') return;
      const text = e.clipboardData?.getData('text') ?? '';
      if (!text.trim()) return;
      setProbeInput(text);
      applyProbeText(text);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [probeOpen, activeProbeOs]);

  const handleFamilyTap = (card: (typeof FAMILY_CARDS)[number]) => {
    if (card.instantPresetId) {
      handleConfirmPreset(card.instantPresetId);
      return;
    }
    setSelectedFamily((prev) => {
      const next = prev === card.id ? null : card.id;
      if (next !== prev) setShowExactPicker(false);
      return next;
    });
    setShowHelp(false);
  };

  const escapeHatchButton = (
    <button
      type="button"
      onClick={() => handleConfirmPreset('cpu-laptop-16gb')}
      className="inline-flex min-h-[40px] cursor-pointer items-center text-left text-xs font-medium text-[var(--text-secondary)] underline decoration-[var(--border-strong)] underline-offset-4 transition-colors hover:text-[var(--text-primary)] hover:decoration-[var(--signal)]"
    >
      Not sure? Use Basic Laptop — we&apos;ll show models that run anywhere
    </button>
  );

  const exactProbePanel = (
    <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]">
      <button
        type="button"
        onClick={() => {
          setProbeOpen((v) => !v);
          setProbeError('');
        }}
        aria-expanded={probeOpen}
        className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]/70 hover:text-[var(--text-primary)] sm:min-h-10"
      >
        <span className="inline-flex min-w-0 items-center gap-2">
          <Terminal size={12} className="shrink-0 text-[var(--signal)]" aria-hidden="true" />
          <span className="truncate">Option B: Exact hardware auto-sync (copy, run, paste)</span>
        </span>
        <ChevronDown
          size={13}
          className={`shrink-0 transition-transform duration-200 ${probeOpen ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {probeOpen ? (
        <div className="space-y-3 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="m-0 text-[11px] font-semibold text-[var(--text-primary)]">1. Copy and run</p>
              <div role="tablist" aria-label="Operating system" className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1">
                {(['macos', 'linux', 'windows'] as HostOS[]).map((os) => (
                  <button
                    key={os}
                    type="button"
                    role="tab"
                    aria-selected={activeProbeOs === os}
                    onClick={() => {
                      setProbeTab(os);
                      setProbeCopied(false);
                    }}
                    className={`min-h-[36px] cursor-pointer rounded-lg px-3 py-1 text-[11px] font-medium transition-colors ${
                      activeProbeOs === os
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {OS_LABELS[os]}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-[#2b2926] bg-[#14130f] px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              <span className="mr-2 select-none font-mono text-[11px] font-bold text-[#e86a42]" aria-hidden="true">$</span>
              <code className="thin-scrollbar min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[11px] text-[#ece8df]">
                {probeInfo.command}
              </code>
            </div>
            <button
              type="button"
              onClick={handleCopyProbe}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-3 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition-opacity hover:opacity-90 sm:min-h-10"
            >
              {probeCopied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
              {probeCopied ? 'Copied!' : 'Copy Probe Command'}
            </button>
            {probeCopied ? (
              <p className="m-0 text-xs font-semibold text-[var(--forest)]" role="status">
                Copied! Run in terminal, then press Ctrl+V below
              </p>
            ) : null}
            <p className="m-0 text-[11px] text-[var(--text-muted)]">
              Run in terminal ({probeInfo.label}). It copies your exact specs automatically. Then press Ctrl+V (or Cmd+V) below.
            </p>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="exact-probe-input"
              className="block text-[11px] font-semibold text-[var(--text-primary)]"
            >
              2. Paste your specs
            </label>
            <textarea
              id="exact-probe-input"
              rows={3}
              value={probeInput}
              onChange={(e) => {
                setProbeInput(e.target.value);
                if (probeError) setProbeError('');
              }}
              onPaste={(e) => {
                const text = e.clipboardData.getData('text');
                if (!text.trim()) return;
                e.preventDefault();
                setProbeInput(text);
                applyProbeText(text);
              }}
              placeholder="Press Ctrl+V (or Cmd+V) here, or type e.g. M4 Pro 48GB or RTX 4080 16GB"
              className="block w-full min-w-0 resize-none rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--signal)] focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handlePasteFromClipboard}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] sm:min-h-10"
              >
                <ClipboardPaste size={12} aria-hidden="true" />
                Paste from Clipboard
              </button>
              <button
                type="button"
                onClick={handleApplyProbe}
                disabled={!probeInput.trim()}
                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-lg px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] disabled:opacity-40 sm:min-h-10"
              >
                Apply typed text
              </button>
            </div>
            {probeError ? (
              <p className="m-0 text-[11px] text-rose-700 dark:text-rose-300" role="alert">
                {probeError}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );

  const receiptCard = receipt ? (
    <div
      className="ow-animate-in mx-auto w-full max-w-xl overflow-hidden rounded-2xl border-2 border-[var(--forest)] bg-[var(--bg-surface)] text-left shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--forest)]/40 bg-[color-mix(in_srgb,var(--forest)_14%,var(--bg-surface))] px-4 py-2">
        <span className="inline-flex min-w-0 items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--forest)] text-white" aria-hidden="true">
            <Check size={12} strokeWidth={3} />
          </span>
          <span className="truncate">Verified Exact Hardware Receipt</span>
        </span>
        <div className="flex shrink-0 items-center gap-3 text-xs">
          <button
            type="button"
            onClick={handleChangeDevice}
            className="font-medium text-[var(--signal)] transition-opacity hover:opacity-75 cursor-pointer whitespace-nowrap"
          >
            Change
          </button>
          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              setProbeInput('');
              setProbeOpen(true);
              setForceChooser(true);
              resetHardwareConfirmation();
            }}
            className="font-medium text-[var(--signal)] transition-opacity hover:opacity-75 cursor-pointer whitespace-nowrap"
          >
            Re-scan
          </button>
          <button
            type="button"
            onClick={() => setProbeOpen((v) => !v)}
            aria-expanded={probeOpen}
            aria-label="Exact check"
            className="inline-flex items-center gap-1 font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
          >
            <Terminal size={11} aria-hidden="true" />
            <span className="hidden sm:inline">Exact check</span>
          </button>
        </div>
      </div>
      <dl className="m-0 grid grid-cols-2 gap-px bg-[var(--border-hairline)] text-[11px]">
        {[
          ['OS', receipt.summary.osLabel],
          ['GPU / Chip', receipt.summary.gpuLabel],
          ['RAM / VRAM', receipt.summary.ramLabel],
          ['Engine Backend', receipt.summary.backendLabel],
          ...(receipt.summary.cpuLabel ? [['CPU Cores', receipt.summary.cpuLabel]] : []),
        ].map(([k, v]) => (
          <div key={k} className="min-w-0 bg-[var(--bg-surface)] px-4 py-2">
            <dt className="text-xs uppercase tracking-wide text-[var(--text-muted)]">{k}</dt>
            <dd className="m-0 truncate font-mono text-xs font-semibold tabular-nums text-[var(--forest)]" title={v}>
              {v}
            </dd>
          </div>
        ))}
      </dl>
      <p className="m-0 px-4 py-2 text-[11px] tabular-nums text-[var(--text-secondary)]">
        {ALL_MODELS.length} models &amp; 5 stacks calibrated to your machine.
      </p>
    </div>
  ) : null;

  // Compact real browser telemetry readout strip
  const telemetryStrip = detectionResult ? (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]/90 px-3 py-2 text-[11px] text-[var(--text-secondary)]">
      <span>
        OS:{' '}
        <strong className="font-mono font-semibold text-[var(--text-primary)]">
          {OS_LABELS[detectionResult.signals.os]}
        </strong>
      </span>
      <span className="truncate max-w-[220px]" title={detectionResult.signals.gpuRenderer || 'Hidden by browser'}>
        GPU:{' '}
        <strong className="font-mono font-semibold text-[var(--text-primary)]">
          {detectionResult.signals.gpuRenderer || 'Hidden'}
        </strong>
      </span>
      {detectionResult.signals.hardwareConcurrency ? (
        <span>
          CPU:{' '}
          <strong className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
            {detectionResult.signals.hardwareConcurrency} cores
          </strong>
        </span>
      ) : null}
      <span>
        WebGPU:{' '}
        <strong className="font-mono font-semibold text-[var(--text-primary)]">
          {detectionResult.signals.webgpuAvailable ? 'Ready' : 'Off'}
        </strong>
      </span>
      {detectionResult.certaintyMode !== 'confirmed' ? (
        <span className="w-full text-xs text-[var(--text-muted)]">
          Browser privacy hides exact total RAM/VRAM — tap your tier or run the 1-second check below.
        </span>
      ) : null}
    </div>
  ) : null;

  // Compact verified emerald status bar when hardware is confirmed
  if (hardwareConfirmed && receiptCard && !forceChooser) {
    // Exact receipt is the single source of confirmation: no redundant pill underneath.
    return (
      <div className="ow-animate-in w-full max-w-full space-y-2">
        {receiptCard}
        {probeOpen ? <div className="mx-auto max-w-xl">{exactProbePanel}</div> : null}
      </div>
    );
  }

  if (hardwareConfirmed) {
    return (
      <div className="ow-animate-in w-full max-w-full space-y-2">
        <div
          className="flex w-full max-w-full flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-2xl border border-[var(--forest)]/50 bg-[var(--bg-surface)] px-4 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:inline-flex sm:w-auto sm:flex-nowrap sm:rounded-full sm:py-2 sm:pl-3 sm:pr-4"
          role="status"
          aria-live="polite"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--forest)_14%,transparent)] text-[var(--forest)]"
              aria-hidden="true"
            >
              <Check size={12} strokeWidth={2.8} />
            </span>
            <span className="truncate text-xs text-[var(--text-secondary)]">
              <strong className="font-semibold tabular-nums text-[var(--text-primary)]">{friendlyLabel}</strong>
              <span className="ml-2 rounded bg-[var(--bg-subtle)] px-2 py-1 font-mono text-xs text-[var(--text-muted)]">
                {OS_LABELS[hardware.os]}
              </span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-3 text-xs">
            <span className="hidden h-4 w-px bg-[var(--border-hairline)] sm:block" aria-hidden="true" />
            <button
              type="button"
              onClick={handleChangeDevice}
              className="font-medium text-[var(--signal)] transition-opacity hover:opacity-75 cursor-pointer whitespace-nowrap"
            >
              Change
            </button>
            <button
              type="button"
              onClick={() => setProbeOpen((v) => !v)}
              className="inline-flex items-center gap-1 font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
            >
              <Terminal size={11} aria-hidden="true" />
              <span>Exact check</span>
            </button>
          </div>
        </div>

        {probeOpen ? <div className="max-w-xl">{exactProbePanel}</div> : null}
      </div>
    );
  }

  const mode = forceChooser ? 'needs-device' : detectionResult?.certaintyMode;
  const isDetectedMac = mode === 'needs-ram';
  const isDetectedGaming = mode === 'needs-vram';
  const isMobileVisitor = mode === 'mobile-visitor' || detectionResult?.isMobileDevice === true;

  const activeOptions: ChoiceOption[] | null =
    selectedFamily === 'apple'
      ? showExactPicker
        ? MAC_EXACT_OPTIONS
        : MAC_SIMPLE_TIERS
      : selectedFamily === 'nvidia'
      ? showExactPicker
        ? GAMING_EXACT_OPTIONS
        : GAMING_SIMPLE_TIERS
      : selectedFamily === 'amd'
      ? WORKSTATION_OPTIONS
      : null;

  const step2Hint =
    selectedFamily === 'apple'
      ? 'Click the Apple menu (top-left) › About This Mac › Memory.'
      : selectedFamily === 'nvidia'
      ? detectedOs === 'windows'
        ? 'Open Task Manager › Performance to read your graphics card name.'
        : 'Run nvidia-smi in your terminal to see your exact GPU and VRAM.'
      : selectedFamily === 'amd'
      ? 'Pick the closest setup below, or fine-tune everything on the Hardware page.'
      : '';

  return (
    <section
      aria-label="Choose your computer"
      className="studio-surface ow-animate-in relative w-full max-w-full overflow-hidden rounded-2xl p-4 sm:p-6"
    >
      <div
        className="ow-dot-grid ow-dot-grid-fade pointer-events-none absolute inset-0"
        aria-hidden="true"
      />

      <div className="relative z-10 min-w-0 space-y-4">
        {/* Top micro status row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
            {isDetecting ? (
              <>
                <Loader2 size={11} className="animate-spin text-[var(--signal)]" aria-hidden="true" />
                <span>Detecting…</span>
              </>
            ) : isDetectedMac ? (
              <>
                <span className="h-2 w-2 rounded-full bg-[var(--forest)]" aria-hidden="true" />
                <span>macOS Apple Silicon detected</span>
              </>
            ) : isDetectedGaming ? (
              <>
                <span className="h-2 w-2 rounded-full bg-[var(--signal)]" aria-hidden="true" />
                <span>Graphics card detected ({OS_LABELS[detectedOs]})</span>
              </>
            ) : isMobileVisitor && !forceChooser ? (
              <>
                <Smartphone size={11} className="text-[var(--signal)]" aria-hidden="true" />
                <span>Browsing on phone</span>
              </>
            ) : (
              <>
                <span className="h-2 w-2 rounded-full bg-[var(--text-muted)]" aria-hidden="true" />
                <span>Takes 1 tap · {OS_LABELS[detectedOs]}</span>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={isDetecting}
            onClick={() => {
              setSelectedFamily(null);
              setShowExactPicker(false);
              setForceChooser(false);
              void runAutoDetect();
            }}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] disabled:opacity-50"
          >
            <Radar size={11} className={isDetecting ? 'animate-spin' : ''} aria-hidden="true" />
            <span>Re-detect</span>
          </button>
        </div>

        {/* Honest Live Browser Telemetry Readout */}
        {telemetryStrip}

        {/* SUB-VIEW 1: Modern Mac auto-detected */}
        {isDetectedMac && (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <h2 className="m-0 font-display text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-lg">
                  Pick your Mac memory
                </h2>
              </div>
              <HardwareIllustration
                family="apple"
                className="hidden h-12 w-20 shrink-0 text-[var(--text-primary)] sm:block"
              />
            </div>

            <div
              className={
                showExactPicker ? 'flex flex-wrap gap-2' : 'grid grid-cols-1 gap-4 sm:grid-cols-3'
              }
              role="group"
              aria-label="Select your Mac size"
            >
              {(showExactPicker ? MAC_EXACT_OPTIONS : MAC_SIMPLE_TIERS).map((opt) => {
                const isSuggested = hardware.id === opt.presetId;
                return (
                  <button
                    key={opt.presetId}
                    type="button"
                    onClick={() => handleConfirmPreset(opt.presetId)}
                    className={`ow-card-hover flex min-h-[44px] flex-col items-start justify-center rounded-xl border px-4 py-2 text-left cursor-pointer ${
                      isSuggested
                        ? 'border-2 border-[var(--signal)] bg-[color-mix(in_srgb,var(--signal)_8%,var(--bg-surface))] text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--ultra)] hover:bg-[color-mix(in_srgb,var(--ultra)_7%,var(--bg-surface))]'
                    }`}
                  >
                    <span className="text-sm font-semibold leading-tight tabular-nums">
                      {opt.label}
                    </span>
                    {opt.sub ? (
                      <span className="mt-1 text-[11px] leading-tight text-[var(--text-muted)]">
                        {opt.sub}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowExactPicker((prev) => !prev)}
                  className="text-xs font-medium text-[var(--signal)] transition-opacity hover:opacity-75 cursor-pointer"
                >
                  {showExactPicker ? '← Simple choices' : 'Pick exact GB →'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowHelp((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
                  aria-expanded={showHelp}
                >
                  <HelpCircle size={13} aria-hidden="true" />
                  <span>How to check</span>
                  <ChevronDown
                    size={13}
                    className={`transition-transform duration-200 ${showHelp ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setForceChooser(true);
                  setSelectedFamily(null);
                  setShowExactPicker(false);
                  setShowHelp(false);
                }}
                className="text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
              >
                Not a Mac?
              </button>
            </div>

            {showHelp && (
              <div className="ow-animate-in rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                Click the <strong className="font-semibold text-[var(--text-primary)]">Apple icon</strong>{' '}
                (top-left corner) ›{' '}
                <strong className="font-semibold text-[var(--text-primary)]">About This Mac</strong> › look at{' '}
                <strong className="font-semibold text-[var(--text-primary)]">Memory</strong>.
              </div>
            )}

            {exactProbePanel}

            <div className="border-t border-[var(--border-hairline)] pt-3">
              {escapeHatchButton}
            </div>
          </div>
        )}

        {/* SUB-VIEW 2: Graphics card detected */}
        {isDetectedGaming && (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <h2 className="m-0 font-display text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-lg">
                  We spotted a graphics card — confirm your tier
                </h2>
                <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)]">
                  We&apos;ll keep commands matched to {OS_LABELS[detectedOs]} while fitting models to your VRAM.
                </p>
              </div>
              <HardwareIllustration
                family={detectionResult?.detectedFamily === 'amd' ? 'amd' : 'nvidia'}
                className="hidden h-12 w-20 shrink-0 text-[var(--text-primary)] sm:block"
              />
            </div>

            <div
              className={
                showExactPicker ? 'flex flex-wrap gap-2' : 'grid grid-cols-1 gap-4 sm:grid-cols-3'
              }
              role="group"
              aria-label="Select your graphics card tier"
            >
              {(showExactPicker ? GAMING_EXACT_OPTIONS : GAMING_SIMPLE_TIERS).map((opt) => (
                <button
                  key={opt.presetId}
                  type="button"
                  onClick={() => handleConfirmPreset(opt.presetId)}
                  className="ow-card-hover flex min-h-[44px] flex-col items-start justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-left hover:border-[var(--forest)] hover:bg-[color-mix(in_srgb,var(--forest)_7%,var(--bg-surface))] cursor-pointer"
                >
                  <span className="text-sm font-semibold leading-tight tabular-nums text-[var(--text-primary)]">
                    {opt.label}
                  </span>
                  {opt.sub ? (
                    <span className="mt-1 text-[11px] leading-tight text-[var(--text-muted)]">
                      {opt.sub}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowExactPicker((prev) => !prev)}
                  className="text-xs font-medium text-[var(--signal)] transition-opacity hover:opacity-75 cursor-pointer"
                >
                  {showExactPicker ? '← Simple choices' : 'Pick exact card →'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowHelp((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
                  aria-expanded={showHelp}
                >
                  <HelpCircle size={13} aria-hidden="true" />
                  <span>How to check</span>
                  <ChevronDown
                    size={13}
                    className={`transition-transform duration-200 ${showHelp ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setForceChooser(true);
                  setSelectedFamily(null);
                  setShowExactPicker(false);
                  setShowHelp(false);
                }}
                className="text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
              >
                Pick different computer
              </button>
            </div>

            {showHelp && (
              <div className="ow-animate-in rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {detectionResult?.quickHelpHint ||
                  'Check your graphics card memory in System Settings or run nvidia-smi.'}
              </div>
            )}

            {exactProbePanel}

            <div className="border-t border-[var(--border-hairline)] pt-3">
              {escapeHatchButton}
            </div>
          </div>
        )}

        {/* SUB-VIEW 3: Main friendly chooser with tasteful color accents */}
        {!isDetectedMac && !isDetectedGaming && (
          <div className="space-y-4">
            <div className="min-w-0">
              <h2 className="m-0 font-display text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-lg">
                {isMobileVisitor && !forceChooser
                  ? 'Which computer will you run on?'
                  : 'Your computer'}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {FAMILY_CARDS.map((card) => {
                const isSelected = selectedFamily === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleFamilyTap(card)}
                    className={`ow-card-hover group relative flex min-h-[44px] min-w-0 cursor-pointer flex-col items-center justify-between gap-2 rounded-xl border px-3 py-3 text-center transition-colors ${
                      isSelected
                        ? 'border-2 border-[var(--signal)] bg-[color-mix(in_srgb,var(--signal)_9%,var(--bg-surface))]'
                        : `border-[var(--border-hairline)] bg-[var(--bg-surface)] ${card.accentClass}`
                    }`}
                  >
                    {isSelected ? (
                      <span className="absolute right-2 top-2 rounded-full bg-[var(--signal)] px-2 py-px font-mono text-xs font-bold uppercase tracking-wider text-white">
                        Active
                      </span>
                    ) : null}
                    <HardwareIllustration
                      family={card.id}
                      className="h-11 w-16 text-[var(--text-primary)] transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs font-semibold leading-snug text-[var(--text-primary)] sm:text-sm">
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

            {activeOptions && selectedFamily && (
              <div className="ow-animate-in space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {selectedFamily === 'apple'
                      ? showExactPicker
                        ? 'Pick your exact Mac size'
                        : 'Which Mac size sounds closest?'
                      : selectedFamily === 'nvidia'
                      ? showExactPicker
                        ? 'Pick your exact graphics card'
                        : 'Which Gaming PC tier sounds closest?'
                      : 'Pick your workstation setup'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFamily(null);
                      setShowExactPicker(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <ArrowLeft size={11} aria-hidden="true" />
                    <span>Back</span>
                  </button>
                </div>

                <div
                  className={
                    selectedFamily !== 'amd' && !showExactPicker
                      ? 'grid grid-cols-1 gap-4 sm:grid-cols-3'
                      : 'flex flex-wrap gap-2'
                  }
                >
                  {activeOptions.map((opt) => (
                    <button
                      key={opt.presetId}
                      type="button"
                      onClick={() => handleConfirmPreset(opt.presetId)}
                      className="ow-card-hover flex min-h-[44px] flex-col items-start justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-left hover:border-[var(--border-strong)] cursor-pointer"
                    >
                      <span className="text-xs font-semibold text-[var(--text-primary)] tabular-nums sm:text-sm">
                        {opt.label}
                      </span>
                      {opt.sub ? (
                        <span className="mt-1 text-xs leading-tight text-[var(--text-muted)]">
                          {opt.sub}
                        </span>
                      ) : null}
                    </button>
                  ))}

                  {selectedFamily === 'amd' && (
                    <a
                      href="#/hardware"
                      className="ow-card-hover inline-flex min-h-[44px] items-center rounded-xl border border-dashed border-[var(--border-strong)] bg-transparent px-4 py-2 text-xs font-semibold text-[var(--text-primary)] no-underline hover:bg-[var(--bg-surface)]"
                    >
                      Custom Setup →
                    </a>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {selectedFamily === 'apple' ? (
                    <button
                      type="button"
                      onClick={() => setShowExactPicker((prev) => !prev)}
                      className="text-xs font-medium text-[var(--signal)] transition-opacity hover:opacity-75 cursor-pointer"
                    >
                      {showExactPicker ? '← Simple choices' : 'Pick exact GB →'}
                    </button>
                  ) : selectedFamily === 'nvidia' ? (
                    <button
                      type="button"
                      onClick={() => setShowExactPicker((prev) => !prev)}
                      className="text-xs font-medium text-[var(--signal)] transition-opacity hover:opacity-75 cursor-pointer"
                    >
                      {showExactPicker ? '← Simple choices' : 'Pick exact card →'}
                    </button>
                  ) : (
                    <span />
                  )}

                  {step2Hint ? (
                    <p className="m-0 text-[11px] text-[var(--text-muted)]">{step2Hint}</p>
                  ) : null}
                </div>
              </div>
            )}

            {exactProbePanel}

            <div className="border-t border-[var(--border-hairline)] pt-3">
              {escapeHatchButton}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
