import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ExternalLink,
  Plus,
  Share2,
  SlidersHorizontal,
} from 'lucide-react';
import type { FitStatus } from '../types/hardware';
import type { LicenseCategory, Modality, ModelEntry } from '../types/model';
import { ALL_MODELS, getModelBySlug } from '../data/models';
import { useWiki } from '../context/WikiContext';
import { getModelBenchmarks } from '../data/modelBenchmarks';
import { formatCompactDownloads, getLiveSignalForModel } from '../lib/liveSignals';
import { evaluateQuantFit } from '../lib/pairing';
import {
  findFittingAlternatives,
  getFriendlyLicense,
  getPlainModelPitch,
  isThinkingByDefault,
} from '../lib/plainEnglish';
import { FitBadge } from '../components/FitBadge';
import { MemoryBar } from '../components/MemoryBar';
import { RuntimeRecipes } from '../components/RuntimeRecipes';
import { TermHint } from '../components/TermHint';
import {
  CONTEXT_OPTIONS,
  KV_OPTIONS,
  RUNTIME_LABELS,
  copyToClipboard,
  formatContext,
  formatGb,
  formatParams,
  getModalityMeta,
} from '../components/formatters';

interface ModelArticlePageProps {
  model: ModelEntry;
}

const STATUS_TOP_COLOR: Record<FitStatus, string> = {
  'runs-great': 'var(--forest)',
  'tight-fit': 'var(--ochre)',
  'partial-offload': 'var(--signal)',
  'wont-fit': 'var(--plum)',
};

const MODALITY_ACCENT: Record<Modality, string> = {
  llm: 'var(--signal)',
  edge: 'var(--signal)',
  coding: 'var(--forest)',
  reasoning: 'var(--ochre)',
  vision: 'var(--ultra)',
  embedding: 'var(--ultra)',
  audio: 'var(--ochre)',
  image: 'var(--plum)',
  video: 'var(--plum)',
};

const QUANT_DOT_COLOR: Record<FitStatus, string> = {
  'runs-great': 'bg-[var(--forest)]',
  'tight-fit': 'bg-[var(--ochre)]',
  'partial-offload': 'bg-[var(--signal)]',
  'wont-fit': 'bg-[var(--plum)]',
};

const PACE_COLOR: Record<FitStatus, string> = {
  'runs-great': 'text-[var(--forest)]',
  'tight-fit': 'text-[var(--ochre)]',
  'partial-offload': 'text-[var(--signal)]',
  'wont-fit': 'text-[var(--plum)]',
};

function formatCompactSize(gb: number): string {
  if (gb <= 0) return 'Tiny';
  if (gb < 1) return `${Math.max(1, Math.round(gb * 1000))} MB`;
  return `${gb < 10 ? Number(gb.toFixed(1)) : Math.round(gb)} GB`;
}

function getShortPace(status: FitStatus, tokPerSec: number, isTokenModel: boolean): string {
  if (status === 'wont-fit') return 'Too large';
  if (status === 'partial-offload') return 'Slower';
  if (!isTokenModel) return 'Real-time';
  if (tokPerSec >= 30) return 'Instant';
  if (tokPerSec >= 18) return 'Fast';
  if (tokPerSec >= 12) return 'Smooth';
  return 'Steady';
}

function getShortLicense(cat: LicenseCategory): string {
  if (cat === 'permissive') return 'Commercial';
  if (cat === 'community') return 'Open';
  if (cat === 'non-commercial') return 'Personal';
  return 'Research';
}

function getConciseVerdict(status: FitStatus, device: string): string {
  switch (status) {
    case 'runs-great':
      return `Runs comfortably on ${device}`;
    case 'tight-fit':
      return `Tight fit on ${device}`;
    case 'partial-offload':
      return `Spills to slower memory on ${device}`;
    case 'wont-fit':
      return `Needs more memory than ${device}`;
  }
}

export function ModelArticlePage({ model }: ModelArticlePageProps) {
  const {
    hardware,
    prefs,
    updatePrefs,
    pairingMap,
    compareSlugs,
    toggleCompare,
    cartModelSlugs,
    toggleCart,
    setCartDrawerOpen,
    setHardwareModalOpen,
  } = useWiki();

  const pairing = pairingMap[model.slug];
  const isTokenModel = model.contextLength > 0;
  const [selectedFormat, setSelectedFormat] = useState<string>(
    pairing?.bestQuant.format ?? model.quants[0]?.format ?? ''
  );
  const [tuningOpen, setTuningOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const shareTimerRef = useRef<number | null>(null);
  const tuningPanelId = useId();

  useEffect(() => {
    return () => {
      if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (pairing?.bestQuant.format) {
      setSelectedFormat(pairing.bestQuant.format);
    }
  }, [model.slug, hardware.id, pairing?.bestQuant.format]);

  const handleShare = async () => {
    const ok = await copyToClipboard(
      `${window.location.origin}${window.location.pathname}#/model/${model.slug}`
    );
    if (!ok) return;
    setShareCopied(true);
    if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
    shareTimerRef.current = window.setTimeout(() => setShareCopied(false), 2000);
  };

  const selectedQuant = useMemo(() => {
    return (
      model.quants.find((q) => q.format === selectedFormat) ??
      model.quants.find((q) => q.format === pairing?.bestQuant.format) ??
      model.quants[0]
    );
  }, [model.quants, selectedFormat, pairing?.bestQuant.format]);

  const selectedEval = useMemo(
    () => evaluateQuantFit(model, selectedQuant, hardware, prefs),
    [model, selectedQuant, hardware, prefs]
  );

  const allQuantEvals = useMemo(
    () => model.quants.map((q) => evaluateQuantFit(model, q, hardware, prefs)),
    [model, hardware, prefs]
  );

  const relatedModels = useMemo(
    () =>
      model.relatedSlugs
        .map((s) => getModelBySlug(s))
        .filter((m): m is ModelEntry => Boolean(m))
        .slice(0, 3),
    [model.relatedSlugs]
  );

  const friendlyLicense = useMemo(
    () => getFriendlyLicense(model.licenseCategory, model.license),
    [model.licenseCategory, model.license]
  );

  const showAlternatives =
    selectedEval.status === 'wont-fit' || selectedEval.status === 'partial-offload';
  const fittingAlternatives = useMemo(
    () =>
      showAlternatives
        ? findFittingAlternatives(model, ALL_MODELS, hardware, prefs, 3)
        : [],
    [showAlternatives, model, hardware, prefs]
  );

  const availableContexts = useMemo(() => {
    const filtered = CONTEXT_OPTIONS.filter((c) => c.value <= model.contextLength);
    if (filtered.length > 0) return filtered;
    if (model.contextLength > 0) {
      return [{ value: model.contextLength, label: formatContext(model.contextLength) }];
    }
    return [];
  }, [model.contextLength]);

  const bench = useMemo(() => getModelBenchmarks(model.slug), [model.slug]);
  const liveSignal = useMemo(
    () => getLiveSignalForModel(model.runtimeSpec.hfRepo),
    [model.runtimeSpec.hfRepo]
  );

  const isComparing = compareSlugs.includes(model.slug);
  const isInStack = cartModelSlugs.includes(model.slug);
  const modMeta = getModalityMeta(model.modality);

  const memoryAvailableGb = Math.round(
    hardware.backend === 'cpu'
      ? selectedEval.memory.totalAddressableGb
      : selectedEval.memory.usableVramGb
  );

  const tuningSummary = isTokenModel
    ? `${selectedQuant.format} · ${formatContext(selectedEval.memory.effectiveContext)} · ${prefs.kvCacheQuant.toUpperCase()} KV`
    : `${selectedQuant.format} · ${formatCompactSize(selectedQuant.diskGb)}`;

  const benchmarkDims = useMemo(() => {
    if (!bench) return [];
    return [
      { label: 'General Quality', value: bench.scores.generalQuality, color: 'var(--ultra)' },
      { label: 'Coding', value: bench.scores.coding, color: 'var(--forest)' },
      { label: 'Reasoning', value: bench.scores.reasoning, color: 'var(--ochre)' },
      { label: 'Multimodal / Creative', value: bench.scores.multimodalOrCreative, color: 'var(--plum)' },
      { label: 'Efficiency', value: bench.scores.efficiency, color: 'var(--signal)' },
    ].filter((d): d is { label: string; value: number; color: string } => d.value !== null);
  }, [bench]);

  return (
    <div className="mx-auto w-full max-w-[880px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
      {/* Quiet back navigation — tightly coupled (16px) to header */}
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-xs text-[var(--text-muted)]">
        <a
          href="#/library"
          className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)] no-underline transition-colors hover:text-[var(--text-primary)]"
        >
          <ArrowLeft size={13} aria-hidden="true" />
          <span>Models</span>
        </a>
        <span aria-hidden="true" className="opacity-40">
          /
        </span>
        <a
          href={`#/library?modality=${model.modality}`}
          className="font-medium text-[var(--text-muted)] no-underline transition-colors hover:text-[var(--text-primary)]"
        >
          {modMeta.shortLabel}
        </a>
      </nav>

      {/* Iconic Split Header: exact 32px breathing room above & below hairline */}
      <header className="flex flex-col gap-6 border-b border-[var(--border-hairline)] pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-muted)]">
            <span className="font-medium text-[var(--text-secondary)]">{model.publisher}</span>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <span>{modMeta.shortLabel}</span>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <span className="font-mono tabular-nums">{model.releaseDate}</span>
            {liveSignal && liveSignal.downloads > 0 ? (
              <>
                <span aria-hidden="true" className="opacity-40">
                  ·
                </span>
                <a
                  href={`https://huggingface.co/${model.runtimeSpec.hfRepo}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono tabular-nums text-[var(--text-muted)] no-underline transition-colors hover:text-[var(--text-primary)]"
                >
                  {formatCompactDownloads(liveSignal.downloads)} pulls
                </a>
              </>
            ) : null}
          </div>

          <h1 className="editorial-headline m-0 font-display text-3xl font-bold leading-[1.06] tracking-[-0.035em] text-[var(--text-primary)] sm:text-[2.5rem]">
            {model.name}
          </h1>

          <p className="m-0 max-w-[54ch] text-[15px] leading-[1.6] text-[var(--text-secondary)]">
            {getPlainModelPitch(model)}
          </p>
        </div>

        {/* The ONLY action cluster on the entire page */}
        <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toggleCart(model.slug)}
              aria-pressed={isInStack}
              className={`inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer ${
                isInStack ? 'ow-btn-selected' : 'ow-btn-primary'
              }`}
            >
              {isInStack ? (
                <>
                  <Check size={13} aria-hidden="true" />
                  <span>In Stack</span>
                </>
              ) : (
                <>
                  <Plus size={13} aria-hidden="true" />
                  <span>Add to Stack</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => toggleCompare(model.slug)}
              aria-pressed={isComparing}
              className={`inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                isComparing ? 'ow-btn-selected' : 'ow-btn-secondary'
              }`}
            >
              {isComparing ? (
                <>
                  <Check size={13} aria-hidden="true" />
                  <span>Comparing</span>
                </>
              ) : (
                <span>Compare</span>
              )}
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label={shareCopied ? 'Link copied' : 'Copy link to this model'}
              title={shareCopied ? 'Copied' : 'Copy link'}
              className="ow-btn-secondary inline-flex h-[40px] w-[40px] items-center justify-center cursor-pointer"
            >
              {shareCopied ? (
                <Check size={14} className="text-[var(--forest)]" aria-hidden="true" />
              ) : (
                <Share2 size={14} aria-hidden="true" />
              )}
            </button>
          </div>

          {isInStack ? (
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="inline-flex items-center gap-1 bg-transparent p-0 text-xs font-medium text-[var(--forest)] hover:underline cursor-pointer border-0"
            >
              <span>Open stack ({cartModelSlugs.length})</span>
              <ArrowRight size={12} aria-hidden="true" />
            </button>
          ) : isComparing ? (
            <a
              href="#/compare"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--signal)] no-underline hover:underline"
            >
              <span>Compare ({compareSlugs.length}/4)</span>
              <ArrowRight size={12} aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </header>

      {/* Uniform 32px vertical rhythm for every section below the header */}
      <div className="mt-8 space-y-8">
      {/* Calm Hardware Verdict & 4-Column Architectural Spec Strip */}
      <section
        id="on-your-hardware"
        aria-label="Hardware compatibility"
        className="editorial-card overflow-hidden rounded-2xl scroll-mt-20"
        style={{ borderTop: `2px solid ${STATUS_TOP_COLOR[selectedEval.status]}` }}
      >
        <div className="space-y-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <FitBadge status={selectedEval.status} size="sm" inline />
              <span aria-hidden="true" className="text-[var(--border-strong)]">
                ·
              </span>
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                {getConciseVerdict(selectedEval.status, hardware.shortName)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setHardwareModalOpen(true)}
              className="bg-transparent p-0 text-xs font-medium text-[var(--text-muted)] underline decoration-[var(--border-strong)] underline-offset-4 transition-colors hover:text-[var(--text-primary)] cursor-pointer border-0"
            >
              Change device
            </button>
          </div>

          {model.deprecatedNote ? (
            <p className="m-0 text-xs font-medium text-[var(--plum)]">
              Note: {model.deprecatedNote}
            </p>
          ) : null}

          {isThinkingByDefault(model) ? (
            <p className="m-0 text-xs leading-relaxed text-[var(--ochre)]">
              Thinking model: pauses to reason before replying. Best for hard math and debugging; slower for quick chat.
            </p>
          ) : null}

          {/* 4-column hairline-divided Swiss spec strip */}
          <dl className="m-0 grid grid-cols-2 gap-y-4 border-y border-[var(--border-hairline)] py-4 sm:grid-cols-4 sm:gap-y-0 sm:divide-x sm:divide-[var(--border-hairline)]">
            <div className="pr-4">
              <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Download
              </dt>
              <dd className="m-0 mt-1 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                {formatCompactSize(selectedQuant.diskGb)}
              </dd>
              <dd className="m-0 mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                {selectedQuant.format}
              </dd>
            </div>

            <div className="sm:px-4">
              <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Pace
              </dt>
              <dd className={`m-0 mt-1 text-sm font-semibold ${PACE_COLOR[selectedEval.status]}`}>
                {getShortPace(selectedEval.status, selectedEval.estimatedTokPerSec, isTokenModel)}
              </dd>
              <dd className="m-0 mt-0.5 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                {selectedEval.speedLabel}
              </dd>
            </div>

            <div className="pr-4 sm:px-4">
              <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Memory
              </dt>
              <dd className="m-0 mt-1 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                {formatGb(selectedEval.memory.totalNeededGb)}
              </dd>
              <dd className="m-0 mt-0.5 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                of {memoryAvailableGb} GB available
              </dd>
            </div>

            <div className="sm:pl-4">
              <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                License
              </dt>
              <dd className="m-0 mt-1 text-sm font-semibold text-[var(--text-primary)]">
                {getShortLicense(model.licenseCategory)}
              </dd>
              <dd className="m-0 mt-0.5 truncate font-mono text-[11px] text-[var(--text-muted)]" title={model.license}>
                {model.license}
              </dd>
            </div>
          </dl>

          {/* Smaller fitting alternatives when too big or offloading */}
          {showAlternatives && fittingAlternatives.length > 0 ? (
            <div className="space-y-2.5 pt-1">
              <p className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Smaller alternatives that fit {hardware.shortName}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {fittingAlternatives.map(({ model: alt, pairing: altPairing }) => (
                  <a
                    key={alt.slug}
                    href={`#/model/${alt.slug}`}
                    className="group flex flex-col justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-3.5 no-underline transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-display text-sm font-bold tracking-[-0.02em] text-[var(--text-primary)] group-hover:text-[var(--signal)]">
                        {alt.name}
                      </span>
                      <FitBadge status={altPairing.bestStatus} size="xs" inline />
                    </div>
                    <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                      {formatCompactSize(altPairing.bestQuant.diskGb)} · {altPairing.bestQuant.format}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          ) : null}

          {/* Clean single collapsible tuning & memory breakdown row */}
          <div>
            <button
              type="button"
              onClick={() => setTuningOpen((prev) => !prev)}
              aria-expanded={tuningOpen}
              aria-controls={tuningPanelId}
              className="flex min-h-[36px] w-full flex-wrap items-center justify-between gap-2 bg-transparent p-0 text-left transition-colors cursor-pointer border-0"
            >
              <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                <SlidersHorizontal size={13} className="text-[var(--text-muted)]" aria-hidden="true" />
                <span>Tune quantization, context &amp; memory breakdown</span>
              </span>
              <span className="inline-flex items-center gap-2 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                <span>{tuningSummary}</span>
                <ChevronDown
                  size={14}
                  className={`transition-transform duration-200 ${tuningOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </span>
            </button>

            {tuningOpen ? (
              <div
                id={tuningPanelId}
                className="mt-4 space-y-5 border-t border-[var(--border-hairline)] pt-5"
              >
                <MemoryBar
                  memory={selectedEval.memory}
                  unifiedMemory={hardware.unifiedMemory}
                  isCpuOnly={hardware.backend === 'cpu'}
                />

                <div className="space-y-2">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                    <TermHint termSlug="quantization" label="Quantization tier" />
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {allQuantEvals.map((qe) => {
                      const active = qe.format === selectedQuant.format;
                      return (
                        <button
                          key={qe.format}
                          type="button"
                          onClick={() => setSelectedFormat(qe.format)}
                          className={`inline-flex min-h-[32px] items-center gap-2 rounded-[8px] border px-3 py-1 font-mono text-xs transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${QUANT_DOT_COLOR[qe.status]}`}
                            aria-hidden="true"
                          />
                          <span>{qe.format}</span>
                          <span className={`text-[11px] tabular-nums ${active ? 'opacity-75' : 'text-[var(--text-muted)]'}`}>
                            {formatCompactSize(qe.vramGb)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isTokenModel ? (
                  <div className="grid gap-4 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <span className="flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)]">
                        <TermHint
                          termSlug="context-length"
                          label={`Context window (max ${formatContext(model.contextLength)})`}
                        />
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {availableContexts.map((opt) => {
                          const active = selectedEval.memory.effectiveContext === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => updatePrefs({ contextLength: opt.value })}
                              className={`min-h-[32px] rounded-[8px] border px-2.5 py-1 font-mono text-xs tabular-nums transition-colors cursor-pointer ${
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
                      <span className="flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)]">
                        <TermHint termSlug="kv-cache" label="KV cache precision" />
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {KV_OPTIONS.map((opt) => {
                          const active = prefs.kvCacheQuant === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => updatePrefs({ kvCacheQuant: opt.value })}
                              title={opt.hint}
                              className={`min-h-[32px] rounded-[8px] border px-2.5 py-1 font-mono text-xs transition-colors cursor-pointer ${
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
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Run Locally Terminal */}
      <RuntimeRecipes
        model={model}
        quant={selectedQuant}
        hardware={hardware}
        prefs={prefs}
      />

      {/* Best For & Keep In Mind — exact 24px inset aligned to cards above & below */}
      <section
        aria-label="Strengths and trade-offs"
        className="editorial-card overflow-hidden rounded-2xl"
      >
        <div className="grid grid-cols-1 divide-y divide-[var(--border-hairline)] md:grid-cols-2 md:divide-x md:divide-y-0">
          <div className="space-y-4 p-5 sm:p-6">
            <h2 className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--forest)]">
              Best for
            </h2>
            <ul className="m-0 list-none space-y-3 pl-0 text-[13px] leading-[1.6] text-[var(--text-primary)]">
              {model.goodFor.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <Check size={14} className="mt-[3px] shrink-0 text-[var(--forest)]" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4 p-5 sm:p-6">
            <h2 className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ochre)]">
              Keep in mind
            </h2>
            <ul className="m-0 list-none space-y-3 pl-0 text-[13px] leading-[1.6] text-[var(--text-secondary)]">
              {model.tradeOffs.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <AlertCircle size={14} className="mt-[3px] shrink-0 text-[var(--ochre)]" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Benchmarks — calm, scannable, hairline-divided */}
      {bench ? (
        <section id="benchmarks" className="space-y-4 scroll-mt-20">
          <div className="space-y-1">
            <h2 className="m-0 font-display text-lg font-bold tracking-[-0.025em] text-[var(--text-primary)]">
              Capabilities &amp; benchmarks
            </h2>
            <p className="m-0 text-sm text-[var(--text-secondary)]">{bench.verdict}</p>
          </div>

          <div className="editorial-card rounded-2xl p-5 sm:p-6 space-y-6">
            <div className="space-y-3.5">
              {benchmarkDims.map((d) => (
                <div key={d.label}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-secondary)]">{d.label}</span>
                    <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                      {d.value}
                    </span>
                  </div>
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
                    role="progressbar"
                    aria-label={d.label}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={d.value}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${d.value}%`, backgroundColor: d.color }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {bench.highlights.length > 0 ? (
              <dl className="m-0 grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-5 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-[var(--border-hairline)]">
                {bench.highlights.map((h, idx) => (
                  <div
                    key={h.metric}
                    className={idx === 0 ? 'sm:pr-5' : idx === bench.highlights.length - 1 ? 'sm:pl-5' : 'sm:px-5'}
                  >
                    <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                      {h.metric}
                    </dt>
                    <dd className="m-0 mt-1 font-mono text-base font-semibold tabular-nums text-[var(--text-primary)]">
                      {h.value}
                    </dd>
                    <dd className="m-0 mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {h.note}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}

            {model.sourceCitations && model.sourceCitations.length > 0 ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--border-hairline)] pt-4 text-xs text-[var(--text-muted)]">
                <span className="font-mono text-[11px] uppercase tracking-[0.08em]">Sources</span>
                {model.sourceCitations.map((cite) => (
                  <a
                    key={`${cite.label}-${cite.url}`}
                    href={cite.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--text-secondary)] no-underline transition-colors hover:text-[var(--signal)]"
                  >
                    <span>{cite.label}</span>
                    <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                      ({cite.metric})
                    </span>
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Collapsible Deep Technical Reference (keeps page serene while preserving 100% of specs) */}
      <section aria-label="Technical reference" className="space-y-3">
        <details id="quantization-matrix" className="editorial-card group overflow-hidden rounded-2xl scroll-mt-20">
          <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-sm font-semibold text-[var(--text-primary)] [&::-webkit-details-marker]:hidden">
            <span>Quantization &amp; memory table ({model.quants.length} formats)</span>
            <ChevronDown
              size={15}
              className="shrink-0 text-[var(--text-muted)] transition-transform duration-200 group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>

          <div
            tabIndex={0}
            aria-label="Quantization and memory matrix"
            className="thin-scrollbar overflow-x-auto border-t border-[var(--border-hairline)]"
          >
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                  <th className="px-5 py-3">Format</th>
                  <th className="px-3 py-3">Disk</th>
                  <th className="px-3 py-3">Memory</th>
                  <th className="px-3 py-3">Est. Speed</th>
                  <th className="px-3 py-3">Fit</th>
                  <th className="px-5 py-3">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {model.quants.map((quant, i) => {
                  const ev = allQuantEvals[i];
                  const active = quant.format === selectedQuant.format;
                  return (
                    <tr
                      key={quant.format}
                      onClick={() => setSelectedFormat(quant.format)}
                      className={`cursor-pointer transition-colors ${
                        active
                          ? 'bg-[var(--signal)]/[0.06]'
                          : 'hover:bg-[var(--bg-subtle)]/55'
                      }`}
                    >
                      <td className="px-5 py-3 font-mono font-semibold text-[var(--text-primary)]">
                        {quant.format}
                        {quant.recommended ? (
                          <span className="ml-2 font-sans text-[11px] font-medium text-[var(--forest)]">
                            Recommended
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums text-[var(--text-secondary)]">
                        {formatCompactSize(quant.diskGb)}
                      </td>
                      <td className="px-3 py-3 font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatGb(ev.memory.totalNeededGb)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono tabular-nums text-[var(--text-secondary)]">
                        {ev.speedLabel}
                      </td>
                      <td className="px-3 py-3">
                        <FitBadge status={ev.status} size="xs" inline />
                      </td>
                      <td className="px-5 py-3 text-[var(--text-secondary)]">
                        {quant.qualityNote}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>

        <details className="editorial-card group overflow-hidden rounded-2xl">
          <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-sm font-semibold text-[var(--text-primary)] [&::-webkit-details-marker]:hidden">
            <span>Full specifications, architecture &amp; license</span>
            <ChevronDown
              size={15}
              className="shrink-0 text-[var(--text-muted)] transition-transform duration-200 group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>

          <div className="space-y-6 border-t border-[var(--border-hairline)] p-5 sm:p-6">
            <dl className="m-0 grid grid-cols-1 gap-x-8 gap-y-3 text-xs sm:grid-cols-2">
              <div className="flex justify-between gap-4 border-b border-[var(--border-hairline)] pb-2">
                <dt className="text-[var(--text-muted)]">Publisher</dt>
                <dd className="m-0 font-medium text-[var(--text-primary)]">{model.publisher}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[var(--border-hairline)] pb-2">
                <dt className="text-[var(--text-muted)]">Family</dt>
                <dd className="m-0 text-[var(--text-primary)]">{model.family}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[var(--border-hairline)] pb-2">
                <dt className="text-[var(--text-muted)]">Parameters</dt>
                <dd className="m-0 font-mono tabular-nums text-[var(--text-primary)]">
                  {formatParams(model.totalParamsB, model.activeParamsB, model.architecture)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[var(--border-hairline)] pb-2">
                <dt className="text-[var(--text-muted)]">Max Context</dt>
                <dd className="m-0 font-mono tabular-nums text-[var(--text-primary)]">
                  {isTokenModel ? formatContext(model.contextLength) : 'N/A'}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[var(--border-hairline)] pb-2 sm:col-span-2">
                <dt className="shrink-0 text-[var(--text-muted)]">Architecture</dt>
                <dd className="m-0 text-right text-[var(--text-primary)]">{model.architectureDetail}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[var(--border-hairline)] pb-2 sm:col-span-2">
                <dt className="shrink-0 text-[var(--text-muted)]">License</dt>
                <dd className="m-0 text-right text-[var(--text-primary)]">
                  {friendlyLicense.label} ({model.license})
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[var(--border-hairline)] pb-2 sm:col-span-2">
                <dt className="shrink-0 text-[var(--text-muted)]">Runtimes</dt>
                <dd className="m-0 text-right font-mono text-[var(--text-secondary)]">
                  {model.runtimes.map((rt) => RUNTIME_LABELS[rt]).join(' · ')}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[var(--border-hairline)] pb-2 sm:col-span-2">
                <dt className="shrink-0 text-[var(--text-muted)]">Weights</dt>
                <dd className="m-0 min-w-0 text-right">
                  <a
                    href={`https://huggingface.co/${model.runtimeSpec.hfRepo}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 break-all font-mono text-[11px] wiki-link"
                  >
                    <span>{model.runtimeSpec.hfRepo}</span>
                    <ExternalLink size={11} className="shrink-0" aria-hidden="true" />
                  </a>
                </dd>
              </div>
            </dl>

            {model.article.overview.length > 0 ? (
              <div className="max-w-[66ch] space-y-3 text-sm leading-[1.7] text-[var(--text-secondary)]">
                {model.article.overview.map((paragraph, idx) => (
                  <p key={idx} className="m-0">
                    {paragraph}
                  </p>
                ))}
              </div>
            ) : null}

            {model.commercialUse ? (
              <p className="m-0 text-xs leading-relaxed text-[var(--text-muted)]">
                {model.commercialUse}
              </p>
            ) : null}
          </div>
        </details>
      </section>

      {/* Related Models — generous 3-col cards with zero metadata collision */}
      {relatedModels.length > 0 ? (
        <section aria-label="Related models" className="space-y-4">
          <h2 className="m-0 font-display text-lg font-bold tracking-[-0.025em] text-[var(--text-primary)]">
            Related models
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {relatedModels.map((rel) => {
              const relPair = pairingMap[rel.slug];
              const relMeta = getModalityMeta(rel.modality);
              const accent = MODALITY_ACCENT[rel.modality];
              return (
                <a
                  key={rel.slug}
                  href={`#/model/${rel.slug}`}
                  className="editorial-card editorial-card-interactive group flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl p-5 no-underline hover:-translate-y-0.5"
                  style={{ borderTop: `2px solid ${accent}` }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                      <span className="truncate font-medium">
                        {rel.publisher} · {relMeta.shortLabel}
                      </span>
                      {relPair ? (
                        <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
                          {formatCompactSize(relPair.bestQuant.diskGb)}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="m-0 mt-2.5 font-display text-[17px] font-bold leading-[1.2] tracking-[-0.025em] text-[var(--text-primary)] transition-colors group-hover:text-[var(--signal)]">
                      {rel.name}
                    </h3>
                    <p className="m-0 mt-2 line-clamp-2 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
                      {getPlainModelPitch(rel)}
                    </p>
                  </div>
                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3.5 text-xs">
                    {relPair ? <FitBadge status={relPair.bestStatus} size="xs" inline /> : <span />}
                    <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--text-primary)] transition-colors group-hover:text-[var(--signal)]">
                      <span>Specs</span>
                      <ArrowRight size={12} aria-hidden="true" />
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      ) : null}
      </div>
    </div>
  );
}
