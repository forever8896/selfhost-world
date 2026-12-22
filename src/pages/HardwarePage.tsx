import { useMemo } from 'react';
import {
  ArrowRight,
  Check,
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
  } = useWiki();

  const usableVram = getUsableVramGb(hardware, prefs);
  const usableRam = getUsableSystemRamGb(hardware);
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

    // Keep fields logically consistent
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

    // Build clear custom name & shortName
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

  // Summary counts & top picks grouped by modality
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
    <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-8 space-y-8">
      {/* Page Header */}
      <header className="border-b border-[var(--border-hairline)] pb-5 space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
          Hardware Pairing &amp; VRAM Calculator Workbench
        </p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
          Match Models to Your Hardware
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">
          Auto-detect your browser&apos;s GPU signals, pick a common Apple Silicon, NVIDIA, AMD, or
          CPU preset, or dial in a custom multi-GPU workstation. Every model article and runtime
          command across OpenWeights Wiki updates live.
        </p>
      </header>

      {/* Auto-Detect Card + Raw Browser Signal Inspector */}
      <section className="wiki-surface rounded-lg p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
              Browser Hardware Auto-Detection
            </h2>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Reads local WebGPU &amp; WebGL renderer strings, OS platform, and CPU core count.
              Browsers intentionally hide exact VRAM and unified RAM totals for privacy, so verify
              your memory capacity below.
            </p>
          </div>
          <button
            type="button"
            disabled={isDetecting}
            onClick={() => void runAutoDetect()}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-[var(--link-wiki)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            <Radar size={15} className={isDetecting ? 'animate-spin' : ''} aria-hidden="true" />
            <span>{isDetecting ? 'Probing Browser…' : 'Auto-Detect My Device'}</span>
          </button>
        </div>

        {detectionResult ? (
          <div className="space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
            <div className="flex items-start gap-2.5 text-xs">
              <Info size={15} className="mt-0.5 shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
              <div className="space-y-1">
                <p className="m-0 font-semibold text-[var(--text-primary)]">
                  Match: {detectionResult.profile.name}{' '}
                  <span className="ml-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--text-muted)]">
                    {detectionResult.confidence} confidence
                  </span>
                </p>
                <p className="m-0 leading-relaxed text-[var(--text-secondary)]">
                  {detectionResult.explanation}
                </p>
              </div>
            </div>

            {/* Raw Browser Signals Inspector */}
            <dl className="grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2">
                <dt className="text-[10.5px] text-[var(--text-muted)]">WebGPU</dt>
                <dd className="mt-0.5 font-mono font-medium text-[var(--text-primary)]">
                  {detectionResult.signals.webgpuAvailable ? 'Available' : 'Unavailable'}
                </dd>
              </div>
              <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 col-span-2 sm:col-span-2">
                <dt className="text-[10.5px] text-[var(--text-muted)]">GPU Renderer</dt>
                <dd className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-primary)]" title={detectionResult.signals.gpuRenderer || 'Hidden'}>
                  {detectionResult.signals.gpuRenderer || 'Hidden by browser'}
                </dd>
              </div>
              <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2">
                <dt className="text-[10.5px] text-[var(--text-muted)]">Logical Cores</dt>
                <dd className="mt-0.5 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                  {detectionResult.signals.hardwareConcurrency ?? 'Unknown'}
                </dd>
              </div>
              <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2">
                <dt className="text-[10.5px] text-[var(--text-muted)]">Detected OS</dt>
                <dd className="mt-0.5 font-mono font-medium text-[var(--text-primary)]">
                  {OS_LABELS[detectionResult.signals.os]}
                </dd>
              </div>
              <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2">
                <dt className="text-[10.5px] text-[var(--text-muted)]">Max Buffer</dt>
                <dd className="mt-0.5 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                  {detectionResult.signals.maxBufferSizeGb
                    ? `${detectionResult.signals.maxBufferSizeGb} GB`
                    : detectionResult.signals.deviceMemoryGb
                    ? `~${detectionResult.signals.deviceMemoryGb} GB hint`
                    : 'Not exposed'}
                </dd>
              </div>
            </dl>

            {detectionResult.suggestedPresetIds.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  Closest presets:
                </span>
                {detectionResult.suggestedPresetIds.map((pid) => {
                  const preset = getPresetById(pid);
                  if (!preset) return null;
                  const active = hardware.id === preset.id;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => setHardware(preset)}
                      className={`rounded border px-2.5 py-1 font-mono text-xs transition-colors cursor-pointer ${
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
        ) : null}
      </section>

      {/* Main Grid: Custom Hardware Builder + Live Machine Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Custom Hardware Builder */}
        <section className="wiki-surface rounded-lg p-4 sm:p-5 space-y-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={17} className="text-[var(--link-wiki)]" aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
                Custom Hardware Builder
              </h2>
            </div>
            <span className="font-mono text-xs text-[var(--text-muted)]">
              {hardware.id === 'custom' ? 'Custom Profile' : 'Preset Active'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* OS */}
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
                    className={`flex-1 rounded border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                      hardware.os === os
                        ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {OS_LABELS[os]}
                  </button>
                ))}
              </div>
            </div>

            {/* Backend */}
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
                    unifiedMemory: backend === 'metal' ? true : backend === 'cpu' ? false : hardware.unifiedMemory,
                  });
                }}
                className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
              >
                {BACKEND_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {BACKEND_LABELS[b]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Unified Memory Toggle */}
          {hardware.backend !== 'cpu' ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5">
              <div>
                <p className="m-0 text-xs font-semibold text-[var(--text-primary)]">
                  Unified Memory Architecture
                </p>
                <p className="m-0 text-[11px] text-[var(--text-secondary)]">
                  Enable for Apple Silicon Macs or AMD Strix Halo APUs sharing system RAM with GPU.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={hardware.unifiedMemory}
                  onChange={(e) => updateCustomHardware({ unifiedMemory: e.target.checked })}
                />
                <span>{hardware.unifiedMemory ? 'Unified' : 'Discrete GPU'}</span>
              </label>
            </div>
          ) : null}

          {/* Discrete GPU Count & VRAM per GPU */}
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
                      className={`flex-1 rounded border px-2.5 py-1.5 font-mono text-xs font-medium cursor-pointer ${
                        hardware.gpuCount === cnt
                          ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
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
                    {hardware.vramPerGpuGb} GB ({hardware.gpuCount * hardware.vramPerGpuGb} GB total)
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
                <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
                  <span>4 GB</span>
                  <span>24 GB</span>
                  <span>48 GB</span>
                  <span>80 GB</span>
                  <span>96 GB</span>
                </div>
              </div>
            </div>
          ) : null}

          {/* System RAM / Unified RAM + Memory Bandwidth */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="ram-slider" className="font-semibold text-[var(--text-primary)]">
                  {hardware.unifiedMemory ? 'Total Unified RAM' : 'System RAM'}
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
              <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
                <span>8 GB</span>
                <span>64 GB</span>
                <span>128 GB</span>
                <span>256 GB</span>
                <span>512 GB</span>
              </div>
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
              <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
                <span>DDR4 (45)</span>
                <span>M3 Max (400)</span>
                <span>4090 (1008)</span>
                <span>H100 (3350)</span>
              </div>
            </div>
          </div>

          {/* Pairing Preferences: Context, KV Cache, macOS wired limit */}
          <div className="space-y-3 border-t border-[var(--border-hairline)] pt-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-[var(--text-primary)]">
                  Target Context Length
                </span>
                <div className="flex flex-wrap gap-1">
                  {CONTEXT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updatePrefs({ contextLength: opt.value })}
                      className={`rounded border px-2 py-1 font-mono text-xs cursor-pointer ${
                        prefs.contextLength === opt.value
                          ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-[var(--text-primary)]">
                  KV Cache Quantization
                </span>
                <div className="flex flex-wrap gap-1">
                  {KV_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updatePrefs({ kvCacheQuant: opt.value })}
                      title={opt.hint}
                      className={`rounded border px-2.5 py-1 font-mono text-xs cursor-pointer ${
                        prefs.kvCacheQuant === opt.value
                          ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {hardware.unifiedMemory ? (
              <label className="flex items-start gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(prefs.highUnifiedLimit)}
                  onChange={(e) => updatePrefs({ highUnifiedLimit: e.target.checked })}
                  className="mt-0.5"
                />
                <span>
                  <strong className="text-[var(--text-primary)]">macOS High Wired Memory Limit (85%):</strong>{' '}
                  Reflects <code className="font-mono text-[11px]">sudo sysctl iogpu.wired_limit_mb=...</code>{' '}
                  instead of macOS&apos;s default 75% GPU cap.
                </span>
              </label>
            ) : null}
          </div>
        </section>

        {/* Live "What Runs on This Machine" Summary */}
        <section className="wiki-surface rounded-lg p-4 sm:p-5 space-y-4 lg:col-span-5">
          <div className="border-b border-[var(--border-hairline)] pb-3 space-y-1">
            <div className="flex items-center gap-2">
              <Cpu size={17} className="text-[var(--link-wiki)]" aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
                What Runs on This Machine
              </h2>
            </div>
            <p className="m-0 font-mono text-xs text-[var(--text-secondary)]">
              {hardware.name}
            </p>
            <p className="m-0 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
              Usable GPU: {formatGb(usableVram)} · Offload RAM: {formatGb(usableRam)} ·{' '}
              {hardware.memoryBandwidthGBs} GB/s
            </p>
          </div>

          {/* 4 Fit Counts */}
          <dl className="grid grid-cols-2 gap-2.5">
            <div className="rounded-md border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-800/70 dark:bg-emerald-950/35">
              <dt className="text-[11px] font-medium text-emerald-900 dark:text-emerald-300">
                Runs Great
              </dt>
              <dd className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-emerald-800 dark:text-emerald-200">
                {summary.counts['runs-great']}
              </dd>
            </div>
            <div className="rounded-md border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-800/70 dark:bg-amber-950/35">
              <dt className="text-[11px] font-medium text-amber-900 dark:text-amber-300">
                Tight Fit
              </dt>
              <dd className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-amber-800 dark:text-amber-200">
                {summary.counts['tight-fit']}
              </dd>
            </div>
            <div className="rounded-md border border-orange-200 bg-orange-50/70 p-3 dark:border-orange-800/70 dark:bg-orange-950/35">
              <dt className="text-[11px] font-medium text-orange-900 dark:text-orange-300">
                Partial Offload
              </dt>
              <dd className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-orange-800 dark:text-orange-200">
                {summary.counts['partial-offload']}
              </dd>
            </div>
            <div className="rounded-md border border-rose-200 bg-rose-50/70 p-3 dark:border-rose-800/70 dark:bg-rose-950/35">
              <dt className="text-[11px] font-medium text-rose-900 dark:text-rose-300">
                Won&apos;t Fit
              </dt>
              <dd className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-rose-800 dark:text-rose-200">
                {summary.counts['wont-fit']}
              </dd>
            </div>
          </dl>

          {/* Top Recommended Picks Grouped by Modality */}
          <div className="space-y-3 border-t border-[var(--border-hairline)] pt-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Top Recommended Picks by Modality
            </h3>
            {summary.byModality.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                No models fit purely in GPU/RAM at your current settings. Try lowering context
                length, enabling Q4_0 KV cache, or selecting a higher-memory preset.
              </p>
            ) : (
              <div className="space-y-3">
                {summary.byModality.map(({ modality, picks }) => (
                  <div key={modality.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {modality.label}
                      </span>
                      <a href={`#/?modality=${modality.id}`} className="wiki-link text-[11px]">
                        See all →
                      </a>
                    </div>
                    <div className="space-y-1.5">
                      {picks.map(({ model, pairing }) => (
                        <a
                          key={model.slug}
                          href={`#/model/${model.slug}`}
                          className="flex items-center justify-between gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs no-underline transition-colors hover:border-[var(--border-strong)]"
                        >
                          <div className="min-w-0">
                            <span className="block truncate font-serif text-sm font-semibold text-[var(--text-primary)]">
                              {model.name}
                            </span>
                            <span className="font-mono text-[10.5px] text-[var(--text-muted)]">
                              {formatParams(model.totalParamsB, model.activeParamsB, model.architecture)} ·{' '}
                              {pairing.bestQuant.format} · {formatGb(pairing.bestQuant.memory.totalNeededGb)}
                            </span>
                          </div>
                          <FitBadge status={pairing.bestStatus} size="xs" />
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <a
            href="#/"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] no-underline hover:bg-[var(--bg-page)]"
          >
            <span>Explore Full Catalog for {hardware.shortName}</span>
            <ArrowRight size={13} aria-hidden="true" />
          </a>

          {benchmarkNote ? (
            <div className="space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5">
              <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-2">
                <Gauge size={14} className="shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
                <h3 className="m-0 font-serif text-base font-semibold text-[var(--text-primary)]">
                  Real-World Efficiency &amp; Sweet-Spot Note
                </h3>
              </div>

              <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2">
                  <dt className="flex items-center gap-1 text-[10.5px] text-[var(--text-muted)]">
                    <Zap size={10} aria-hidden="true" />
                    Load Draw
                  </dt>
                  <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                    ~{benchmarkNote.typicalLoadWatts} W
                  </dd>
                </div>
                <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2">
                  <dt className="text-[10.5px] text-[var(--text-muted)]">Idle Draw</dt>
                  <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                    ~{benchmarkNote.idleWatts} W
                  </dd>
                </div>
                <div className="col-span-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 sm:col-span-1">
                  <dt className="text-[10.5px] text-[var(--text-muted)]">Bandwidth</dt>
                  <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                    {benchmarkNote.memoryBandwidthGBs} GB/s
                  </dd>
                </div>
              </dl>

              <div className="space-y-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                <p className="m-0 flex items-start gap-2">
                  <Volume2
                    size={13}
                    className="mt-0.5 shrink-0 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="text-[var(--text-primary)]">Acoustics &amp; thermals:</strong>{' '}
                    {benchmarkNote.acousticsAndThermals}
                  </span>
                </p>
                <p className="m-0">
                  <strong className="text-[var(--text-primary)]">Sweet-spot models:</strong>{' '}
                  {benchmarkNote.sweetSpotModels}
                </p>
                <p className="m-0">
                  <strong className="text-[var(--text-primary)]">Estimated speed:</strong>{' '}
                  {benchmarkNote.estimatedSpeedNotes}
                </p>
                <p className="m-0 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-[var(--text-primary)]">
                  <strong>Verdict:</strong> {benchmarkNote.verdict}
                </p>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Curated Local AI Stacks */}
      <section
        id="curated-stacks"
        aria-labelledby="curated-stacks-heading"
        className="scroll-mt-20 space-y-5 border-t border-[var(--border-hairline)] pt-6"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Layers size={17} className="text-[var(--link-wiki)]" aria-hidden="true" />
            <h2
              id="curated-stacks-heading"
              className="font-serif text-2xl font-semibold text-[var(--text-primary)]"
            >
              Curated Local AI Stacks
            </h2>
          </div>
          <p className="max-w-3xl text-xs leading-relaxed text-[var(--text-secondary)]">
            Complete multi-model setups balanced for real memory budgets across laptops, creator
            workstations, dual-GPU homelabs, and unified-memory flagships.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {CURATED_STACKS.map((stack) => {
            const targetPreset = getPresetById(stack.targetPresetId);
            const isSelected = hardware.id === stack.targetPresetId;

            return (
              <article
                key={stack.id}
                className="wiki-surface flex min-w-0 flex-col justify-between gap-4 rounded-lg p-4 sm:p-5"
              >
                <div className="min-w-0 space-y-3">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[var(--text-secondary)]">
                          {RUNTIME_LABELS[stack.primaryRuntime]}
                        </span>
                        {targetPreset ? (
                          <span className="font-mono text-[10.5px] text-[var(--text-muted)]">
                            {targetPreset.shortName}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="font-serif text-xl font-semibold leading-snug text-[var(--text-primary)]">
                        {stack.title}
                      </h3>
                      <p className="m-0 text-xs font-medium text-[var(--text-secondary)]">
                        {stack.tagline}
                      </p>
                    </div>

                    {targetPreset ? (
                      <button
                        type="button"
                        onClick={() => setHardware(targetPreset)}
                        className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[var(--link-wiki)] bg-[var(--link-wiki)]/10 text-[var(--link-wiki)]'
                            : 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--link-wiki)] hover:text-[var(--link-wiki)]'
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check size={13} aria-hidden="true" />
                            <span>Active</span>
                          </>
                        ) : (
                          <>
                            <Cpu size={13} aria-hidden="true" />
                            <span>Use this hardware</span>
                          </>
                        )}
                      </button>
                    ) : null}
                  </div>

                  <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {stack.summary}
                  </p>

                  <p className="m-0 rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                    <strong className="text-[var(--text-primary)]">Memory budget:</strong>{' '}
                    {stack.totalVramNote}
                  </p>

                  {/* Role Slots */}
                  <div className="divide-y divide-[var(--border-hairline)] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)]">
                    {stack.slots.map((slot) => {
                      const model = getModelBySlug(slot.modelSlug);
                      return (
                        <div
                          key={`${stack.id}-${slot.role}-${slot.modelSlug}`}
                          className="space-y-1 px-3 py-2.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {slot.role}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {model ? (
                                <a
                                  href={`#/model/${model.slug}`}
                                  className="font-mono text-[11.5px] font-medium wiki-link"
                                >
                                  {model.name}
                                </a>
                              ) : (
                                <span className="font-mono text-[11.5px] text-[var(--text-secondary)]">
                                  {slot.modelSlug}
                                </span>
                              )}
                              <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                                {slot.quantHint}
                              </span>
                            </div>
                          </div>
                          <p className="m-0 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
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

      {/* Grouped Hardware Preset Picker */}
      <section className="space-y-5 border-t border-[var(--border-hairline)] pt-6">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
            Hardware Presets
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Click any preset to calibrate VRAM budgets, bandwidth estimates, and runtime flags
            across the entire wiki.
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
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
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
                        className={`flex flex-col justify-between rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--link-wiki)] bg-[var(--link-wiki)]/8'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-sm text-[var(--text-primary)]">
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
                          <p className="m-0 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                            {preset.backend === 'cpu'
                              ? `CPU · ${preset.systemRamGb} GB RAM · ${preset.memoryBandwidthGBs} GB/s`
                              : preset.unifiedMemory
                              ? `~${formatGb(presetVram)} usable pool · ${preset.memoryBandwidthGBs} GB/s`
                              : `${preset.gpuCount}×${preset.vramPerGpuGb} GB VRAM · ${preset.systemRamGb} GB RAM · ${preset.memoryBandwidthGBs} GB/s`}
                          </p>
                          {preset.notes ? (
                            <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)]">
                              {preset.notes}
                            </p>
                          ) : null}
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
  );
}
