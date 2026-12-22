import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Filter,
  Layers,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
  Terminal,
  X,
} from 'lucide-react';
import { MODALITIES, type LicenseCategory, type Modality, type ModelEntry, type RuntimeId } from '../types/model';
import { ALL_MODELS, getModelsByModality } from '../data/models';
import { ALL_GUIDES } from '../data/guides';
import { useWiki } from '../context/WikiContext';
import { generateRuntimeRecipes } from '../lib/commands';
import { HardwareBar } from '../components/HardwareBar';
import { FitBadge } from '../components/FitBadge';
import { CopyButton } from '../components/CopyButton';
import {
  LICENSE_LABELS,
  RUNTIME_LABELS,
  formatContext,
  formatGb,
  formatParams,
  getModalityMeta,
  modelMatchesSearch,
} from '../components/formatters';

type SortKey = 'best-fit' | 'popular' | 'smallest-vram' | 'newest' | 'largest-context';
type ViewMode = 'cards' | 'table';

interface HomePageProps {
  initialTag?: string;
  initialModality?: Modality | 'all';
}

const RUNTIME_FILTER_OPTIONS: { value: RuntimeId | 'all'; label: string }[] = [
  { value: 'all', label: 'All Runtimes' },
  { value: 'ollama', label: 'Ollama' },
  { value: 'llamacpp', label: 'llama.cpp' },
  { value: 'mlx', label: 'MLX' },
  { value: 'vllm', label: 'vLLM' },
  { value: 'comfyui', label: 'ComfyUI' },
  { value: 'lmstudio', label: 'LM Studio' },
];

const LICENSE_FILTER_OPTIONS: { value: LicenseCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'All Licenses' },
  { value: 'permissive', label: 'Permissive (Apache/MIT)' },
  { value: 'community', label: 'Community' },
  { value: 'non-commercial', label: 'Non-Commercial' },
];

export function HomePage({ initialTag = '', initialModality = 'all' }: HomePageProps) {
  const { hardware, prefs, pairingMap, compareSlugs, toggleCompare } = useWiki();

  const [modality, setModality] = useState<Modality | 'all'>(initialModality);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTag, setActiveTag] = useState(initialTag);
  const [fitsOnly, setFitsOnly] = useState(false);
  const [licenseFilter, setLicenseFilter] = useState<LicenseCategory | 'all'>('all');
  const [runtimeFilter, setRuntimeFilter] = useState<RuntimeId | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortKey>('best-fit');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [openQuickRunSlug, setOpenQuickRunSlug] = useState<string | null>(null);

  useEffect(() => {
    setActiveTag(initialTag);
  }, [initialTag]);

  useEffect(() => {
    setModality(initialModality);
  }, [initialModality]);

  // Stats across full catalog
  const catalogStats = useMemo(() => {
    let runsGreat = 0;
    let tightFit = 0;
    const runtimeSet = new Set<string>();
    for (const m of ALL_MODELS) {
      for (const r of m.runtimes) runtimeSet.add(r);
      const status = pairingMap[m.slug]?.bestStatus;
      if (status === 'runs-great') runsGreat += 1;
      else if (status === 'tight-fit') tightFit += 1;
    }
    return {
      totalModels: ALL_MODELS.length,
      fitsNow: runsGreat + tightFit,
      runsGreat,
      tightFit,
      modalities: MODALITIES.length,
      runtimes: Math.max(8, runtimeSet.size),
    };
  }, [pairingMap]);

  // Modality counts
  const modalityCounts = useMemo(() => {
    const counts: Record<string, number> = { all: ALL_MODELS.length };
    for (const mod of MODALITIES) {
      counts[mod.id] = getModelsByModality(mod.id).length;
    }
    return counts;
  }, []);

  // Filtered and sorted models
  const filteredModels = useMemo(() => {
    const list = ALL_MODELS.filter((m) => {
      if (
        modality !== 'all' &&
        m.modality !== modality &&
        !m.secondaryModalities?.includes(modality)
      ) {
        return false;
      }
      if (activeTag && !m.tags.includes(activeTag)) {
        return false;
      }
      if (fitsOnly) {
        const status = pairingMap[m.slug]?.bestStatus;
        if (status !== 'runs-great' && status !== 'tight-fit') return false;
      }
      if (licenseFilter !== 'all' && m.licenseCategory !== licenseFilter) {
        return false;
      }
      if (runtimeFilter !== 'all' && !m.runtimes.includes(runtimeFilter)) {
        return false;
      }
      if (!modelMatchesSearch(m, searchQuery)) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const pairA = pairingMap[a.slug];
      const pairB = pairingMap[b.slug];
      if (sortBy === 'best-fit') {
        const scoreDiff = (pairB?.fitScore ?? 0) - (pairA?.fitScore ?? 0);
        if (scoreDiff !== 0) return scoreDiff;
        return (a.popularity ?? 999) - (b.popularity ?? 999);
      }
      if (sortBy === 'popular') {
        return (a.popularity ?? 999) - (b.popularity ?? 999);
      }
      if (sortBy === 'smallest-vram') {
        const minA = Math.min(...a.quants.map((q) => q.vramGb));
        const minB = Math.min(...b.quants.map((q) => q.vramGb));
        return minA - minB;
      }
      if (sortBy === 'newest') {
        return b.releaseDate.localeCompare(a.releaseDate);
      }
      if (sortBy === 'largest-context') {
        return b.contextLength - a.contextLength;
      }
      return 0;
    });
  }, [
    modality,
    activeTag,
    fitsOnly,
    licenseFilter,
    runtimeFilter,
    searchQuery,
    sortBy,
    pairingMap,
  ]);

  const hasActiveFilters =
    modality !== 'all' ||
    Boolean(activeTag) ||
    fitsOnly ||
    licenseFilter !== 'all' ||
    runtimeFilter !== 'all' ||
    Boolean(searchQuery.trim());

  const resetAllFilters = () => {
    setModality('all');
    setSearchQuery('');
    setActiveTag('');
    setFitsOnly(false);
    setLicenseFilter('all');
    setRuntimeFilter('all');
    setSortBy('best-fit');
    if (window.location.hash.includes('?')) {
      window.location.hash = '#/';
    }
  };

  const getQuickRunCommand = (model: ModelEntry): { label: string; cmd: string; notes: string } => {
    const pairing = pairingMap[model.slug];
    const quantObj =
      model.quants.find((q) => q.format === pairing?.bestQuant.format) ?? model.quants[0];
    const recipes = generateRuntimeRecipes(model, quantObj, hardware, prefs);
    const primary = recipes[0];
    return {
      label: primary ? `${primary.label} (${quantObj.format})` : quantObj.format,
      cmd: primary?.runCmd ?? model.runtimeSpec.customCli ?? `# huggingface.co/${model.runtimeSpec.hfRepo}`,
      notes: primary?.notes ?? '',
    };
  };

  return (
    <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-8 space-y-6">
      {/* Editorial Masthead */}
      <section className="border-b border-[var(--border-hairline)] pb-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-1.5">
            <p className="font-mono text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
              Open-Weights AI Reference Portal
            </p>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              OpenWeights Wiki
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              The modern encyclopedia of open-weights AI self-hosting — structured specifications,
              deterministic VRAM pairing for your machine, and copy-paste local runtime recipes.
            </p>
          </div>

          {/* Live Stats Strip */}
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:shrink-0">
            <div className="wiki-surface rounded-md px-3 py-2">
              <dt className="text-[11px] text-[var(--text-muted)]">Cataloged Models</dt>
              <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                {catalogStats.totalModels}
              </dd>
            </div>
            <div className="wiki-surface rounded-md px-3 py-2">
              <dt className="text-[11px] text-[var(--text-muted)]">Fits Your Rig</dt>
              <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {catalogStats.fitsNow}
              </dd>
            </div>
            <div className="wiki-surface rounded-md px-3 py-2">
              <dt className="text-[11px] text-[var(--text-muted)]">Modalities</dt>
              <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                {catalogStats.modalities}
              </dd>
            </div>
            <div className="wiki-surface rounded-md px-3 py-2">
              <dt className="text-[11px] text-[var(--text-muted)]">Local Runtimes</dt>
              <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                {catalogStats.runtimes}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Inline Hardware Pairing Strip */}
      <HardwareBar />

      {/* Modality Filter Tabs */}
      <section aria-label="Filter models by modality" className="space-y-3">
        <div
          className="thin-scrollbar flex gap-1.5 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Model modalities"
        >
          <button
            type="button"
            role="tab"
            aria-selected={modality === 'all'}
            onClick={() => setModality('all')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              modality === 'all'
                ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span>All Models</span>
            <span
              className={`font-mono text-[11px] tabular-nums ${
                modality === 'all' ? 'opacity-80' : 'text-[var(--text-muted)]'
              }`}
            >
              {modalityCounts.all}
            </span>
          </button>

          {MODALITIES.map((mod) => {
            const active = modality === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setModality(mod.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{mod.shortLabel}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'opacity-80' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {modalityCounts[mod.id] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Faceted Filter Bar */}
        <div className="wiki-surface rounded-lg p-3 space-y-3">
          <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
            {/* Search Input */}
            <div className="relative flex-1 min-w-0">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search models, publishers, tags, runtimes..."
                aria-label="Search models"
                className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] py-2 pl-9 pr-8 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--link-wiki)] focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {/* Fits My Hardware Toggle */}
            <button
              type="button"
              onClick={() => setFitsOnly((v) => !v)}
              aria-pressed={fitsOnly}
              className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                fitsOnly
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Check size={14} aria-hidden="true" />
              <span>Fits my hardware ({catalogStats.fitsNow})</span>
            </button>
          </div>

          {/* Facets + Sort + View Mode */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                <Filter size={12} aria-hidden="true" />
                <span className="hidden sm:inline">Filters:</span>
              </span>

              <select
                aria-label="Filter by license"
                value={licenseFilter}
                onChange={(e) => setLicenseFilter(e.target.value as LicenseCategory | 'all')}
                className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              >
                {LICENSE_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by runtime"
                value={runtimeFilter}
                onChange={(e) => setRuntimeFilter(e.target.value as RuntimeId | 'all')}
                className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              >
                {RUNTIME_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {activeTag ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTag('');
                    if (window.location.hash.includes('?')) window.location.hash = '#/';
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--link-wiki)] bg-[var(--link-wiki)]/10 px-2.5 py-1 font-mono text-xs text-[var(--link-wiki)] cursor-pointer"
                >
                  <span>#{activeTag}</span>
                  <X size={12} aria-hidden="true" />
                </button>
              ) : null}

              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--link-wiki)] hover:underline cursor-pointer"
                >
                  <RotateCcw size={12} aria-hidden="true" />
                  <span>Reset</span>
                </button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <label htmlFor="sort-models" className="text-xs text-[var(--text-muted)]">
                  Sort:
                </label>
                <select
                  id="sort-models"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value="best-fit">Best Fit for My Hardware</option>
                  <option value="popular">Featured / Popular</option>
                  <option value="smallest-vram">Smallest VRAM</option>
                  <option value="newest">Newest</option>
                  <option value="largest-context">Largest Context</option>
                </select>
              </div>

              <div
                className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5"
                role="group"
                aria-label="View mode"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  aria-pressed={viewMode === 'cards'}
                  title="Card grid view"
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium cursor-pointer ${
                    viewMode === 'cards'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <LayoutGrid size={13} aria-hidden="true" />
                  <span className="hidden sm:inline">Cards</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  aria-pressed={viewMode === 'table'}
                  title="Encyclopedia index table view"
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <List size={13} aria-hidden="true" />
                  <span className="hidden sm:inline">Table</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Results count header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <p className="m-0">
          Showing <strong className="font-mono tabular-nums text-[var(--text-primary)]">{filteredModels.length}</strong>{' '}
          of <span className="font-mono tabular-nums">{ALL_MODELS.length}</span> open-weights models
          {modality !== 'all' ? (
            <>
              {' '}
              in <strong className="text-[var(--text-primary)]">{getModalityMeta(modality).label}</strong>
            </>
          ) : null}
        </p>
        <p className="m-0 font-mono text-[11px] text-[var(--text-muted)]">
          Evaluated on {hardware.shortName} · {formatContext(prefs.contextLength)} ctx · {prefs.kvCacheQuant.toUpperCase()} KV
        </p>
      </div>

      {/* Model List / Empty State */}
      {filteredModels.length === 0 ? (
        <div className="wiki-surface rounded-lg px-6 py-12 text-center space-y-3">
          <p className="font-serif text-xl font-semibold text-[var(--text-primary)]">
            No matching models found
          </p>
          <p className="mx-auto max-w-md text-sm text-[var(--text-secondary)]">
            Try relaxing your hardware fit toggle, clearing the search term, or switching to a
            different modality or hardware preset.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--link-wiki)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Reset all filters</span>
          </button>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredModels.map((model) => {
            const pairing = pairingMap[model.slug];
            const isComparing = compareSlugs.includes(model.slug);
            const isQuickRunOpen = openQuickRunSlug === model.slug;
            const quickRun = isQuickRunOpen ? getQuickRunCommand(model) : null;
            const modMeta = getModalityMeta(model.modality);

            return (
              <article
                key={model.slug}
                className="wiki-surface flex min-w-0 flex-col justify-between rounded-lg p-4 transition-colors hover:border-[var(--border-strong)]"
              >
                <div className="space-y-2.5">
                  {/* Top metadata row */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      {model.publisher} · {model.releaseDate}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                        {modMeta.shortLabel}
                      </span>
                      <span
                        title={model.license}
                        className="rounded border border-[var(--border-hairline)] bg-[var(--bg-page)] px-1.5 py-0.5 text-[10px] font-mono text-[var(--text-muted)]"
                      >
                        {model.license.length > 14
                          ? LICENSE_LABELS[model.licenseCategory]
                          : model.license}
                      </span>
                    </div>
                  </div>

                  {/* Title & Params */}
                  <div>
                    <h2 className="font-serif text-xl font-semibold leading-snug text-[var(--text-primary)]">
                      <a href={`#/model/${model.slug}`} className="wiki-link">
                        {model.name}
                      </a>
                    </h2>
                    <p className="mt-1 font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                      {formatParams(model.totalParamsB, model.activeParamsB, model.architecture)}
                      {model.architecture === 'moe' ? ' MoE' : ''}
                      {model.contextLength > 0 ? ` · ${formatContext(model.contextLength)} ctx` : ''}
                    </p>
                  </div>

                  {/* Live Hardware Fit Strip */}
                  {pairing ? (
                    <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-2 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <FitBadge
                          status={pairing.bestStatus}
                          size="xs"
                          detail={pairing.bestQuant.format}
                        />
                        <span className="font-mono text-[11px] font-medium tabular-nums text-[var(--text-primary)]">
                          {formatGb(pairing.bestQuant.memory.totalNeededGb)}
                        </span>
                      </div>
                      <p className="m-0 font-mono text-[11px] text-[var(--text-secondary)]">
                        {pairing.bestQuant.speedLabel}
                      </p>
                    </div>
                  ) : null}

                  {/* Summary & Primary Good For */}
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {model.summary}
                  </p>
                  {model.goodFor[0] ? (
                    <p className="border-l-2 border-[var(--border-strong)] pl-2.5 text-[11.5px] leading-relaxed text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--text-secondary)]">Best for:</span>{' '}
                      {model.goodFor[0]}
                    </p>
                  ) : null}
                </div>

                {/* Card Footer Actions */}
                <div className="mt-4 space-y-2.5 border-t border-[var(--border-hairline)] pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenQuickRunSlug(isQuickRunOpen ? null : model.slug)
                        }
                        aria-expanded={isQuickRunOpen}
                        className="inline-flex items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
                      >
                        <Terminal size={12} aria-hidden="true" />
                        <span>Quick Run</span>
                        {isQuickRunOpen ? (
                          <ChevronUp size={12} aria-hidden="true" />
                        ) : (
                          <ChevronDown size={12} aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleCompare(model.slug)}
                        aria-pressed={isComparing}
                        className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                          isComparing
                            ? 'border-[var(--link-wiki)] bg-[var(--link-wiki)]/10 text-[var(--link-wiki)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {isComparing ? (
                          <>
                            <Check size={12} aria-hidden="true" />
                            <span>Compared</span>
                          </>
                        ) : (
                          <>
                            <Plus size={12} aria-hidden="true" />
                            <span>Compare</span>
                          </>
                        )}
                      </button>
                    </div>

                    <a
                      href={`#/model/${model.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold wiki-link"
                    >
                      <span>Article</span>
                      <ArrowRight size={12} aria-hidden="true" />
                    </a>
                  </div>

                  {/* Expandable Quick Run Snippet */}
                  {quickRun ? (
                    <div className="min-w-0 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-code)] p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono text-[10.5px] font-medium text-[var(--text-muted)]">
                          {quickRun.label}
                        </span>
                        <CopyButton text={quickRun.cmd} size="xs" />
                      </div>
                      <pre className="thin-scrollbar overflow-x-auto font-mono text-[11.5px] leading-relaxed text-[var(--text-primary)] m-0">
                        <code>{quickRun.cmd}</code>
                      </pre>
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Encyclopedia Index Table View */
        <div className="wiki-surface overflow-hidden rounded-lg">
          <div className="thin-scrollbar overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="px-3.5 py-2.5">Model</th>
                  <th className="px-3 py-2.5">Modality</th>
                  <th className="px-3 py-2.5">Params</th>
                  <th className="px-3 py-2.5">Context</th>
                  <th className="px-3 py-2.5">Fit on {hardware.shortName}</th>
                  <th className="px-3 py-2.5">License</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filteredModels.map((model) => {
                  const pairing = pairingMap[model.slug];
                  const isComparing = compareSlugs.includes(model.slug);
                  return (
                    <tr
                      key={model.slug}
                      className="transition-colors hover:bg-[var(--bg-subtle)]/60"
                    >
                      <td className="px-3.5 py-3">
                        <a
                          href={`#/model/${model.slug}`}
                          className="font-serif text-sm font-semibold wiki-link"
                        >
                          {model.name}
                        </a>
                        <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                          {model.publisher} · {model.releaseDate}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[var(--text-secondary)]">
                        {getModalityMeta(model.modality).shortLabel}
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums text-[var(--text-primary)]">
                        {formatParams(model.totalParamsB, model.activeParamsB, model.architecture)}
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums text-[var(--text-secondary)]">
                        {formatContext(model.contextLength)}
                      </td>
                      <td className="px-3 py-3">
                        {pairing ? (
                          <div className="space-y-1">
                            <FitBadge
                              status={pairing.bestStatus}
                              size="xs"
                              detail={`${pairing.bestQuant.format} · ${formatGb(pairing.bestQuant.memory.totalNeededGb)}`}
                            />
                            <div className="font-mono text-[11px] text-[var(--text-muted)]">
                              {pairing.bestQuant.speedLabel}
                            </div>
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-3">
                        <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                          {model.license}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleCompare(model.slug)}
                            className={`rounded border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                              isComparing
                                ? 'border-[var(--link-wiki)] bg-[var(--link-wiki)]/10 text-[var(--link-wiki)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            {isComparing ? 'In Compare' : '+ Compare'}
                          </button>
                          <a
                            href={`#/model/${model.slug}`}
                            className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] no-underline hover:border-[var(--border-strong)]"
                          >
                            Open
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Curated Self-Hosting Guides Shelf */}
      {ALL_GUIDES.length > 0 ? (
        <section
          aria-labelledby="guides-shelf-heading"
          className="border-t border-[var(--border-hairline)] pt-8 space-y-4"
        >
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
                Reference Handbooks
              </p>
              <h2
                id="guides-shelf-heading"
                className="font-serif text-2xl font-semibold text-[var(--text-primary)]"
              >
                Self-Hosting Guides &amp; Explainers
              </h2>
            </div>
            <a
              href="#/guides"
              className="inline-flex items-center gap-1 text-xs font-semibold wiki-link"
            >
              <span>Browse all {ALL_GUIDES.length} guides</span>
              <ArrowRight size={13} aria-hidden="true" />
            </a>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {ALL_GUIDES.map((guide) => (
              <a
                key={guide.slug}
                href={`#/guide/${guide.slug}`}
                className="wiki-surface group flex flex-col justify-between rounded-lg p-4 no-underline transition-colors hover:border-[var(--border-strong)]"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                    <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--text-secondary)]">
                      {guide.category}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock size={11} aria-hidden="true" />
                      {guide.readingTimeMin} min
                    </span>
                  </div>
                  <h3 className="font-serif text-lg font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--link-wiki)]">
                    {guide.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)] line-clamp-3">
                    {guide.summary}
                  </p>
                </div>
                <div className="mt-3 flex items-center gap-1 text-xs font-medium text-[var(--link-wiki)]">
                  <BookOpen size={12} aria-hidden="true" />
                  <span>Read guide</span>
                  <ArrowRight size={12} aria-hidden="true" />
                </div>
              </a>
            ))}
          </div>
        </section>
      ) : null}

      {/* Recommended Local Stacks & Glossary Callout Strip */}
      <section className="wiki-surface rounded-lg p-4 sm:p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-[var(--link-wiki)]">
            <Layers size={15} className="shrink-0" aria-hidden="true" />
            <p className="m-0 font-mono text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
              Curated Setups &amp; Lexicon
            </p>
          </div>
          <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
            Recommended Local Stacks
          </h2>
          <p className="m-0 max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)]">
            Skip the guesswork with complete multi-model kits tuned for 8 GB laptops, 24 GB RTX
            4090s, dual-3090 homelabs, and unified-memory Mac Studios—plus a jargon-free glossary
            of local AI terms.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="#/hardware"
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--link-wiki)] px-3.5 py-2 text-xs font-semibold text-white no-underline transition-opacity hover:opacity-90"
          >
            <span>Browse Stacks</span>
            <ArrowRight size={13} aria-hidden="true" />
          </a>
          <a
            href="#/glossary"
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] no-underline hover:border-[var(--link-wiki)] hover:text-[var(--link-wiki)]"
          >
            <span>Self-Hosting Glossary</span>
            <ArrowRight size={13} aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* Compact Runtime Reference Legend */}
      <section className="wiki-subtle rounded-lg px-4 py-3 text-xs text-[var(--text-secondary)] flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <span className="font-semibold text-[var(--text-primary)]">Supported Local Runtimes:</span>
        {(Object.keys(RUNTIME_LABELS) as RuntimeId[]).map((r) => (
          <span key={r} className="font-mono text-[11px] text-[var(--text-muted)]">
            {RUNTIME_LABELS[r]}
          </span>
        ))}
      </section>
    </div>
  );
}
