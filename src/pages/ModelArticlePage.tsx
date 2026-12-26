import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Gauge,
  Layers,
  Plus,
  Scale,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Terminal,
} from 'lucide-react';
import type { FitStatus } from '../types/hardware';
import type { ModelEntry } from '../types/model';
import { ALL_MODELS, getModelBySlug } from '../data/models';
import { useWiki } from '../context/WikiContext';
import { getModelBenchmarks } from '../data/modelBenchmarks';
import { formatCompactDownloads, getLiveSignalForModel } from '../lib/liveSignals';
import { evaluateQuantFit } from '../lib/pairing';
import {
  findFittingAlternatives,
  getFriendlyDownloadSize,
  getFriendlyFitSummary,
  getFriendlyLicense,
  getFriendlySpeedText,
  getOneLineRunCommand,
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

const QUANT_DOT_COLOR: Record<FitStatus, string> = {
  'runs-great': 'bg-[var(--forest)]',
  'tight-fit': 'bg-[var(--ochre)]',
  'partial-offload': 'bg-[var(--signal)]',
  'wont-fit': 'bg-[var(--plum)]',
};

function getHumanVerdict(
  status: FitStatus,
  tokPerSec: number,
  tokenModel: boolean,
  device: string
): string {
  switch (status) {
    case 'runs-great':
      return tokenModel && tokPerSec >= 35
        ? `Feels instant on your ${device}`
        : `Smooth everyday speed on your ${device}`;
    case 'tight-fit':
      return `Works on your ${device}, but it is a stretch`;
    case 'partial-offload':
      return 'Runs slowly — try a smaller model';
    case 'wont-fit':
      return `Too big for your ${device} — try a smaller model`;
  }
}

function getHumanVerdictSub(status: FitStatus): string {
  switch (status) {
    case 'runs-great':
      return 'It fits comfortably in your device memory, so you can just download it and start.';
    case 'tight-fit':
      return 'It fits, but with little room to spare. Close other heavy apps for the best experience.';
    case 'partial-offload':
      return 'Part of it spills over into slower memory, so answers will take a while.';
    case 'wont-fit':
      return 'This version needs more memory than your device has. See the smaller options below.';
  }
}

function InlineDarkCopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? 'Copied to clipboard' : 'Copy run command'}
      className={`inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-all duration-150 cursor-pointer ${
        copied
          ? 'border-[#3db893]/35 bg-[#3db893]/15 text-[#3db893]'
          : 'border-white/10 bg-white/[0.06] text-[#d8d3c9] hover:border-white/20 hover:bg-white/[0.12] hover:text-[#f4f1ea]'
      }`}
    >
      {copied ? (
        <>
          <Check size={11} aria-hidden="true" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy size={11} aria-hidden="true" />
          <span>Copy</span>
        </>
      )}
    </button>
  );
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
  const isTokenModelFlag = model.contextLength > 0;
  const [selectedFormat, setSelectedFormat] = useState<string>(
    pairing?.bestQuant.format ?? model.quants[0]?.format ?? ''
  );
  const [mobileInfoboxOpen, setMobileInfoboxOpen] = useState(false);
  const [tuningOpen, setTuningOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const shareTimerRef = useRef<number | null>(null);
  const tuningPanelId = useId();

  useEffect(() => {
    return () => {
      if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
    };
  }, []);

  const handleShare = async () => {
    const ok = await copyToClipboard(
      `${window.location.origin}${window.location.pathname}#/model/${model.slug}`
    );
    if (!ok) return;
    setShareCopied(true);
    if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
    shareTimerRef.current = window.setTimeout(() => setShareCopied(false), 2000);
  };

  // Sync default quant selection when switching models or hardware
  useEffect(() => {
    if (pairing?.bestQuant.format) {
      setSelectedFormat(pairing.bestQuant.format);
    }
  }, [model.slug, hardware.id, pairing?.bestQuant.format]);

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
        .filter((m): m is ModelEntry => Boolean(m)),
    [model.relatedSlugs]
  );

  const friendlyFit = useMemo(
    () => getFriendlyFitSummary(model, selectedEval, hardware),
    [model, selectedEval, hardware]
  );
  const friendlySpeed = useMemo(
    () => getFriendlySpeedText(selectedEval, model.modality),
    [selectedEval, model.modality]
  );
  const friendlyDownload = useMemo(
    () => getFriendlyDownloadSize(selectedQuant.diskGb),
    [selectedQuant.diskGb]
  );
  const friendlyLicense = useMemo(
    () => getFriendlyLicense(model.licenseCategory, model.license),
    [model.licenseCategory, model.license]
  );
  const humanVerdict = useMemo(
    () => getHumanVerdict(selectedEval.status, selectedEval.estimatedTokPerSec, isTokenModelFlag, hardware.shortName),
    [selectedEval.status, selectedEval.estimatedTokPerSec, isTokenModelFlag, hardware.shortName]
  );
  const humanVerdictSub = getHumanVerdictSub(selectedEval.status);
  const oneLineCmd = useMemo(
    () => getOneLineRunCommand(model, selectedQuant, hardware),
    [model, selectedQuant, hardware]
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

  const isComparing = compareSlugs.includes(model.slug);
  const isInStack = cartModelSlugs.includes(model.slug);
  const modMeta = getModalityMeta(model.modality);
  const isTokenModel = model.contextLength > 0;
  const availableContexts = useMemo(() => {
    const filtered = CONTEXT_OPTIONS.filter((c) => c.value <= model.contextLength);
    if (filtered.length > 0) return filtered;
    if (model.contextLength > 0) {
      return [{ value: model.contextLength, label: formatContext(model.contextLength) }];
    }
    return [];
  }, [model.contextLength]);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const tocItems = [
    { id: 'what-this-gives-you', label: 'Overview' },
    { id: 'on-your-hardware', label: 'Your Device' },
    { id: 'install-and-run', label: 'Run Locally' },
    { id: 'benchmarks', label: 'Benchmarks' },
    { id: 'quantization-matrix', label: 'Quantizations' },
  ];

  const tuningSummary = isTokenModel
    ? `${selectedQuant.format} · ${formatContext(selectedEval.memory.effectiveContext)} · ${prefs.kvCacheQuant.toUpperCase()} KV`
    : `${selectedQuant.format} · ${formatGb(selectedQuant.diskGb)}`;

  const infoboxContent = (
    <div className="wiki-surface rounded-2xl text-xs">
      <div className="rounded-t-2xl border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-4 py-4">
        <p className="m-0 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
          Specifications
        </p>
        <h2 className="mt-1 font-display text-lg font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
          {model.name}
        </h2>
      </div>

      <dl className="divide-y divide-[var(--border-hairline)]">
        <div className="grid grid-cols-[108px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">Publisher</dt>
          <dd className="font-medium text-[var(--text-primary)]">{model.publisher}</dd>
        </div>
        <div className="grid grid-cols-[108px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">Family</dt>
          <dd className="text-[var(--text-primary)]">{model.family}</dd>
        </div>
        <div className="grid grid-cols-[108px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">Released</dt>
          <dd className="font-mono tabular-nums text-[var(--text-primary)]">{model.releaseDate}</dd>
        </div>
        <div className="grid grid-cols-[108px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">Modality</dt>
          <dd className="text-[var(--text-primary)]">
            <a href={`#/library?modality=${model.modality}`} className="wiki-link font-medium">
              {modMeta.label}
            </a>
            {model.secondaryModalities && model.secondaryModalities.length > 0 ? (
              <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                Also: {model.secondaryModalities.map((m) => getModalityMeta(m).shortLabel).join(', ')}
              </div>
            ) : null}
          </dd>
        </div>
        <div className="grid grid-cols-[108px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">
            <TermHint
              termSlug={model.architecture === 'moe' ? 'moe' : 'architecture'}
              label="Architecture"
            />
          </dt>
          <dd className="text-[var(--text-primary)]">{model.architectureDetail}</dd>
        </div>
        <div className="grid grid-cols-[108px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">Total Params</dt>
          <dd className="font-mono tabular-nums text-[var(--text-primary)]">
            {formatParams(model.totalParamsB)}
          </dd>
        </div>
        <div className="grid grid-cols-[108px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">
            {model.architecture === 'moe' ? (
              <TermHint termSlug="moe" label="Active Params" />
            ) : (
              'Active Params'
            )}
          </dt>
          <dd className="font-mono tabular-nums text-[var(--text-primary)]">
            {formatParams(model.activeParamsB)}
            {model.architecture === 'moe' ? ' (MoE)' : ' (Dense)'}
          </dd>
        </div>
        <div className="grid grid-cols-[108px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">
            <TermHint termSlug="context-length" label="Max Context" />
          </dt>
          <dd className="font-mono tabular-nums text-[var(--text-primary)]">
            {isTokenModel
              ? `${model.contextLength.toLocaleString()} (${formatContext(model.contextLength)})`
              : 'N/A'}
          </dd>
        </div>
        {model.kvCacheGbPer8k > 0 ? (
          <div className="grid grid-cols-[108px_1fr] gap-2 px-4 py-2">
            <dt className="font-medium text-[var(--text-muted)]">
              <TermHint termSlug="kv-cache" label="KV Cache / 8K" />
            </dt>
            <dd className="font-mono tabular-nums text-[var(--text-primary)]">
              ~{formatGb(model.kvCacheGbPer8k)} (FP16)
            </dd>
          </div>
        ) : null}
        <div className="grid grid-cols-[108px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">License</dt>
          <dd className="font-mono text-[var(--text-primary)]">{model.license}</dd>
        </div>
        <div className="grid grid-cols-[108px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">Commercial</dt>
          <dd className="leading-relaxed text-[var(--text-secondary)]">{model.commercialUse}</dd>
        </div>
        <div className="grid grid-cols-[108px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">Weights</dt>
          <dd className="min-w-0">
            <a
              href={`https://huggingface.co/${model.runtimeSpec.hfRepo}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-1 break-all font-mono text-[11px] wiki-link"
            >
              <span>{model.runtimeSpec.hfRepo}</span>
              <ExternalLink size={11} className="shrink-0" aria-hidden="true" />
            </a>
          </dd>
        </div>
        <div className="space-y-2 px-4 py-3">
          <dt className="font-medium text-[var(--text-muted)]">Runtimes</dt>
          <dd className="flex flex-wrap gap-2">
            {model.runtimes.map((rt) => (
              <span
                key={rt}
                className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 font-mono text-[11px] text-[var(--text-secondary)]"
              >
                {RUNTIME_LABELS[rt]}
              </span>
            ))}
          </dd>
        </div>
        {model.tags.length > 0 ? (
          <div className="space-y-2 px-4 py-3">
            <dt className="flex items-center gap-1 font-medium text-[var(--text-muted)]">
              <Tag size={11} aria-hidden="true" />
              <span>Tags</span>
            </dt>
            <dd className="flex flex-wrap gap-2">
              {model.tags.map((tag) => (
                <a
                  key={tag}
                  href={`#/library?tag=${encodeURIComponent(tag)}`}
                  className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 py-1 font-mono text-[11px] text-[var(--link-wiki)] no-underline transition-colors hover:border-[var(--link-wiki)]"
                >
                  #{tag}
                </a>
              ))}
            </dd>
          </div>
        ) : null}
      </dl>

      <div className="flex flex-col gap-2 rounded-b-2xl border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-4">
        <button
          type="button"
          onClick={() => toggleCart(model.slug)}
          aria-pressed={isInStack}
          className={`inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-all duration-150 cursor-pointer ${
            isInStack
              ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-2xs'
              : 'border-[var(--text-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-surface)]'
          }`}
        >
          {isInStack ? (
            <>
              <Check size={14} aria-hidden="true" />
              <span>In Stack ({cartModelSlugs.length})</span>
            </>
          ) : (
            <>
              <Layers size={14} aria-hidden="true" />
              <span>+ Add to Stack</span>
            </>
          )}
        </button>
        {isInStack ? (
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="text-center text-xs font-medium wiki-link cursor-pointer bg-transparent border-0 p-0"
          >
            Open stack cart &amp; setup script →
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => toggleCompare(model.slug)}
          className={`inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-all duration-150 cursor-pointer ${
            isComparing
              ? 'ow-btn-primary'
              : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--text-primary)]/40 hover:bg-[var(--bg-page)]'
          }`}
        >
          {isComparing ? (
            <>
              <Check size={14} aria-hidden="true" />
              <span>In Comparison ({compareSlugs.length}/4)</span>
            </>
          ) : (
            <>
              <Plus size={14} aria-hidden="true" />
              <span>Add to Compare</span>
            </>
          )}
        </button>
        {isComparing ? (
          <a href="#/compare" className="text-center text-xs font-medium wiki-link">
            Open side-by-side comparison →
          </a>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-12">
      {/* Crisp 2026 Breadcrumb: Library › Modality › Model */}
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex min-w-0 flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]"
      >
        <a href="#/library" className="wiki-link shrink-0 font-medium">
          Library
        </a>
        <ChevronRight size={13} className="shrink-0 opacity-60" aria-hidden="true" />
        <a
          href={`#/library?modality=${model.modality}`}
          className="wiki-link shrink-0 font-medium"
        >
          {modMeta.label}
        </a>
        <ChevronRight size={13} className="shrink-0 opacity-60" aria-hidden="true" />
        <span className="truncate font-medium text-[var(--text-primary)]">{model.name}</span>
      </nav>

      {/* Main 2-Column Product-Doc Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px] lg:gap-8 lg:items-start">
        {/* Left: Editorial Article */}
        <article className="min-w-0 space-y-8">
          {/* Article Title Header */}
          <header className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="font-medium text-[var(--ultra)]">{model.publisher}</span>
              <span aria-hidden="true" className="opacity-40">
                ·
              </span>
              <span className="font-mono tabular-nums">{model.releaseDate}</span>
              <span aria-hidden="true" className="opacity-40">
                ·
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
                {friendlyLicense.label}
              </span>
            </div>

            <h1 className="editorial-headline m-0 font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[2.65rem]">
              {model.name}
            </h1>

            <p className="m-0 max-w-2xl text-[15px] leading-relaxed text-[var(--text-secondary)] sm:text-base">
              {model.subtitle}
            </p>

            {/* Primary header actions */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => toggleCart(model.slug)}
                aria-pressed={isInStack}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  isInStack
                    ? 'border-[var(--forest)]/40 bg-[var(--forest)]/10 text-[var(--forest)]'
                    : 'ow-btn-primary'
                }`}
              >
                {isInStack ? (
                  <>
                    <Check size={13} aria-hidden="true" />
                    <span>In Stack</span>
                  </>
                ) : (
                  <>
                    <Layers size={13} aria-hidden="true" />
                    <span>+ Add to Stack</span>
                  </>
                )}
              </button>

              {isInStack ? (
                <button
                  type="button"
                  onClick={() => setCartDrawerOpen(true)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--link-wiki)] hover:text-[var(--link-wiki)] cursor-pointer"
                >
                  <span>Open Stack Cart</span>
                  <ArrowRight size={12} aria-hidden="true" />
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => toggleCompare(model.slug)}
                aria-pressed={isComparing}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  isComparing
                    ? 'border-[var(--link-wiki)] bg-[var(--link-wiki)]/10 text-[var(--link-wiki)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                }`}
              >
                {isComparing ? (
                  <>
                    <Check size={13} aria-hidden="true" />
                    <span>Comparing</span>
                  </>
                ) : (
                  <>
                    <Plus size={13} aria-hidden="true" />
                    <span>Compare</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleShare}
                aria-label="Copy link to this model"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {shareCopied ? (
                  <>
                    <Check size={13} className="text-[var(--forest)]" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 size={13} aria-hidden="true" />
                    <span>Share</span>
                  </>
                )}
              </button>
            </div>

            {/* Clean jump-to pill bar */}
            <nav
              aria-label="Article contents"
              className="thin-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1 pt-2"
            >
              {tocItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className="min-h-[36px] sm:min-h-[32px] shrink-0 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </header>

          {/* What this gives you: value first */}
          <section
            id="what-this-gives-you"
            className="wiki-surface rounded-2xl p-4 sm:p-6 space-y-4 scroll-mt-20"
          >
            <div className="space-y-2">
              <p className="m-0 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ultra)]">
                What this gives you
              </p>
              <p className="m-0 max-w-2xl font-display text-xl font-semibold leading-snug tracking-[-0.015em] text-[var(--text-primary)] sm:text-2xl">
                {model.summary}
              </p>
            </div>
            {model.goodFor.length > 0 ? (
              <div className="space-y-2">
                <h2 className="m-0 font-sans text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                  What you can do with it
                </h2>
                <ul className="m-0 grid list-none grid-cols-1 gap-2 pl-0 sm:grid-cols-2">
                  {model.goodFor.slice(0, 4).map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 px-3 py-3 text-[13px] leading-relaxed text-[var(--text-primary)]"
                    >
                      <CheckCircle2
                        size={14}
                        className="mt-0.5 shrink-0 text-[var(--forest)]"
                        aria-hidden="true"
                      />
                      <span className="min-w-0">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          {/* High-Clarity Hardware Fit Hero Card */}
          <section
            id="on-your-hardware"
            className="wiki-surface relative rounded-2xl scroll-mt-20"
          >
            {/* Subtle top status hairline accent */}
            <div className="overflow-hidden rounded-t-2xl" aria-hidden="true">
              <div
                className="h-[3px] w-full"
                style={{ backgroundColor: STATUS_TOP_COLOR[selectedEval.status] }}
              />
            </div>

            <div className="space-y-6 p-4 sm:p-6">
              {/* Device header bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--link-wiki)]">
                    <Cpu size={14} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="m-0 text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                      Hardware fit
                    </p>
                    <p className="m-0 truncate text-xs font-semibold text-[var(--text-primary)]">
                      {hardware.shortName}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setHardwareModalOpen(true)}
                  className="min-h-[36px] rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-page)] cursor-pointer"
                >
                  Change device
                </button>
              </div>

              {/* Human-first verdict */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <FitBadge
                    status={selectedEval.status}
                    size="md"
                    detail={selectedQuant.format}
                  />
                  {selectedQuant.format === pairing?.bestQuant.format ? (
                    <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
                      Best match
                    </span>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <h2 className="m-0 font-display text-2xl font-semibold leading-tight tracking-[-0.02em] text-[var(--text-primary)] sm:text-[1.65rem]">
                    {humanVerdict}
                  </h2>
                  <p className="m-0 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
                    {humanVerdictSub}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                  <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 px-3 py-1.5 font-medium tabular-nums text-[var(--text-primary)]">
                    <Download size={13} className="shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
                    <span>{friendlyDownload}</span>
                  </span>
                  {(() => {
                    const sig = getLiveSignalForModel(model.runtimeSpec.hfRepo);
                    if (!sig || sig.downloads <= 0) return null;
                    return (
                      <a
                        href={`https://huggingface.co/${model.runtimeSpec.hfRepo}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-full border border-[var(--forest)]/30 bg-[var(--forest)]/[0.06] px-3 py-1.5 font-mono text-[11px] font-medium tabular-nums text-[var(--forest)] no-underline hover:underline"
                      >
                        <span>{formatCompactDownloads(sig.downloads)} HF pulls</span>
                        {sig.likes > 0 ? <span>· {formatCompactDownloads(sig.likes)} likes</span> : null}
                      </a>
                    );
                  })()}
                </div>
                {model.deprecatedNote ? (
                  <p className="m-0 rounded-lg border border-[var(--plum)]/35 bg-[var(--plum)]/[0.07] px-3 py-2 text-xs font-medium text-[var(--plum)]">
                    {model.deprecatedNote}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => toggleCart(model.slug)}
                    aria-pressed={isInStack}
                    className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      isInStack
                        ? 'border-[var(--forest)]/40 bg-[var(--forest)]/10 text-[var(--forest)]'
                        : 'ow-btn-primary'
                    }`}
                  >
                    {isInStack ? (
                      <>
                        <Check size={13} aria-hidden="true" />
                        <span>In Stack</span>
                      </>
                    ) : (
                      <>
                        <Layers size={13} aria-hidden="true" />
                        <span>+ Add to Stack</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('install-and-run')}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--link-wiki)] hover:text-[var(--link-wiki)] cursor-pointer"
                  >
                    <Terminal size={13} aria-hidden="true" />
                    <span>Run Locally</span>
                  </button>
                </div>
              </div>


              {/* Smart Fitting Alternatives when too big or spilling to RAM */}
              {showAlternatives && fittingAlternatives.length > 0 ? (
                <div className="space-y-3 rounded-xl border border-[var(--link-wiki)]/25 bg-[var(--link-wiki)]/[0.04] p-4">
                  <div className="flex items-center gap-2">
                    <Sparkles size={14} className="shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
                    <h3 className="m-0 font-sans text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-primary)]">
                      Better fits for your {hardware.shortName}
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {fittingAlternatives.map(({ model: alt, pairing: altPairing }) => (
                      <a
                        key={alt.slug}
                        href={`#/model/${alt.slug}`}
                        className="group flex min-w-0 flex-col justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 no-underline transition-all duration-150 hover:border-[var(--link-wiki)]/50 hover:shadow-xs"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-display text-sm font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--link-wiki)]">
                              {alt.name}
                            </span>
                            <FitBadge status={altPairing.bestStatus} size="xs" />
                          </div>
                          <p className="m-0 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                            {formatParams(alt.totalParamsB, alt.activeParamsB, alt.architecture)} ·{' '}
                            {getFriendlyDownloadSize(altPairing.bestQuant.diskGb)}
                          </p>
                        </div>
                        <p className="m-0 text-[11px] font-medium text-[var(--text-secondary)]">
                          {getFriendlySpeedText(altPairing.bestQuant, alt.modality)}
                        </p>
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}


              {/* Power-user facts, collapsed by default */}
              <details className="group rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40">
                <summary className="flex min-h-[40px] cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-[var(--text-primary)] [&::-webkit-details-marker]:hidden">
                  <span className="inline-flex items-center gap-2">
                    <Gauge size={13} className="text-[var(--text-muted)]" aria-hidden="true" />
                    <span>See exact memory math &amp; technical specs</span>
                  </span>
                  <ChevronDown
                    size={15}
                    className="shrink-0 text-[var(--text-muted)] transition-transform duration-200 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="space-y-6 border-t border-[var(--border-hairline)] p-4">
                  <div className="space-y-1">
                    <p className="m-0 text-sm font-semibold text-[var(--text-primary)]">{friendlyFit.headline}</p>
                    <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)]">{friendlyFit.subtext}</p>
                    <p className="m-0 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                      {selectedEval.speedLabel} · {friendlySpeed}
                    </p>
                  </div>
                {/* Instant 1-line dark run bar when model fits */}
                {selectedEval.status === 'runs-great' || selectedEval.status === 'tight-fit' ? (
                  <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#111110] px-3 py-2 text-[#f4f1ea] shadow-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <Terminal size={13} className="shrink-0 text-[#3db893]" aria-hidden="true" />
                      <span className="hidden shrink-0 font-mono text-[11px] text-[#8f8a81] sm:inline">
                        {oneLineCmd.runtimeLabel}
                      </span>
                      <code className="thin-scrollbar min-w-0 overflow-x-auto whitespace-nowrap font-mono text-xs text-[#f4f1ea]">
                        {oneLineCmd.command}
                      </code>
                    </div>
                    <InlineDarkCopyButton text={oneLineCmd.command} />
                  </div>
                ) : null}

              {/* Tactile Memory Gauge */}
              <div className="border-t border-[var(--border-hairline)] pt-4">
                <MemoryBar
                  memory={selectedEval.memory}
                  unifiedMemory={hardware.unifiedMemory}
                  isCpuOnly={hardware.backend === 'cpu'}
                />
              </div>

              {/* Clean collapsible "Tune quantization & context" disclosure */}
              <div className="border-t border-[var(--border-hairline)] pt-3">
                <button
                  type="button"
                  onClick={() => setTuningOpen((prev) => !prev)}
                  aria-expanded={tuningOpen}
                  aria-controls={tuningPanelId}
                  className="flex min-h-[36px] w-full flex-wrap items-center justify-between gap-2 rounded-xl px-2 py-2 text-left transition-colors hover:bg-[var(--bg-subtle)]/70 cursor-pointer bg-transparent border-0"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                    <SlidersHorizontal size={13} className="text-[var(--text-muted)]" aria-hidden="true" />
                    <span>Tune quantization &amp; context</span>
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                      {tuningSummary}
                    </span>
                    <ChevronDown
                      size={15}
                      className={`text-[var(--text-muted)] transition-transform duration-200 ${
                        tuningOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                {tuningOpen ? (
                  <div
                    id={tuningPanelId}
                    className="mt-3 space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-4"
                  >
                    {/* Quantization Tier Pill Selector */}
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
                              className={`inline-flex min-h-[32px] items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-xs transition-all duration-150 cursor-pointer ${
                                active
                                  ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-2xs'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${QUANT_DOT_COLOR[qe.status]}`}
                                aria-hidden="true"
                              />
                              <span>{qe.format}</span>
                              <span
                                className={`text-[11px] tabular-nums ${
                                  active ? 'opacity-75' : 'text-[var(--text-muted)]'
                                }`}
                              >
                                {formatGb(qe.vramGb)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Context & KV Quant Controls (for token models) */}
                    {isTokenModel ? (
                      <div className="grid gap-4 border-t border-[var(--border-hairline)] pt-3 sm:grid-cols-2">
                        <div className="space-y-2">
                          <span className="flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)]">
                            <TermHint
                              termSlug="context-length"
                              label={`Context window (max ${formatContext(model.contextLength)})`}
                            />
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {availableContexts.map((opt) => {
                              const active = selectedEval.memory.effectiveContext === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => updatePrefs({ contextLength: opt.value })}
                                  className={`min-h-[32px] rounded-full border px-3 py-1 font-mono text-xs tabular-nums transition-all duration-150 cursor-pointer ${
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
                          <div className="flex flex-wrap gap-2">
                            {KV_OPTIONS.map((opt) => {
                              const active = prefs.kvCacheQuant === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => updatePrefs({ kvCacheQuant: opt.value })}
                                  title={opt.hint}
                                  className={`min-h-[32px] rounded-full border px-3 py-1 font-mono text-xs transition-all duration-150 cursor-pointer ${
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
              </details>
            </div>
          </section>

          {/* Mobile Collapsible Specifications Infobox */}
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setMobileInfoboxOpen((v) => !v)}
              aria-expanded={mobileInfoboxOpen}
              className="wiki-surface flex min-h-[44px] w-full items-center justify-between rounded-2xl px-4 py-3 text-left text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              <span>Model Specifications</span>
              <ChevronDown
                size={16}
                className={`text-[var(--text-muted)] transition-transform duration-200 ${
                  mobileInfoboxOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
            {mobileInfoboxOpen ? <div className="mt-3">{infoboxContent}</div> : null}
          </div>

          {/* Dynamic macOS-Style Terminal Install & Run Recipes */}
          <RuntimeRecipes
            model={model}
            quant={selectedQuant}
            hardware={hardware}
            prefs={prefs}
          />

          {/* Overview & Architecture */}
          <section id="overview" className="space-y-3 scroll-mt-20">
            <h2 className="border-b border-[var(--border-hairline)] pb-2 font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              Overview &amp; Architecture
            </h2>
            <div className="max-w-[68ch] space-y-4 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
              {model.article.overview.map((paragraph, idx) => (
                <p
                  key={idx}
                  className={`m-0 ${idx === 0 ? 'text-[var(--text-primary)]' : ''}`}
                >
                  {paragraph}
                </p>
              ))}
            </div>
          </section>

          {/* What It's Actually Good For vs Trade-Offs */}
          <section id="what-its-good-for" className="space-y-3 scroll-mt-20">
            <h2 className="border-b border-[var(--border-hairline)] pb-2 font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              What It&apos;s Actually Good For
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-6">
              <div className="wiki-surface space-y-3 rounded-2xl p-6">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--forest)]/10 text-[var(--forest)]">
                    <CheckCircle2 size={15} aria-hidden="true" />
                  </span>
                  <h3 className="m-0 font-display text-sm font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                    Real-World Strengths
                  </h3>
                </div>
                <ul className="m-0 space-y-2 pl-0 text-[13px] leading-relaxed text-[var(--text-secondary)] list-none">
                  {model.goodFor.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--forest)]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="wiki-surface space-y-3 rounded-2xl p-6">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--ochre)]/10 text-[var(--ochre)]">
                    <AlertCircle size={15} aria-hidden="true" />
                  </span>
                  <h3 className="m-0 font-display text-sm font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                    Honest Trade-Offs
                  </h3>
                </div>
                <ul className="m-0 space-y-2 pl-0 text-[13px] leading-relaxed text-[var(--text-secondary)] list-none">
                  {model.tradeOffs.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ochre)]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* Quantization & Memory Matrix */}
          <section id="quantization-matrix" className="space-y-3 scroll-mt-20">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] pb-2">
              <h2 className="flex flex-wrap items-center gap-2 font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                <span>Quantization Matrix</span>
                <TermHint termSlug="quantization" className="font-sans text-xs font-normal" />
              </h2>
              <span className="text-xs text-[var(--text-muted)]">
                Select a row to preview fit &amp; commands
              </span>
            </div>

            <div className="wiki-surface overflow-hidden rounded-2xl">
              <div
                tabIndex={0}
                aria-label="Quantization and memory matrix"
                className="thin-scrollbar overflow-x-auto"
              >
                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                      <th className="px-4 py-3">Format</th>
                      <th className="px-3 py-3">Bits</th>
                      <th className="px-3 py-3">Disk</th>
                      <th className="px-3 py-3">Total Needed</th>
                      <th className="px-3 py-3">Est. Speed</th>
                      <th className="px-3 py-3">Fit ({hardware.shortName})</th>
                      <th className="px-4 py-3">Quality Note</th>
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
                          className={`cursor-pointer transition-colors duration-150 ${
                            active
                              ? 'bg-[var(--link-wiki)]/[0.07]'
                              : 'hover:bg-[var(--bg-subtle)]/65'
                          }`}
                        >
                          <td className="px-4 py-3 font-mono font-semibold text-[var(--text-primary)]">
                            <div className="flex items-center gap-2">
                              <span
                                className={`h-1.5 w-1.5 rounded-full transition-opacity ${
                                  active ? 'bg-[var(--link-wiki)] opacity-100' : 'opacity-0'
                                }`}
                                aria-hidden="true"
                              />
                              <span>{quant.format}</span>
                              {quant.recommended ? (
                                <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-sans text-[11px] font-medium text-[var(--text-secondary)]">
                                  Rec
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-3 py-3 font-mono tabular-nums text-[var(--text-secondary)]">
                            {quant.bitsPerWeight}
                          </td>
                          <td className="px-3 py-3 font-mono tabular-nums text-[var(--text-secondary)]">
                            {formatGb(quant.diskGb)}
                          </td>
                          <td className="px-3 py-3 font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                            {formatGb(ev.memory.totalNeededGb)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 font-mono tabular-nums text-[var(--text-secondary)]">
                            {ev.speedLabel}
                          </td>
                          <td className="px-3 py-3">
                            <FitBadge status={ev.status} size="xs" />
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)]">
                            {quant.qualityNote}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Benchmarks & Positioning */}
          <section id="benchmarks" className="space-y-3 scroll-mt-20">
            <h2 className="border-b border-[var(--border-hairline)] pb-2 font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              Benchmarks &amp; Positioning
            </h2>
            {(() => {
              const bench = getModelBenchmarks(model.slug);
              if (!bench) return null;
              const dims = [
                { label: 'General Quality', value: bench.scores.generalQuality, color: 'var(--ultra)' },
                { label: 'Coding', value: bench.scores.coding, color: 'var(--forest)' },
                { label: 'Reasoning', value: bench.scores.reasoning, color: 'var(--ochre)' },
                { label: 'Multimodal / Creative', value: bench.scores.multimodalOrCreative, color: 'var(--plum)' },
                { label: 'Efficiency', value: bench.scores.efficiency, color: 'var(--signal)' },
              ].filter((d): d is { label: string; value: number; color: string } => d.value !== null);
              return (
                <div className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
                  <h3 className="m-0 font-display text-base font-semibold text-[var(--text-primary)]">
                    How capable is it?
                  </h3>
                  <p className="m-0 text-sm text-[var(--text-secondary)]">{bench.verdict}</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {model.goodFor[0] ? (
                      <div className="rounded-xl border border-[var(--forest)]/30 bg-[var(--forest)]/[0.06] p-3">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--forest)]">
                          Best for
                        </div>
                        <div className="mt-1 text-xs leading-snug text-[var(--text-primary)]">
                          {model.goodFor[0]}
                        </div>
                      </div>
                    ) : null}
                    {model.tradeOffs[0] ? (
                      <div className="rounded-xl border border-[var(--ochre)]/35 bg-[var(--ochre)]/[0.07] p-3">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ochre)]">
                          Keep in mind
                        </div>
                        <div className="mt-1 text-xs leading-snug text-[var(--text-primary)]">
                          {model.tradeOffs[0]}
                        </div>
                      </div>
                    ) : null}
                  </div>
                  <div className="space-y-3">
                    {dims.map((d) => (
                      <div key={d.label}>
                        <div className="mb-1 flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
                          <span>{d.label}</span>
                          <span className="font-mono tabular-nums text-[var(--text-primary)]">{d.value}</span>
                        </div>
                        <div
                          className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
                          role="progressbar"
                          aria-label={d.label}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={d.value}
                        >
                          <div
                            className="h-full rounded-full transition-[width] duration-700 ease-out"
                            style={{ width: `${d.value}%`, backgroundColor: d.color }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    {bench.highlights.map((h) => (
                      <div
                        key={h.metric}
                        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3"
                      >
                        <div className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                          {h.metric}
                        </div>
                        <div className="mt-1 font-mono text-base font-semibold tabular-nums text-[var(--text-primary)]">
                          {h.value}
                        </div>
                        <div className="mt-1 text-xs leading-snug text-[var(--text-secondary)]">{h.note}</div>
                      </div>
                    ))}
                  </div>
                  {model.sourceCitations && model.sourceCitations.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3 text-[11px]">
                      <span className="font-mono uppercase tracking-wider text-[var(--text-muted)]">
                        Verified open sources:
                      </span>
                      {model.sourceCitations.map((cite) => (
                        <a
                          key={`${cite.label}-${cite.url}`}
                          href={cite.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1 font-medium text-[var(--text-primary)] no-underline hover:border-[var(--ultra)] hover:text-[var(--ultra)]"
                        >
                          <span>{cite.label}</span>
                          <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">· {cite.metric}</span>
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })()}
            <div className="max-w-[68ch] space-y-4 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
              {model.article.benchmarksAndPositioning.map((paragraph, idx) => (
                <p key={idx} className="m-0">
                  {paragraph}
                </p>
              ))}
            </div>
          </section>

          {/* Deployment & Licensing Notes */}
          <section id="deployment" className="space-y-4 scroll-mt-20">
            <h2 className="border-b border-[var(--border-hairline)] pb-2 font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              Deployment &amp; Licensing
            </h2>
            <div className="max-w-[68ch] space-y-4 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
              {model.article.deploymentNotes.map((paragraph, idx) => (
                <p key={idx} className="m-0">
                  {paragraph}
                </p>
              ))}
            </div>
            <div className="wiki-surface flex items-start gap-3 rounded-2xl p-4 sm:p-6 text-xs">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--link-wiki)]/10 text-[var(--link-wiki)]">
                <Scale size={15} aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="m-0 text-sm font-semibold text-[var(--text-primary)]">
                    {friendlyLicense.label}
                  </p>
                  <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 font-mono text-[11px] text-[var(--text-secondary)]">
                    {model.license}
                  </span>
                </div>
                <p className="m-0 leading-relaxed text-[var(--text-secondary)]">
                  {friendlyLicense.detail}
                </p>
                <p className="m-0 leading-relaxed text-[var(--text-muted)]">
                  {model.commercialUse}
                </p>
              </div>
            </div>
          </section>

          {/* Related Models */}
          {relatedModels.length > 0 ? (
            <section id="related-models" className="space-y-3 scroll-mt-20">
              <h2 className="border-b border-[var(--border-hairline)] pb-2 font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Related Models
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:gap-6">
                {relatedModels.map((rel) => {
                  const relPair = pairingMap[rel.slug];
                  return (
                    <a
                      key={rel.slug}
                      href={`#/model/${rel.slug}`}
                      className="editorial-card editorial-card-interactive group flex flex-col justify-between rounded-2xl p-4 no-underline"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-display text-base font-semibold leading-snug tracking-[-0.015em] text-[var(--text-primary)] transition-colors group-hover:text-[var(--link-wiki)]">
                            {rel.name}
                          </span>
                          {relPair ? <FitBadge status={relPair.bestStatus} size="xs" /> : null}
                        </div>
                        <p className="m-0 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                          {rel.publisher} ·{' '}
                          {formatParams(rel.totalParamsB, rel.activeParamsB, rel.architecture)}
                        </p>
                        <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)] line-clamp-2">
                          {rel.summary}
                        </p>
                      </div>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--link-wiki)]">
                        <span>Read deep dive</span>
                        <ArrowRight
                          size={12}
                          className="transition-transform duration-150 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </a>
                  );
                })}
              </div>
            </section>
          ) : null}
        </article>

        {/* Right: Sticky Desktop Model Infobox */}
        <aside className="hidden lg:block lg:sticky lg:top-20">{infoboxContent}</aside>
      </div>
    </div>
  );
}
