import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Cpu,
  Gauge,
  Info,
  Layers,
  Radar,
  SlidersHorizontal,
  Volume2,
  Zap,
} from 'lucide-react';
import { MODALITIES } from '../types/model';
import type { HardwareBackend, HardwareProfile, HostOS } from '../types/hardware';
import type { InterfaceChoiceId } from '../types/cart';
import { ALL_MODELS, getModelBySlug } from '../data/models';
import { CURATED_STACKS } from '../data/stacks';
import { HARDWARE_BENCHMARK_NOTES } from '../data/hardwareBenchmarks';
import { HARDWARE_PRESETS, getPresetById } from '../lib/hardwarePresets';
import { getUsableSystemRamGb, getUsableVramGb } from '../lib/pairing';
import { useWiki } from '../context/WikiContext';
import { CodeBlock } from '../components/CodeBlock';
import { FitBadge } from '../components/FitBadge';
import {
  BACKEND_LABELS,
  CONTEXT_OPTIONS,
  HARDWARE_CATEGORY_GROUPS,
  KV_OPTIONS,
  OS_LABELS,
  RUNTIME_LABELS,
  formatGb,
  formatParams,
} from '../components/formatters';

const GPU_COUNT_OPTIONS = [1, 2, 4, 8];
const BACKEND_OPTIONS: HardwareBackend[] = ['metal', 'cuda', 'rocm', 'vulkan', 'cpu'];
const OS_OPTIONS: HostOS[] = ['macos', 'linux', 'windows'];

function HardwareHeroArtwork() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 84% 14%, rgba(200,75,40,.16), transparent 43%), radial-gradient(ellipse at 2% 94%, rgba(27,94,75,.2), transparent 47%)',
        }}
      />
      <svg
        className="absolute inset-0 h-full w-full text-[#d8cbb4] opacity-[0.13]"
        viewBox="0 0 1200 430"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <pattern id="hardware-hero-grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M48 0H0V48" stroke="currentColor" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="1200" height="430" fill="url(#hardware-hero-grid)" opacity="0.28" />
        <g stroke="currentColor" strokeWidth="1.1">
          {Array.from({ length: 10 }, (_, index) => (
            <path
              key={index}
              transform={`translate(${index * 7} ${index * 10})`}
              d="M-90 310C64 174 172 382 324 252S488 58 650 148 786 356 946 214 1100 48 1280 126"
            />
          ))}
        </g>
        <g transform="translate(1040 104)" stroke="currentColor">
          <circle r="68" strokeDasharray="2 7" />
          <circle r="46" />
          <path d="M0-86V86M-86 0H86M-54-54L54 54M-54 54L54-54" strokeWidth="0.8" />
          <path d="M0-46L10-10 0 0-10-10Z" fill="var(--signal)" stroke="none" />
          <path d="M0 46L10 10 0 0-10 10Z" fill="currentColor" stroke="none" opacity="0.55" />
          <circle r="5" fill="#161512" />
        </g>
        <path d="M54 370H270M54 362V378M162 362V378M270 362V378" stroke="currentColor" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#161512] to-transparent" />
    </div>
  );
}

export function HardwarePage() {
  const {
    hardware,
    setHardware,
    prefs,
    updatePrefs,
    detectionResult,
    isDetecting,
    runAutoDetect,
    pairingMap,
    loadStackIntoCart,
    setCartDrawerOpen,
    setHardwareModalOpen,
  } = useWiki();

  const [advancedOpen, setAdvancedOpen] = useState(false);

  const usableVram = getUsableVramGb(hardware, prefs);
  const usableRam = getUsableSystemRamGb(hardware);
  const addressableHeadroom = usableVram + usableRam;
  const benchmarkNote = useMemo(
    () => HARDWARE_BENCHMARK_NOTES.find((note) => note.presetId === hardware.id),
    [hardware.id]
  );

  const updateCustomHardware = (patch: Partial<HardwareProfile>) => {
    const merged: HardwareProfile = {
      ...hardware,
      ...patch,
      id: 'custom',
      category: 'custom',
    };

    if (merged.backend === 'cpu') {
      merged.unifiedMemory = false;
      merged.gpuCount = 0;
      merged.vramPerGpuGb = 0;
    } else if (merged.unifiedMemory) {
      merged.gpuCount = 1;
      merged.vramPerGpuGb = 0;
    } else {
      if (merged.gpuCount < 1) merged.gpuCount = 1;
      if (merged.vramPerGpuGb < 4) merged.vramPerGpuGb = 16;
    }

    if (merged.backend === 'cpu') {
      merged.name = `Custom CPU (${OS_LABELS[merged.os]}) · ${merged.systemRamGb} GB RAM`;
      merged.shortName = `Custom CPU · ${merged.systemRamGb} GB`;
    } else if (merged.unifiedMemory) {
      merged.name = `Custom ${BACKEND_LABELS[merged.backend]} Unified · ${merged.systemRamGb} GB`;
      merged.shortName = `Custom · ${merged.systemRamGb} GB`;
    } else {
      const totalVram = merged.gpuCount * merged.vramPerGpuGb;
      const prefix = merged.gpuCount > 1 ? `${merged.gpuCount}× ` : '';
      merged.name = `Custom ${prefix}${BACKEND_LABELS[merged.backend]} · ${totalVram} GB VRAM`;
      merged.shortName = `Custom · ${totalVram} GB`;
    }

    setHardware(merged);
  };

  const summary = useMemo(() => {
    const counts = {
      'runs-great': 0,
      'tight-fit': 0,
      'partial-offload': 0,
      'wont-fit': 0,
    };

    for (const model of ALL_MODELS) {
      const status = pairingMap[model.slug]?.bestStatus;
      if (status) counts[status] += 1;
    }

    const byModality = MODALITIES.map((mod) => {
      const picks = ALL_MODELS.filter((m) => m.modality === mod.id)
        .map((m) => ({ model: m, pairing: pairingMap[m.slug] }))
        .filter(
          (item) =>
            item.pairing &&
            (item.pairing.bestStatus === 'runs-great' || item.pairing.bestStatus === 'tight-fit')
        )
        .sort((a, b) => b.pairing.fitScore - a.pairing.fitScore)
        .slice(0, 3);
      return { modality: mod, picks };
    }).filter((group) => group.picks.length > 0);

    return { counts, byModality };
  }, [pairingMap]);

  return (
    <div className="editorial-hero-wash min-w-0">
      <div className="mx-auto min-w-0 max-w-7xl space-y-8 px-3 py-6 sm:px-6 sm:py-10">
        <header className="dark relative isolate min-w-0 overflow-hidden rounded-[24px] border border-[#35322c] bg-[#161512] shadow-[0_28px_70px_-36px_rgba(22,21,18,0.8)] sm:rounded-[30px]">
          <HardwareHeroArtwork />
          <div className="relative z-10 px-5 pb-6 pt-7 sm:px-9 sm:pb-8 sm:pt-10 lg:px-12 lg:pt-12">
            <div className="flex min-w-0 flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0 max-w-3xl">
                <div className="mb-5 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--ochre)] sm:text-[11px]">
                    <Cpu size={14} aria-hidden="true" />
                    Hardware Workbench · Live Memory Map
                  </span>
                  <span className="hidden h-px w-12 bg-[var(--border-strong)] sm:block" aria-hidden="true" />
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">Local capability survey</span>
                </div>
                <h1 className="editorial-headline m-0 text-4xl font-semibold text-[var(--text-primary)] sm:text-5xl lg:text-[64px]">
                  Your hardware, mapped to real capability.
                </h1>
                <p className="m-0 mt-4 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                  Set the machine once. Every fit badge, memory estimate, model pick, and launch stack follows.
                </p>
              </div>

              <div className="w-full shrink-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 p-4 backdrop-blur-sm lg:w-[320px]">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="m-0 font-mono text-[9px] uppercase tracking-[0.18em] text-[var(--text-muted)]">Active hardware profile</p>
                    <p className="m-0 mt-2 text-sm font-semibold leading-snug text-[var(--text-primary)]">{hardware.shortName}</p>
                    <p className="m-0 mt-1 font-mono text-[10px] text-[var(--forest)]">
                      {BACKEND_LABELS[hardware.backend]} · {hardware.systemRamGb} GB system RAM
                    </p>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--forest)]/30 bg-[var(--forest)]/10 text-[var(--forest)]">
                    <Gauge size={16} aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setHardwareModalOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-2.5 py-2 text-[11px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--ochre)] hover:text-[var(--ochre)]"
                  >
                    <Cpu size={12} aria-hidden="true" />
                    Switch profile
                  </button>
                  <button
                    type="button"
                    disabled={isDetecting}
                    onClick={() => void runAutoDetect()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--signal)] px-2.5 py-2 text-[11px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    <Radar size={12} className={isDetecting ? 'animate-spin' : ''} aria-hidden="true" />
                    {isDetecting ? 'Detecting…' : 'Auto-detect'}
                  </button>
                </div>
              </div>
            </div>
          </div>
          <dl className="relative z-10 m-0 grid grid-cols-3 border-t border-[var(--border-hairline)] bg-[#161512]/70">
            {[
              [formatGb(addressableHeadroom), 'Total headroom'],
              [formatGb(usableVram), hardware.backend === 'cpu' ? 'CPU pool' : 'Usable GPU'],
              [`${hardware.memoryBandwidthGBs} GB/s`, 'Bandwidth'],
            ].map(([value, label], index) => (
              <div key={label} className={`min-w-0 px-3 py-4 text-center sm:px-6 sm:text-left ${index > 0 ? 'border-l border-[var(--border-hairline)]' : ''}`}>
                <dd className="m-0 truncate font-mono text-base font-semibold tabular-nums text-[var(--text-primary)] sm:text-xl">{value}</dd>
                <dt className="mt-0.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-[var(--text-muted)] sm:text-[10px]">{label}</dt>
              </div>
            ))}
          </dl>
        </header>

        {/* Detection Result Banner (only shown when matching active profile or before manual override) */}
        {detectionResult && detectionResult.profile.id === hardware.id ? (
          <section className="editorial-card rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-start gap-2.5 text-xs">
              <Info size={15} className="mt-0.5 shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
              <div className="space-y-1">
                <p className="m-0 flex flex-wrap items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <span>Detected: {detectionResult.profile.name}</span>
                  <span className="inline-block whitespace-nowrap rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[10px] uppercase text-[var(--text-muted)]">
                    {detectionResult.confidence} confidence
                  </span>
                </p>
                <p className="m-0 leading-relaxed text-[var(--text-secondary)]">
                  {detectionResult.explanation}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2.5">
                <dt className="text-[10.5px] text-[var(--text-muted)]">WebGPU</dt>
                <dd className="m-0 mt-0.5 font-mono font-medium text-[var(--text-primary)]">
                  {detectionResult.signals.webgpuAvailable ? 'Available' : 'Unavailable'}
                </dd>
              </div>
              <div className="col-span-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2.5">
                <dt className="text-[10.5px] text-[var(--text-muted)]">GPU Renderer</dt>
                <dd
                  className="m-0 mt-0.5 truncate font-mono text-[11px] text-[var(--text-primary)]"
                  title={detectionResult.signals.gpuRenderer || 'Hidden'}
                >
                  {detectionResult.signals.gpuRenderer || 'Hidden by browser'}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2.5">
                <dt className="text-[10.5px] text-[var(--text-muted)]">Cores</dt>
                <dd className="m-0 mt-0.5 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                  {detectionResult.signals.hardwareConcurrency ?? 'Unknown'}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2.5">
                <dt className="text-[10.5px] text-[var(--text-muted)]">OS</dt>
                <dd className="m-0 mt-0.5 font-mono font-medium text-[var(--text-primary)]">
                  {OS_LABELS[detectionResult.signals.os]}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2.5">
                <dt className="text-[10.5px] text-[var(--text-muted)]">Memory Hint</dt>
                <dd className="m-0 mt-0.5 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                  {detectionResult.signals.maxBufferSizeGb
                    ? `${detectionResult.signals.maxBufferSizeGb} GB`
                    : detectionResult.signals.deviceMemoryGb
                    ? `~${detectionResult.signals.deviceMemoryGb} GB`
                    : 'Not exposed'}
                </dd>
              </div>
            </dl>

            {detectionResult.suggestedPresetIds.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[var(--text-muted)]">Closest presets:</span>
                {detectionResult.suggestedPresetIds.map((pid) => {
                  const preset = getPresetById(pid);
                  if (!preset) return null;
                  const active = hardware.id === preset.id;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => setHardware(preset)}
                      className={`rounded-full border px-2.5 py-1 font-mono text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--link-wiki)] bg-[var(--link-wiki)] text-white'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {preset.shortName}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </section>
        ) : null}

        {/* Clean 2-Column Workbench Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left: Live Machine Summary */}
          <section className="editorial-card rounded-2xl p-5 sm:p-6 space-y-5 lg:col-span-5">
            <div className="space-y-1 border-b border-[var(--border-hairline)] pb-3.5">
              <div className="flex items-center gap-2">
                <Cpu size={16} className="text-[var(--link-wiki)]" aria-hidden="true" />
                <h2 className="m-0 font-serif text-xl font-semibold text-[var(--text-primary)]">
                  What Runs on This Device
                </h2>
              </div>
              <p className="m-0 text-xs font-medium text-[var(--text-primary)]">
                {hardware.name}
              </p>
              <p className="m-0 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                {formatGb(usableVram)} usable GPU
                {usableRam > 0 ? ` · ${formatGb(usableRam)} RAM offload` : ''} ·{' '}
                {hardware.memoryBandwidthGBs} GB/s
              </p>
            </div>

            {/* 4 Clean Summary Tiles */}
            <dl className="m-0 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[var(--forest)]/20 bg-[var(--forest)]/[0.07] p-3.5">
                <dt className="text-[11px] font-medium text-[var(--forest)]">
                  Runs Great
                </dt>
                <dd className="m-0 mt-1 font-mono text-2xl font-semibold tabular-nums text-[var(--forest)]">
                  {summary.counts['runs-great']}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--ochre)]/20 bg-[var(--ochre)]/[0.07] p-3.5">
                <dt className="text-[11px] font-medium text-[var(--ochre)]">
                  Tight Fit
                </dt>
                <dd className="m-0 mt-1 font-mono text-2xl font-semibold tabular-nums text-[var(--ochre)]">
                  {summary.counts['tight-fit']}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--signal)]/20 bg-[var(--signal)]/[0.07] p-3.5">
                <dt className="text-[11px] font-medium text-[var(--signal)]">
                  Partial Offload
                </dt>
                <dd className="m-0 mt-1 font-mono text-2xl font-semibold tabular-nums text-[var(--signal)]">
                  {summary.counts['partial-offload']}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--plum)]/20 bg-[var(--plum)]/[0.07] p-3.5">
                <dt className="text-[11px] font-medium text-[var(--plum)]">
                  Won&apos;t Fit
                </dt>
                <dd className="m-0 mt-1 font-mono text-2xl font-semibold tabular-nums text-[var(--plum)]">
                  {summary.counts['wont-fit']}
                </dd>
              </div>
            </dl>

            {/* Real-World Efficiency Note */}
            {benchmarkNote ? (
              <div className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-3.5">
                <div className="flex items-center gap-1.5">
                  <Gauge size={13} className="shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
                  <h3 className="m-0 text-xs font-semibold text-[var(--text-primary)]">
                    Real-World Notes
                  </h3>
                </div>

                <dl className="m-0 grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5">
                    <dt className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                      <Zap size={9} aria-hidden="true" />
                      Load
                    </dt>
                    <dd className="m-0 mt-0.5 font-mono text-[11.5px] font-semibold tabular-nums text-[var(--text-primary)]">
                      {benchmarkNote.typicalLoadWatts} W
                    </dd>
                  </div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5">
                    <dt className="text-[10px] text-[var(--text-muted)]">Idle</dt>
                    <dd className="m-0 mt-0.5 font-mono text-[11.5px] font-semibold tabular-nums text-[var(--text-primary)]">
                      {benchmarkNote.idleWatts} W
                    </dd>
                  </div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5">
                    <dt className="text-[10px] text-[var(--text-muted)]">Speed</dt>
                    <dd className="m-0 mt-0.5 font-mono text-[11.5px] font-semibold tabular-nums text-[var(--text-primary)]">
                      {benchmarkNote.memoryBandwidthGBs} GB/s
                    </dd>
                  </div>
                </dl>

                <p className="m-0 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                  <Volume2 size={12} className="mt-0.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                  <span>{benchmarkNote.acousticsAndThermals}</span>
                </p>
                <p className="m-0 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Sweet spot:</strong>{' '}
                  {benchmarkNote.sweetSpotModels}
                </p>
                <p className="m-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-[11.5px] leading-relaxed text-[var(--text-primary)]">
                  {benchmarkNote.verdict}
                </p>
              </div>
            ) : null}

            <a
              href="#/library"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--text-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--bg-surface)] no-underline transition-opacity hover:opacity-90"
            >
              <span>Browse Model Library for {hardware.shortName}</span>
              <ArrowRight size={13} aria-hidden="true" />
            </a>
          </section>

          {/* Right: Clean Custom Rig Sliders */}
          <section className="editorial-card rounded-2xl p-5 sm:p-6 space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3.5">
              <div className="flex items-center gap-2">
                <SlidersHorizontal size={16} className="text-[var(--link-wiki)]" aria-hidden="true" />
                <h2 className="m-0 font-serif text-xl font-semibold text-[var(--text-primary)]">
                  Custom Rig
                </h2>
              </div>
              <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-0.5 font-mono text-[10.5px] text-[var(--text-muted)]">
                {hardware.id === 'custom' ? 'Custom Profile' : 'Preset Active'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text-primary)]">
                  Operating System
                </label>
                <div className="flex gap-1.5">
                  {OS_OPTIONS.map((os) => (
                    <button
                      key={os}
                      type="button"
                      onClick={() => updateCustomHardware({ os })}
                      className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        hardware.os === os
                          ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {OS_LABELS[os]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="custom-backend" className="block text-xs font-semibold text-[var(--text-primary)]">
                  Compute Backend
                </label>
                <select
                  id="custom-backend"
                  value={hardware.backend}
                  onChange={(e) => {
                    const backend = e.target.value as HardwareBackend;
                    updateCustomHardware({
                      backend,
                      unifiedMemory:
                        backend === 'metal'
                          ? true
                          : backend === 'cpu'
                          ? false
                          : hardware.unifiedMemory,
                    });
                  }}
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--link-wiki)] focus:outline-none"
                >
                  {BACKEND_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {BACKEND_LABELS[b]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {hardware.backend !== 'cpu' ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-3.5 py-2.5">
                <div>
                  <p className="m-0 text-xs font-semibold text-[var(--text-primary)]">
                    Unified Memory
                  </p>
                  <p className="m-0 text-[11px] text-[var(--text-secondary)]">
                    Apple Silicon or AMD Strix Halo sharing system RAM with the GPU.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hardware.unifiedMemory}
                    onChange={(e) => updateCustomHardware({ unifiedMemory: e.target.checked })}
                  />
                  <span>{hardware.unifiedMemory ? 'On' : 'Off'}</span>
                </label>
              </div>
            ) : null}

            {hardware.backend !== 'cpu' && !hardware.unifiedMemory ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-[var(--text-primary)]">
                    GPU Count
                  </span>
                  <div className="flex gap-1.5">
                    {GPU_COUNT_OPTIONS.map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => updateCustomHardware({ gpuCount: cnt })}
                        className={`flex-1 rounded-lg border px-2.5 py-1.5 font-mono text-xs font-medium transition-colors cursor-pointer ${
                          hardware.gpuCount === cnt
                            ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {cnt}×
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="vram-slider" className="font-semibold text-[var(--text-primary)]">
                      VRAM per GPU
                    </label>
                    <span className="font-mono font-semibold tabular-nums text-[var(--link-wiki)]">
                      {hardware.vramPerGpuGb} GB ({hardware.gpuCount * hardware.vramPerGpuGb} GB)
                    </span>
                  </div>
                  <input
                    id="vram-slider"
                    type="range"
                    min={4}
                    max={96}
                    step={4}
                    value={hardware.vramPerGpuGb}
                    onChange={(e) => updateCustomHardware({ vramPerGpuGb: Number(e.target.value) })}
                    className="wiki-range w-full"
                  />
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="ram-slider" className="font-semibold text-[var(--text-primary)]">
                    {hardware.unifiedMemory ? 'Unified RAM' : 'System RAM'}
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-[var(--link-wiki)]">
                    {hardware.systemRamGb} GB
                  </span>
                </div>
                <input
                  id="ram-slider"
                  type="range"
                  min={8}
                  max={512}
                  step={8}
                  value={hardware.systemRamGb}
                  onChange={(e) => updateCustomHardware({ systemRamGb: Number(e.target.value) })}
                  className="wiki-range w-full"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="bw-slider" className="font-semibold text-[var(--text-primary)]">
                    Memory Bandwidth
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-[var(--link-wiki)]">
                    {hardware.memoryBandwidthGBs} GB/s
                  </span>
                </div>
                <input
                  id="bw-slider"
                  type="range"
                  min={30}
                  max={3400}
                  step={10}
                  value={hardware.memoryBandwidthGBs}
                  onChange={(e) =>
                    updateCustomHardware({ memoryBandwidthGBs: Number(e.target.value) })
                  }
                  className="wiki-range w-full"
                />
              </div>
            </div>

            {/* Collapsible Advanced Memory Tuning */}
            <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]">
              <button
                type="button"
                onClick={() => setAdvancedOpen((v) => !v)}
                aria-expanded={advancedOpen}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--text-primary)] cursor-pointer"
              >
                <span>Advanced memory settings (context &amp; KV cache)</span>
                <ChevronDown
                  size={14}
                  className={`transition-transform ${advancedOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {advancedOpen ? (
                <div className="space-y-3 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-3.5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <span className="block text-[11.5px] font-semibold text-[var(--text-primary)]">
                        Context Length
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {CONTEXT_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => updatePrefs({ contextLength: opt.value })}
                            className={`rounded-md border px-2 py-1 font-mono text-xs cursor-pointer ${
                              prefs.contextLength === opt.value
                                ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-[11.5px] font-semibold text-[var(--text-primary)]">
                        KV Cache Quantization
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {KV_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => updatePrefs({ kvCacheQuant: opt.value })}
                            title={opt.hint}
                            className={`rounded-md border px-2.5 py-1 font-mono text-xs cursor-pointer ${
                              prefs.kvCacheQuant === opt.value
                                ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {hardware.unifiedMemory ? (
                    <label className="flex items-start gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(prefs.highUnifiedLimit)}
                        onChange={(e) => updatePrefs({ highUnifiedLimit: e.target.checked })}
                        className="mt-0.5"
                      />
                      <span>
                        <strong className="text-[var(--text-primary)]">macOS high wired limit (85%):</strong>{' '}
                        Reflects <code className="font-mono text-[11px]">iogpu.wired_limit_mb</code>{' '}
                        instead of the default 75% GPU cap.
                      </span>
                    </label>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Compact Top Picks Preview */}
            {summary.byModality.length > 0 ? (
              <div className="space-y-2.5 border-t border-[var(--border-hairline)] pt-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="m-0 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
                    Top Fits by Category
                  </h3>
                  <a href="#/library" className="text-xs font-medium wiki-link">
                    All models →
                  </a>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {summary.byModality.slice(0, 4).map(({ modality, picks }) => {
                    const top = picks[0];
                    if (!top) return null;
                    return (
                      <a
                        key={modality.id}
                        href={`#/model/${top.model.slug}`}
                        className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2.5 no-underline transition-colors hover:border-[var(--border-strong)]"
                      >
                        <div className="min-w-0">
                          <span className="block truncate font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                            {modality.shortLabel}
                          </span>
                          <span className="block truncate text-xs font-semibold text-[var(--text-primary)]">
                            {top.model.name}
                          </span>
                          <span className="block truncate font-mono text-[10.5px] text-[var(--text-muted)]">
                            {formatParams(top.model.totalParamsB, top.model.activeParamsB, top.model.architecture)} ·{' '}
                            {formatGb(top.pairing.bestQuant.memory.totalNeededGb)}
                          </span>
                        </div>
                        <FitBadge status={top.pairing.bestStatus} size="xs" />
                      </a>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </section>
        </div>

        {/* Curated Local AI Stacks */}
        <section
          id="curated-stacks"
          aria-labelledby="curated-stacks-heading"
          className="scroll-mt-20 space-y-5 border-t border-[var(--border-hairline)] pt-8"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Layers size={16} className="text-[var(--link-wiki)]" aria-hidden="true" />
              <h2
                id="curated-stacks-heading"
                className="m-0 font-serif text-2xl font-semibold text-[var(--text-primary)]"
              >
                Curated Local Stacks
              </h2>
            </div>
            <p className="m-0 max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)]">
              Ready-made multi-model setups balanced for laptops, creator desktops, homelabs, and
              flagship Macs.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {CURATED_STACKS.map((stack) => {
              const targetPreset = getPresetById(stack.targetPresetId);
              const isSelected = hardware.id === stack.targetPresetId;

              return (
                <article
                  key={stack.id}
                  className="editorial-card flex min-w-0 flex-col justify-between gap-4 rounded-2xl p-5"
                >
                  <div className="min-w-0 space-y-3">
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)]">
                            {RUNTIME_LABELS[stack.primaryRuntime]}
                          </span>
                          {targetPreset ? (
                            <span className="font-mono text-[10.5px] text-[var(--text-muted)]">
                              {targetPreset.shortName}
                            </span>
                          ) : null}
                        </div>
                        <h3 className="m-0 font-serif text-xl font-semibold leading-snug text-[var(--text-primary)]">
                          {stack.title}
                        </h3>
                        <p className="m-0 text-xs text-[var(--text-secondary)]">
                          {stack.tagline}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const iface: InterfaceChoiceId =
                              stack.primaryRuntime === 'lmstudio'
                                ? 'lm-studio'
                                : 'openweights-studio';
                            loadStackIntoCart(
                              stack.slots.map((slot) => slot.modelSlug),
                              iface
                            );
                            setCartDrawerOpen(true);
                          }}
                          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--text-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90 cursor-pointer"
                        >
                          <Layers size={12} aria-hidden="true" />
                          <span>Load Stack into Cart</span>
                        </button>

                        {targetPreset ? (
                          <button
                            type="button"
                            onClick={() => setHardware(targetPreset)}
                            className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-[var(--link-wiki)] bg-[var(--link-wiki)]/10 text-[var(--link-wiki)]'
                                : 'border-[var(--border-strong)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--link-wiki)] hover:text-[var(--link-wiki)]'
                            }`}
                          >
                            {isSelected ? (
                              <>
                                <Check size={12} aria-hidden="true" />
                                <span>Active</span>
                              </>
                            ) : (
                              <>
                                <Cpu size={12} aria-hidden="true" />
                                <span>Use this hardware</span>
                              </>
                            )}
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <p className="m-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-3 py-2 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                      <strong className="text-[var(--text-primary)]">Memory budget:</strong>{' '}
                      {stack.totalVramNote}
                    </p>

                    <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]">
                      {stack.slots.map((slot) => {
                        const model = getModelBySlug(slot.modelSlug);
                        return (
                          <div
                            key={`${stack.id}-${slot.role}-${slot.modelSlug}`}
                            className="space-y-0.5 px-3 py-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-medium text-[var(--text-primary)]">
                                {slot.role}
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {model ? (
                                  <a
                                    href={`#/model/${model.slug}`}
                                    className="font-mono text-[11px] font-medium wiki-link"
                                  >
                                    {model.name}
                                  </a>
                                ) : (
                                  <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                                    {slot.modelSlug}
                                  </span>
                                )}
                                <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[9.5px] text-[var(--text-muted)]">
                                  {slot.quantHint}
                                </span>
                              </div>
                            </div>
                            <p className="m-0 text-[11px] leading-relaxed text-[var(--text-muted)]">
                              {slot.why}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="min-w-0">
                    <CodeBlock
                      code={stack.quickStartCmd}
                      label="Quick Start"
                      language="bash"
                      compact
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Hardware Presets Grid */}
        <section className="space-y-5 border-t border-[var(--border-hairline)] pt-8">
          <div className="space-y-1">
            <h2 className="m-0 font-serif text-2xl font-semibold text-[var(--text-primary)]">
              Hardware Presets
            </h2>
            <p className="m-0 text-xs text-[var(--text-secondary)]">
              Tap any device to update every memory bar, fit badge, and run command across the site.
            </p>
          </div>

          <div className="space-y-6">
            {HARDWARE_CATEGORY_GROUPS.map((group) => {
              const presets = HARDWARE_PRESETS.filter((p) =>
                group.categories.includes(p.category)
              );
              if (presets.length === 0) return null;
              return (
                <div key={group.id} className="space-y-2.5">
                  <h3 className="m-0 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
                    {group.label}
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {presets.map((preset) => {
                      const active = hardware.id === preset.id;
                      const presetVram = getUsableVramGb(preset, prefs);
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setHardware(preset)}
                          className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--link-wiki)] bg-[var(--link-wiki)]/8'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-sm font-semibold text-[var(--text-primary)]">
                                {preset.name}
                              </span>
                              {active ? (
                                <Check
                                  size={16}
                                  className="shrink-0 text-[var(--link-wiki)]"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </div>
                            <p className="m-0 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                              {preset.backend === 'cpu'
                                ? `CPU · ${preset.systemRamGb} GB RAM · ${preset.memoryBandwidthGBs} GB/s`
                                : preset.unifiedMemory
                                ? `~${formatGb(presetVram)} usable · ${preset.memoryBandwidthGBs} GB/s`
                                : `${preset.gpuCount}×${preset.vramPerGpuGb} GB VRAM · ${preset.memoryBandwidthGBs} GB/s`}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
