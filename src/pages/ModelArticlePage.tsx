import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Download,
  ExternalLink,
  Gauge,
  Plus,
  Scale,
  Sparkles,
  Tag,
  Terminal,
} from 'lucide-react';
import type { ModelEntry } from '../types/model';
import { ALL_MODELS, getModelBySlug } from '../data/models';
import { useWiki } from '../context/WikiContext';
import { evaluateQuantFit } from '../lib/pairing';
import {
  findFittingAlternatives,
  getFriendlyDownloadSize,
  getFriendlyFitSummary,
  getFriendlyLicense,
  getFriendlySpeedText,
  getOneLineRunCommand,
} from '../lib/plainEnglish';
import { CopyButton } from '../components/CopyButton';
import { FitBadge } from '../components/FitBadge';
import { MemoryBar } from '../components/MemoryBar';
import { RuntimeRecipes } from '../components/RuntimeRecipes';
import { TermHint } from '../components/TermHint';
import {
  CONTEXT_OPTIONS,
  KV_OPTIONS,
  RUNTIME_LABELS,
  formatContext,
  formatGb,
  formatParams,
  getModalityMeta,
} from '../components/formatters';

interface ModelArticlePageProps {
  model: ModelEntry;
}

export function ModelArticlePage({ model }: ModelArticlePageProps) {
  const {
    hardware,
    prefs,
    updatePrefs,
    pairingMap,
    compareSlugs,
    toggleCompare,
    setHardwareModalOpen,
  } = useWiki();

  const pairing = pairingMap[model.slug];
  const [selectedFormat, setSelectedFormat] = useState<string>(
    pairing?.bestQuant.format ?? model.quants[0]?.format ?? ''
  );
  const [mobileInfoboxOpen, setMobileInfoboxOpen] = useState(false);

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
    { id: 'on-your-hardware', label: 'Hardware Pairing' },
    { id: 'install-and-run', label: 'Install & Run' },
    { id: 'overview', label: 'Overview' },
    { id: 'what-its-good-for', label: "What It's Good For" },
    { id: 'quantization-matrix', label: 'Quantization Matrix' },
    { id: 'benchmarks', label: 'Benchmarks' },
    { id: 'deployment', label: 'Deployment & Licensing' },
    ...(relatedModels.length > 0 ? [{ id: 'related-models', label: 'Related Models' }] : []),
  ];

  const infoboxContent = (
    <div className="wiki-surface overflow-hidden rounded-lg text-xs">
      <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3">
        <p className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
          Model Infobox
        </p>
        <h2 className="mt-0.5 font-serif text-lg font-semibold text-[var(--text-primary)]">
          {model.name}
        </h2>
      </div>

      <dl className="divide-y divide-[var(--border-hairline)]">
        <div className="grid grid-cols-[110px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">Publisher</dt>
          <dd className="text-[var(--text-primary)] font-medium">{model.publisher}</dd>
        </div>
        <div className="grid grid-cols-[110px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">Family</dt>
          <dd className="text-[var(--text-primary)]">{model.family}</dd>
        </div>
        <div className="grid grid-cols-[110px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">Released</dt>
          <dd className="font-mono tabular-nums text-[var(--text-primary)]">{model.releaseDate}</dd>
        </div>
        <div className="grid grid-cols-[110px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">Modality</dt>
          <dd className="text-[var(--text-primary)]">
            <a href={`#/?modality=${model.modality}`} className="wiki-link font-medium">
              {modMeta.label}
            </a>
            {model.secondaryModalities && model.secondaryModalities.length > 0 ? (
              <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                Also: {model.secondaryModalities.map((m) => getModalityMeta(m).shortLabel).join(', ')}
              </div>
            ) : null}
          </dd>
        </div>
        <div className="grid grid-cols-[110px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">
            <TermHint
              termSlug={model.architecture === 'moe' ? 'moe' : 'architecture'}
              label="Architecture"
            />
          </dt>
          <dd className="text-[var(--text-primary)]">{model.architectureDetail}</dd>
        </div>
        <div className="grid grid-cols-[110px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">Total Params</dt>
          <dd className="font-mono tabular-nums text-[var(--text-primary)]">
            {formatParams(model.totalParamsB)}
          </dd>
        </div>
        <div className="grid grid-cols-[110px_1fr] gap-2 px-4 py-2">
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
        <div className="grid grid-cols-[110px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">
            <TermHint termSlug="context-length" label="Max Context" />
          </dt>
          <dd className="font-mono tabular-nums text-[var(--text-primary)]">
            {isTokenModel ? `${model.contextLength.toLocaleString()} (${formatContext(model.contextLength)})` : 'N/A'}
          </dd>
        </div>
        {model.kvCacheGbPer8k > 0 ? (
          <div className="grid grid-cols-[110px_1fr] gap-2 px-4 py-2">
            <dt className="font-medium text-[var(--text-muted)]">
              <TermHint termSlug="kv-cache" label="KV Cache / 8K" />
            </dt>
            <dd className="font-mono tabular-nums text-[var(--text-primary)]">
              ~{formatGb(model.kvCacheGbPer8k)} (FP16)
            </dd>
          </div>
        ) : null}
        <div className="grid grid-cols-[110px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">License</dt>
          <dd className="font-mono text-[var(--text-primary)]">{model.license}</dd>
        </div>
        <div className="grid grid-cols-[110px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">Commercial</dt>
          <dd className="leading-relaxed text-[var(--text-secondary)]">{model.commercialUse}</dd>
        </div>
        <div className="grid grid-cols-[110px_1fr] gap-2 px-4 py-2">
          <dt className="font-medium text-[var(--text-muted)]">Weights</dt>
          <dd className="min-w-0">
            <a
              href={`https://huggingface.co/${model.runtimeSpec.hfRepo}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-1 break-all font-mono text-[11px] wiki-link"
            >
              <span>huggingface.co/{model.runtimeSpec.hfRepo}</span>
              <ExternalLink size={11} className="shrink-0" aria-hidden="true" />
            </a>
          </dd>
        </div>
        <div className="px-4 py-2.5 space-y-1.5">
          <dt className="font-medium text-[var(--text-muted)]">Supported Runtimes</dt>
          <dd className="flex flex-wrap gap-1">
            {model.runtimes.map((rt) => (
              <span
                key={rt}
                className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--text-secondary)]"
              >
                {RUNTIME_LABELS[rt]}
              </span>
            ))}
          </dd>
        </div>
        {model.tags.length > 0 ? (
          <div className="px-4 py-2.5 space-y-1.5">
            <dt className="flex items-center gap-1 font-medium text-[var(--text-muted)]">
              <Tag size={11} aria-hidden="true" />
              <span>Tags</span>
            </dt>
            <dd className="flex flex-wrap gap-1">
              {model.tags.map((tag) => (
                <a
                  key={tag}
                  href={`#/?tag=${encodeURIComponent(tag)}`}
                  className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 py-0.5 font-mono text-[10.5px] text-[var(--link-wiki)] no-underline hover:border-[var(--link-wiki)]"
                >
                  #{tag}
                </a>
              ))}
            </dd>
          </div>
        ) : null}
      </dl>

      <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => toggleCompare(model.slug)}
          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            isComparing
              ? 'border-[var(--link-wiki)] bg-[var(--link-wiki)] text-white'
              : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-page)]'
          }`}
        >
          {isComparing ? (
            <>
              <Check size={14} aria-hidden="true" />
              <span>Added to Comparison ({compareSlugs.length}/4)</span>
            </>
          ) : (
            <>
              <Plus size={14} aria-hidden="true" />
              <span>Add to Compare</span>
            </>
          )}
        </button>
        {isComparing ? (
          <a
            href="#/compare"
            className="text-center text-xs font-medium wiki-link"
          >
            Open side-by-side comparison →
          </a>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-8">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
        <a href="#/" className="wiki-link">
          Encyclopedia
        </a>
        <ChevronRight size={13} aria-hidden="true" />
        <a href={`#/?modality=${model.modality}`} className="wiki-link">
          {modMeta.label}
        </a>
        <ChevronRight size={13} aria-hidden="true" />
        <span className="font-medium text-[var(--text-primary)]">{model.name}</span>
      </nav>

      {/* Main 2-Column Editorial Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        {/* Left: Editorial Article */}
        <article className="min-w-0 space-y-6">
          {/* Article Title Header */}
          <header className="border-b border-[var(--border-hairline)] pb-4 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="font-medium text-[var(--text-secondary)]">{model.publisher}</span>
              <span>·</span>
              <span className="font-mono">{model.releaseDate}</span>
              <span>·</span>
              <span className="font-mono">{model.license}</span>
            </div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {model.name}
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              {model.subtitle}
            </p>
          </header>

          {/* Jump-To Table of Contents */}
          <nav
            aria-label="Article contents"
            className="wiki-subtle rounded-lg px-3.5 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs"
          >
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Contents:
            </span>
            {tocItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="wiki-link text-xs font-medium cursor-pointer bg-transparent border-0 p-0"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Interactive "On Your Hardware" Pairing Panel */}
          <section
            id="on-your-hardware"
            className="wiki-surface rounded-lg p-4 sm:p-5 space-y-4 scroll-mt-20"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
              <div className="flex items-center gap-2">
                <Cpu size={17} className="text-[var(--link-wiki)]" aria-hidden="true" />
                <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
                  On Your Hardware
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-medium text-[var(--text-secondary)]">
                  {hardware.shortName}
                </span>
                <button
                  type="button"
                  onClick={() => setHardwareModalOpen(true)}
                  className="rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-page)] cursor-pointer"
                >
                  Change
                </button>
              </div>
            </div>

            {/* Warm Plain-English Verdict Banner */}
            <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <FitBadge status={selectedEval.status} size="md" detail={selectedQuant.format} />
                  {selectedQuant.format === pairing?.bestQuant.format ? (
                    <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[10.5px] text-[var(--text-muted)]">
                      Best match for rig
                    </span>
                  ) : null}
                </div>
                <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                  {selectedEval.speedLabel}
                </span>
              </div>

              <div className="space-y-1">
                <p className="m-0 font-serif text-lg font-semibold leading-snug text-[var(--text-primary)]">
                  {friendlyFit.headline}
                </p>
                <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {friendlyFit.subtext}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-medium text-[var(--text-primary)]">
                  <Gauge size={12} className="shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
                  <span>{friendlySpeed}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-medium text-[var(--text-primary)]">
                  <Download size={12} className="shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
                  <span>{friendlyDownload}</span>
                </span>
              </div>

              {selectedEval.status === 'runs-great' || selectedEval.status === 'tight-fit' ? (
                <div className="flex min-w-0 items-center justify-between gap-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-code)] px-2.5 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Terminal size={12} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                    <span className="hidden shrink-0 font-mono text-[10.5px] font-medium text-[var(--text-muted)] sm:inline">
                      {oneLineCmd.runtimeLabel}:
                    </span>
                    <code className="thin-scrollbar min-w-0 overflow-x-auto whitespace-nowrap font-mono text-[11.5px] text-[var(--text-primary)]">
                      {oneLineCmd.command}
                    </code>
                  </div>
                  <CopyButton text={oneLineCmd.command} size="xs" />
                </div>
              ) : null}
            </div>

            {/* Smart Fitting Alternatives when too large or spilling to RAM */}
            {showAlternatives && fittingAlternatives.length > 0 ? (
              <div className="rounded-md border border-[var(--link-wiki)]/35 bg-[var(--link-wiki)]/5 p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <Sparkles size={14} className="shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
                  <h3 className="m-0 font-serif text-base font-semibold text-[var(--text-primary)]">
                    Models Like This That Run Smoothly on Your {hardware.shortName}
                  </h3>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {fittingAlternatives.map(({ model: alt, pairing: altPairing }) => (
                    <a
                      key={alt.slug}
                      href={`#/model/${alt.slug}`}
                      className="flex min-w-0 flex-col justify-between gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 no-underline transition-colors hover:border-[var(--link-wiki)]"
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-1.5">
                          <span className="font-serif text-sm font-semibold leading-snug text-[var(--text-primary)]">
                            {alt.name}
                          </span>
                          <FitBadge status={altPairing.bestStatus} size="xs" />
                        </div>
                        <p className="m-0 font-mono text-[10.5px] text-[var(--text-muted)]">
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

            {/* Quantization Tier Selector */}
            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <TermHint termSlug="quantization" label="Select Quantization Tier" />
              </span>
              <div className="flex flex-wrap gap-1.5">
                {allQuantEvals.map((qe) => {
                  const active = qe.format === selectedQuant.format;
                  return (
                    <button
                      key={qe.format}
                      type="button"
                      onClick={() => setSelectedFormat(qe.format)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-mono text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          qe.status === 'runs-great'
                            ? 'bg-emerald-500'
                            : qe.status === 'tight-fit'
                            ? 'bg-amber-500'
                            : qe.status === 'partial-offload'
                            ? 'bg-orange-500'
                            : 'bg-rose-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{qe.format}</span>
                      <span className={`text-[10.5px] ${active ? 'opacity-80' : 'text-[var(--text-muted)]'}`}>
                        {formatGb(qe.vramGb)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Context & KV Quant Controls (for token models) */}
            {isTokenModel ? (
              <div className="grid gap-3 border-t border-[var(--border-hairline)] pt-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)]">
                    <TermHint
                      termSlug="context-length"
                      label={`Context Window (max ${formatContext(model.contextLength)})`}
                    />
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {availableContexts.map((opt) => {
                      const active = selectedEval.memory.effectiveContext === opt.value;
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
                  <span className="flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)]">
                    <TermHint termSlug="kv-cache" label="KV Cache Precision" />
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
                </div>
              </div>
            ) : null}

            {/* Visual Stacked Memory Bar */}
            <div className="border-t border-[var(--border-hairline)] pt-3">
              <MemoryBar
                memory={selectedEval.memory}
                unifiedMemory={hardware.unifiedMemory}
                isCpuOnly={hardware.backend === 'cpu'}
              />
            </div>
          </section>

          {/* Mobile Collapsible Wikipedia Infobox */}
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setMobileInfoboxOpen((v) => !v)}
              aria-expanded={mobileInfoboxOpen}
              className="wiki-surface flex w-full items-center justify-between rounded-lg px-4 py-3 text-left text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              <span>Model Specifications &amp; Infobox</span>
              <ChevronDown
                size={16}
                className={`transition-transform ${mobileInfoboxOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            {mobileInfoboxOpen ? <div className="mt-2">{infoboxContent}</div> : null}
          </div>

          {/* Dynamic Install & Run Recipes */}
          <RuntimeRecipes
            model={model}
            quant={selectedQuant}
            hardware={hardware}
            prefs={prefs}
          />

          {/* Overview & Architecture */}
          <section id="overview" className="space-y-3 scroll-mt-20">
            <h2 className="border-b border-[var(--border-hairline)] pb-1.5 font-serif text-2xl font-semibold text-[var(--text-primary)]">
              Overview &amp; Architecture
            </h2>
            <div className="space-y-3 text-sm leading-relaxed text-[var(--text-primary)]">
              {model.article.overview.map((paragraph, idx) => (
                <p key={idx} className="m-0">
                  {paragraph}
                </p>
              ))}
            </div>
          </section>

          {/* What It's Actually Good For vs Honest Trade-offs */}
          <section id="what-its-good-for" className="space-y-3 scroll-mt-20">
            <h2 className="border-b border-[var(--border-hairline)] pb-1.5 font-serif text-2xl font-semibold text-[var(--text-primary)]">
              What It&apos;s Actually Good For
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="wiki-surface rounded-lg p-4 space-y-2.5 border-l-4 border-l-emerald-600 dark:border-l-emerald-500">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                  <CheckCircle2
                    size={16}
                    className="text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>Real-World Strengths</span>
                </h3>
                <ul className="m-0 space-y-2 pl-4 text-xs leading-relaxed text-[var(--text-secondary)] list-disc">
                  {model.goodFor.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="wiki-surface rounded-lg p-4 space-y-2.5 border-l-4 border-l-amber-600 dark:border-l-amber-500">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                  <AlertCircle
                    size={16}
                    className="text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <span>Honest Trade-Offs &amp; Gotchas</span>
                </h3>
                <ul className="m-0 space-y-2 pl-4 text-xs leading-relaxed text-[var(--text-secondary)] list-disc">
                  {model.tradeOffs.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* Quantization & Memory Matrix */}
          <section id="quantization-matrix" className="space-y-3 scroll-mt-20">
            <div className="border-b border-[var(--border-hairline)] pb-1.5 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="flex flex-wrap items-center gap-2 font-serif text-2xl font-semibold text-[var(--text-primary)]">
                <span>Quantization &amp; Memory Matrix</span>
                <TermHint termSlug="quantization" className="text-xs font-sans font-normal" />
              </h2>
              <span className="text-xs text-[var(--text-muted)]">
                Click any row to update the memory chart &amp; run commands above
              </span>
            </div>

            <div className="wiki-surface overflow-hidden rounded-lg">
              <div className="thin-scrollbar overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="px-3 py-2.5">Format</th>
                      <th className="px-3 py-2.5">Bits</th>
                      <th className="px-3 py-2.5">Disk</th>
                      <th className="px-3 py-2.5">Total Needed</th>
                      <th className="px-3 py-2.5">Est. Speed</th>
                      <th className="px-3 py-2.5">Fit ({hardware.shortName})</th>
                      <th className="px-3 py-2.5">Quality Note</th>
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
                              ? 'bg-[var(--link-wiki)]/8'
                              : 'hover:bg-[var(--bg-subtle)]/70'
                          }`}
                        >
                          <td className="px-3 py-2.5 font-mono font-semibold text-[var(--text-primary)]">
                            <div className="flex items-center gap-1.5">
                              <span>{quant.format}</span>
                              {quant.recommended ? (
                                <span className="rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] px-1 py-0.25 text-[9.5px] font-sans font-medium text-[var(--text-secondary)]">
                                  Rec
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums text-[var(--text-secondary)]">
                            {quant.bitsPerWeight}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums text-[var(--text-secondary)]">
                            {formatGb(quant.diskGb)}
                          </td>
                          <td className="px-3 py-2.5 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                            {formatGb(ev.memory.totalNeededGb)}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[var(--text-secondary)] whitespace-nowrap">
                            {ev.speedLabel}
                          </td>
                          <td className="px-3 py-2.5">
                            <FitBadge status={ev.status} size="xs" />
                          </td>
                          <td className="px-3 py-2.5 text-[var(--text-secondary)]">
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
            <h2 className="border-b border-[var(--border-hairline)] pb-1.5 font-serif text-2xl font-semibold text-[var(--text-primary)]">
              Benchmarks &amp; Positioning
            </h2>
            <div className="space-y-3 text-sm leading-relaxed text-[var(--text-primary)]">
              {model.article.benchmarksAndPositioning.map((paragraph, idx) => (
                <p key={idx} className="m-0">
                  {paragraph}
                </p>
              ))}
            </div>
          </section>

          {/* Deployment & Licensing Notes */}
          <section id="deployment" className="space-y-3 scroll-mt-20">
            <h2 className="border-b border-[var(--border-hairline)] pb-1.5 font-serif text-2xl font-semibold text-[var(--text-primary)]">
              Deployment &amp; Licensing Notes
            </h2>
            <div className="space-y-3 text-sm leading-relaxed text-[var(--text-primary)]">
              {model.article.deploymentNotes.map((paragraph, idx) => (
                <p key={idx} className="m-0">
                  {paragraph}
                </p>
              ))}
            </div>
            <div className="wiki-subtle flex items-start gap-2.5 rounded-lg p-3.5 text-xs">
              <Scale size={15} className="mt-0.5 shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="m-0 font-semibold text-[var(--text-primary)]">
                    {friendlyLicense.label}
                  </p>
                  <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--text-secondary)]">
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
              <h2 className="border-b border-[var(--border-hairline)] pb-1.5 font-serif text-2xl font-semibold text-[var(--text-primary)]">
                Related Models
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {relatedModels.map((rel) => {
                  const relPair = pairingMap[rel.slug];
                  return (
                    <a
                      key={rel.slug}
                      href={`#/model/${rel.slug}`}
                      className="wiki-surface group flex flex-col justify-between rounded-lg p-3.5 no-underline transition-colors hover:border-[var(--border-strong)]"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-serif text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--link-wiki)]">
                            {rel.name}
                          </span>
                          {relPair ? <FitBadge status={relPair.bestStatus} size="xs" /> : null}
                        </div>
                        <p className="m-0 font-mono text-[11px] text-[var(--text-muted)]">
                          {rel.publisher} · {formatParams(rel.totalParamsB, rel.activeParamsB, rel.architecture)}
                        </p>
                        <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)] line-clamp-2">
                          {rel.summary}
                        </p>
                      </div>
                      <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--link-wiki)]">
                        Read article <ArrowRight size={12} aria-hidden="true" />
                      </span>
                    </a>
                  );
                })}
              </div>
            </section>
          ) : null}
        </article>

        {/* Right: Sticky Desktop Wikipedia Infobox */}
        <aside className="hidden lg:block lg:sticky lg:top-20">
          {infoboxContent}
        </aside>
      </div>
    </div>
  );
}
