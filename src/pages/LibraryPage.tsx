import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Cpu,
  Download,
  Gauge,
  Layers,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  type LicenseCategory,
  type Modality,
  type ModelEntry,
  type RuntimeId,
} from '../types/model';
import type { FitStatus } from '../types/hardware';
import { ALL_MODELS } from '../data/models';
import { getModelBenchmarks } from '../data/modelBenchmarks';
import { formatCompactDownloads, getLiveSignalForModel } from '../lib/liveSignals';
import { searchModels, type ModelSearchFilters } from '../lib/search';
import {
  getFriendlyDownloadSize,
  getFriendlyLicense,
  getPlainModelPitch,
} from '../lib/plainEnglish';
import { useWiki } from '../context/WikiContext';
import { AtlasHeroPlate } from '../components/AtlasHeroPlate';
import { FitBadge } from '../components/FitBadge';
import {
  CONTEXT_OPTIONS,
  KV_OPTIONS,
  RUNTIME_LABELS,
  formatParams,
  getModalityMeta,
} from '../components/formatters';

type SortKey = 'best-match' | 'popular' | 'smallest-download' | 'newest';
type ViewMode = 'grid' | 'list';
type CapabilityId = 'all' | 'chat' | 'coding' | 'tts' | 'stt' | 'docs' | 'images' | 'video' | 'music';

const CAPABILITY_FILTERS: Array<{ id: CapabilityId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'chat', label: 'Chat' },
  { id: 'coding', label: 'Coding' },
  { id: 'tts', label: 'Voice (TTS)' },
  { id: 'stt', label: 'Transcribe (STT)' },
  { id: 'docs', label: 'OCR & Docs' },
  { id: 'images', label: 'Images & 3D' },
  { id: 'video', label: 'Video' },
  { id: 'music', label: 'Music' },
];

function matchesCapability(model: ModelEntry, capability: CapabilityId): boolean {
  if (capability === 'all') return true;
  const modalities = new Set<Modality>([model.modality, ...(model.secondaryModalities ?? [])]);
  const tags = new Set(model.tags.map((tag) => tag.toLowerCase()));
  const hasTag = (...candidates: string[]) => candidates.some((candidate) => tags.has(candidate));

  switch (capability) {
    case 'chat':
      return (
        modalities.has('llm') ||
        modalities.has('edge') ||
        modalities.has('reasoning') ||
        hasTag('chat', 'chatbot', 'conversational', 'assistant')
      );
    case 'coding':
      return (
        modalities.has('coding') ||
        hasTag('coding', 'code', 'agentic', 'software-engineering', 'fim', 'ide-assistant')
      );
    case 'tts':
      return hasTag('tts', 'text-to-speech', 'speech-synthesis', 'voice-cloning', 'narration');
    case 'stt':
      return hasTag('stt', 'whisper', 'speech-to-text', 'transcription', 'dictation');
    case 'docs':
      return (
        modalities.has('vision') ||
        modalities.has('embedding') ||
        hasTag('ocr', 'documents', 'document-understanding', 'pdf', 'rag')
      );
    case 'images':
      return (
        modalities.has('image') ||
        hasTag('image-gen', 'image-generation', 'image-editing', '3d', 'text-to-3d', 'image-to-3d')
      );
    case 'video':
      return modalities.has('video') || hasTag('video-generation', 'text-to-video', 'image-to-video');
    case 'music':
      return hasTag('music', 'music-generation', 'audio-generation', 'song', 'full-song', 'vocals');
  }
}

interface LibraryPageProps {
  initialTag?: string;
  initialModality?: Modality | 'all';
}

const RUNTIME_FILTER_OPTIONS: Array<{ value: RuntimeId | 'all'; label: string }> = [
  { value: 'all', label: 'All Runtimes' },
  { value: 'ollama', label: 'Ollama' },
  { value: 'llamacpp', label: 'llama.cpp' },
  { value: 'mlx', label: 'MLX' },
  { value: 'lmstudio', label: 'LM Studio' },
  { value: 'vllm', label: 'vLLM' },
  { value: 'sglang', label: 'SGLang' },
  { value: 'comfyui', label: 'ComfyUI' },
  { value: 'openwebui', label: 'Open WebUI' },
];

const LICENSE_FILTER_OPTIONS: Array<{ value: LicenseCategory | 'all'; label: string }> = [
  { value: 'all', label: 'All Licenses' },
  { value: 'permissive', label: 'Free & Commercial OK' },
  { value: 'community', label: 'Free with Conditions' },
  { value: 'non-commercial', label: 'Non-Commercial' },
  { value: 'research', label: 'Research Only' },
];

/** Relatable "what it is great at" pill, derived from the editorial benchmark profile. */
function getStrengthLabel(slug: string, modality: Modality): string {
  const bench = getModelBenchmarks(slug);
  const creative: Partial<Record<Modality, string>> = {
    audio: 'Studio-grade Speech & Audio',
    image: 'Stunning Image Creation',
    video: 'Smooth Video Generation',
    vision: 'Understands Images & Documents',
    embedding: 'Finds the Right Documents Fast',
  };
  if (!bench) return creative[modality] ?? 'Everyday AI Helper';
  const { scores } = bench;
  const candidates: Array<{ label: string; value: number }> = [];
  if (scores.coding !== null) candidates.push({ label: 'Great at Coding & Debugging', value: scores.coding });
  if (scores.reasoning !== null) candidates.push({ label: 'Strong Step-by-step Thinking', value: scores.reasoning });
  if (scores.multimodalOrCreative !== null) {
    candidates.push({
      label: creative[modality] ?? 'Creative & Multimodal',
      value: scores.multimodalOrCreative,
    });
  }
  candidates.push({ label: 'Strong All-round Helper', value: scores.generalQuality - 1 });
  candidates.sort((a, b) => b.value - a.value);
  return candidates[0].label;
}

/** Plain-English feel on this device (no tok/s, no jargon). */
function getFeelLabel(status: FitStatus, tokPerSec: number, tokenModel: boolean): string {
  switch (status) {
    case 'runs-great':
      return tokenModel && tokPerSec >= 35 ? 'Instant' : 'Smooth';
    case 'tight-fit':
      return 'Tight fit';
    case 'partial-offload':
      return 'Slow';
    case 'wont-fit':
      return 'Too large';
  }
}

const FEEL_COLOR: Record<FitStatus, string> = {
  'runs-great': 'text-[var(--forest)]',
  'tight-fit': 'text-[var(--ochre)]',
  'partial-offload': 'text-[var(--signal)]',
  'wont-fit': 'text-[var(--plum)]',
};

const ADVANCED_CONTEXT_OPTIONS = CONTEXT_OPTIONS.filter(
  (opt) => opt.value >= 4096 && opt.value <= 131072
);

export function LibraryPage({
  initialTag = '',
  initialModality = 'all',
}: LibraryPageProps) {
  const {
    hardware,
    prefs,
    updatePrefs,
    pairingMap,
    compareSlugs,
    toggleCompare,
    cartModelSlugs,
    toggleCart,
    setHardwareModalOpen,
  } = useWiki();

  const [query, setQuery] = useState('');
  const [modality, setModality] = useState<Modality | 'all'>(initialModality);
  const [capability, setCapability] = useState<CapabilityId>('all');
  const [tag, setTag] = useState(initialTag);
  const [fitsOnly, setFitsOnly] = useState(false);
  const [runtime, setRuntime] = useState<RuntimeId | 'all'>('all');
  const [license, setLicense] = useState<LicenseCategory | 'all'>('all');
  const [sort, setSort] = useState<SortKey>('best-match');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [tuningOpen, setTuningOpen] = useState(false);
  const [showAllModels, setShowAllModels] = useState(false);

  useEffect(() => {
    setModality(initialModality);
  }, [initialModality]);

  useEffect(() => {
    setTag(initialTag);
  }, [initialTag]);

  useEffect(() => {
    setShowAllModels(false);
  }, [query, modality, capability, tag, fitsOnly, runtime, license, sort]);

  const hardwareFitCount = useMemo(
    () =>
      ALL_MODELS.filter((model) => {
        const status = pairingMap[model.slug]?.bestStatus;
        return status === 'runs-great' || status === 'tight-fit';
      }).length,
    [pairingMap]
  );

  // Curated Staff Picks tailored to the visitor's active hardware
  const staffPicks = useMemo(() => {
    const slots: Array<{
      id: string;
      badge: string;
      accent: string;
      predicate: (m: ModelEntry) => boolean;
    }> = [
      { id: 'chat', badge: 'Everyday Chat', accent: 'var(--signal)', predicate: (m) => m.modality === 'llm' || m.modality === 'edge' },
      { id: 'coding', badge: 'Coding & Repos', accent: 'var(--forest)', predicate: (m) => m.modality === 'coding' },
      { id: 'vision', badge: 'Vision & Scans', accent: 'var(--ultra)', predicate: (m) => m.modality === 'vision' },
      { id: 'audio', badge: 'Voice & Audio', accent: 'var(--ochre)', predicate: (m) => m.modality === 'audio' },
    ];
    const used = new Set<string>();
    return slots
      .map((slot) => {
        const candidates = ALL_MODELS.filter((m) => !m.deprecatedNote && !used.has(m.slug) && slot.predicate(m))
          .map((model) => ({ model, pairing: pairingMap[model.slug] }))
          .filter((x) => Boolean(x.pairing))
          .sort((a, b) => {
            const rankA = a.pairing.bestStatus === 'runs-great' ? 3 : a.pairing.bestStatus === 'tight-fit' ? 2 : 1;
            const rankB = b.pairing.bestStatus === 'runs-great' ? 3 : b.pairing.bestStatus === 'tight-fit' ? 2 : 1;
            if (rankB !== rankA) return rankB - rankA;
            if (b.pairing.fitScore !== a.pairing.fitScore) return b.pairing.fitScore - a.pairing.fitScore;
            return (a.model.popularity ?? 999) - (b.model.popularity ?? 999);
          });
        const winner = candidates[0];
        if (!winner) return null;
        used.add(winner.model.slug);
        return { ...slot, ...winner };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [pairingMap]);

  const showStaffPicks = !query.trim() && capability === 'all' && license === 'all' && runtime === 'all';

  const filteredModels = useMemo(() => {
    const filters: ModelSearchFilters = {};
    if (modality !== 'all') filters.modality = modality;
    if (runtime !== 'all') filters.runtime = runtime;
    if (license !== 'all') filters.licenseCategory = license;
    if (tag.trim()) filters.tag = tag.trim();
    if (fitsOnly) {
      filters.fitStatuses = ['runs-great', 'tight-fit'];
      filters.pairingBySlug = pairingMap;
    }

    const results = searchModels(ALL_MODELS, query, filters).filter((model) =>
      matchesCapability(model, capability)
    );
    const trimmedQuery = query.trim();

    if (sort === 'best-match') {
      // Preserve relevance ranking when searching; otherwise sort by fit score then popularity
      if (trimmedQuery.length > 0) return results;
      return [...results].sort((a, b) => {
        const fitDiff = (pairingMap[b.slug]?.fitScore ?? 0) - (pairingMap[a.slug]?.fitScore ?? 0);
        if (fitDiff !== 0) return fitDiff;
        return (a.popularity ?? 999) - (b.popularity ?? 999);
      });
    }

    if (sort === 'popular') {
      return [...results].sort((a, b) => {
        const popDiff = (a.popularity ?? 999) - (b.popularity ?? 999);
        if (popDiff !== 0) return popDiff;
        return a.name.localeCompare(b.name);
      });
    }

    if (sort === 'smallest-download') {
      return [...results].sort((a, b) => {
        const diskA = pairingMap[a.slug]?.bestQuant.diskGb ?? a.quants[a.quants.length - 1]?.diskGb ?? 0;
        const diskB = pairingMap[b.slug]?.bestQuant.diskGb ?? b.quants[b.quants.length - 1]?.diskGb ?? 0;
        if (diskA !== diskB) return diskA - diskB;
        return (a.popularity ?? 999) - (b.popularity ?? 999);
      });
    }

    // newest
    return [...results].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  }, [query, modality, capability, runtime, license, tag, fitsOnly, pairingMap, sort]);

  const hasActiveFilters =
    query.trim().length > 0 ||
    modality !== 'all' ||
    capability !== 'all' ||
    tag.trim().length > 0 ||
    fitsOnly ||
    runtime !== 'all' ||
    license !== 'all';

  const resetFilters = () => {
    setQuery('');
    setModality('all');
    setCapability('all');
    setTag('');
    setFitsOnly(false);
    setRuntime('all');
    setLicense('all');
    setSort('best-match');
  };

  return (
    <div className="editorial-hero-wash min-w-0">
      <div className="mx-auto w-full min-w-0 max-w-[1200px] space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-12">
        <AtlasHeroPlate
          patternId="library-hero-grid"
          variant="library"
          eyebrow={
            <span className="inline-flex items-center gap-2">
              <Layers size={14} aria-hidden="true" />
              Library
            </span>
          }
          title={`${ALL_MODELS.length} open models.`}
          leftExtra={
            <div className="relative min-w-0 max-w-2xl">
              <Search
                size={18}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ochre)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search models, tasks, publishers, or runtimes"
                aria-label="Search model library"
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)]/80 py-3 pl-11 pr-12 text-sm text-[var(--text-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--ochre)] focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search query"
                  className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          }
          rightSlot={
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="m-0 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Active pairing
                  </p>
                  <p
                    className="m-0 mt-2 truncate text-sm font-semibold text-[var(--text-primary)]"
                    title={hardware.name}
                  >
                    {hardware.shortName}
                  </p>
                  <p className="m-0 mt-1 text-xs tabular-nums text-[var(--forest)]">
                    {hardwareFitCount} models fit comfortably
                  </p>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--forest)]/30 bg-[var(--forest)]/10 text-[var(--forest)]">
                  <Cpu size={16} aria-hidden="true" />
                </span>
              </div>
              <button
                type="button"
                onClick={() => setHardwareModalOpen(true)}
                className="mt-4 inline-flex min-h-[36px] w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--ochre)] hover:text-[var(--ochre)] cursor-pointer"
              >
                Switch hardware
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </>
          }
          stats={[
            { value: String(ALL_MODELS.length), label: 'Live catalog' },
            { value: String(hardwareFitCount), label: 'Fit your device' },
            { value: String(filteredModels.length), label: 'In current view' },
          ]}
        />

        {/* Hardware-calibrated Staff Picks shelf */}
        {showStaffPicks && staffPicks.length > 0 ? (
          <section aria-label="Staff picks for your hardware" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--signal)]">
                  Staff Picks
                </p>
                <h2 className="font-display m-0 mt-1 text-xl font-bold tracking-[-0.025em] text-[var(--text-primary)]">
                  Best starting models for your {hardware.shortName}
                </h2>
              </div>
              <span className="text-xs text-[var(--text-muted)]">
                Curated for everyday quality, speed, and zero setup friction
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {staffPicks.map((pick) => {
                const inCart = cartModelSlugs.includes(pick.model.slug);
                const diskGb = pick.pairing.bestQuant.diskGb;
                const sizeText = diskGb < 1 ? `~${Math.round(diskGb * 1000)} MB` : `~${diskGb < 10 ? Number(diskGb.toFixed(1)) : Math.round(diskGb)} GB`;
                return (
                  <article
                    key={pick.id}
                    className="editorial-card flex flex-col justify-between rounded-2xl p-4"
                    style={{ borderTop: `3px solid ${pick.accent}` }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em]"
                          style={{ color: pick.accent }}
                        >
                          {pick.badge}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                          {sizeText}
                        </span>
                      </div>
                      <h3 className="font-display m-0 mt-2 text-base font-bold tracking-[-0.02em] text-[var(--text-primary)]">
                        <a
                          href={`#/model/${pick.model.slug}`}
                          className="text-[var(--text-primary)] no-underline hover:text-[var(--signal)]"
                        >
                          {pick.model.name}
                        </a>
                      </h3>
                      <p className="m-0 mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {getPlainModelPitch(pick.model)}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                      <FitBadge status={pick.pairing.bestStatus} size="sm" />
                      <button
                        type="button"
                        onClick={() => toggleCart(pick.model.slug)}
                        aria-pressed={inCart}
                        className={`inline-flex min-h-[34px] items-center gap-1 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                          inCart
                            ? 'border-[var(--forest)] bg-[color-mix(in_srgb,var(--forest)_10%,var(--bg-surface))] text-[var(--forest)]'
                            : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--signal)] hover:text-[var(--signal)]'
                        }`}
                      >
                        {inCart ? <Check size={12} /> : <Plus size={12} />}
                        <span>{inCart ? 'In Stack' : 'Add'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Airy Filter Bar */}
        <section
          aria-label="Filter model library"
          className="editorial-card rounded-2xl p-4 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="thin-scrollbar -mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 pb-1"
              role="group"
              aria-label="Filter by capability"
            >
              {CAPABILITY_FILTERS.map((filter) => {
                const active = capability === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCapability(filter.id)}
                    className={`inline-flex min-h-[36px] sm:min-h-[32px] shrink-0 items-center rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setFitsOnly((v) => !v)}
                aria-pressed={fitsOnly}
                className={`inline-flex min-h-[36px] items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  fitsOnly
                    ? 'border-[var(--forest)]/45 bg-[var(--forest)]/10 text-[var(--forest)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                }`}
              >
                {fitsOnly ? <Check size={13} aria-hidden="true" /> : null}
                <span>Fits my device</span>
              </button>

              <div
                className="inline-flex shrink-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] p-1"
                role="group"
                aria-label="Layout view"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-pressed={viewMode === 'grid'}
                  aria-label="Grid view"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <LayoutGrid size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-pressed={viewMode === 'list'}
                  aria-label="List view"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <List size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Secondary Selects + Collapsible Memory Tuning */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={license}
                onChange={(e) => setLicense(e.target.value as LicenseCategory | 'all')}
                aria-label="Filter by license"
                className="min-h-[36px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--link-wiki)] focus:outline-none"
              >
                {LICENSE_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                value={runtime}
                onChange={(e) => setRuntime(e.target.value as RuntimeId | 'all')}
                aria-label="Filter by runtime"
                className="min-h-[36px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--link-wiki)] focus:outline-none"
              >
                {RUNTIME_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                aria-label="Sort models"
                className="min-h-[36px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--link-wiki)] focus:outline-none"
              >
                <option value="best-match">Sort: Best Match</option>
                <option value="popular">Sort: Popular</option>
                <option value="smallest-download">Sort: Smallest Download</option>
                <option value="newest">Sort: Newest</option>
              </select>

              {tag ? (
                <button
                  type="button"
                  onClick={() => setTag('')}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--link-wiki)]/40 bg-[var(--link-wiki)]/10 px-3 py-1 font-mono text-[11px] font-medium text-[var(--link-wiki)] cursor-pointer"
                >
                  <span>#{tag}</span>
                  <X size={11} aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-3 py-2 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <RotateCcw size={12} aria-hidden="true" />
                  <span>Reset</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => setTuningOpen((v) => !v)}
                aria-expanded={tuningOpen}
                className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <SlidersHorizontal size={12} aria-hidden="true" />
                <span>Advanced memory tuning</span>
                <ChevronDown
                  size={13}
                  className={`transition-transform ${tuningOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {/* Collapsible Advanced Memory Tuning (hidden by default) */}
          {tuningOpen ? (
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 sm:grid-cols-2">
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[var(--text-primary)]">
                  Target Context Length
                </span>
                <div className="flex flex-wrap gap-2">
                  {ADVANCED_CONTEXT_OPTIONS.map((opt) => {
                    const active = prefs.contextLength === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updatePrefs({ contextLength: opt.value })}
                        className={`min-h-[32px] rounded-lg border px-3 py-1 font-mono text-xs tabular-nums transition-colors cursor-pointer ${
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
                  KV Cache Precision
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
                        className={`min-h-[32px] rounded-lg border px-3 py-1 font-mono text-xs transition-colors cursor-pointer ${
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
        </section>

        {/* Results Meta */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <span>
            Showing{' '}
            <strong className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
              {filteredModels.length}
            </strong>{' '}
            of <span className="font-mono tabular-nums">{ALL_MODELS.length}</span> models
          </span>
          {compareSlugs.length > 0 ? (
            <a href="#/compare" className="font-medium wiki-link">
              Compare {compareSlugs.length} selected →
            </a>
          ) : null}
        </div>

        {/* Empty State */}
        {filteredModels.length === 0 ? (
          <div className="editorial-card rounded-2xl p-6 sm:py-12 text-center space-y-3">
            <h2 className="m-0 font-display text-xl font-semibold text-[var(--text-primary)]">
              No models match your filters
            </h2>
            <p className="m-auto max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
              Try loosening your search terms, turning off &ldquo;Fits my device&rdquo;, or resetting
              all filters to browse the full catalog.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={resetFilters}
                className="ow-btn-primary inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Reset filters</span>
              </button>
            </div>
          </div>
        ) : viewMode === 'grid' ? (
          /* Minimalist 2026 Grid View */
          <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {(showAllModels ? filteredModels : filteredModels.slice(0, 24)).map((model) => {
              const pairing = pairingMap[model.slug];
              const isComparing = compareSlugs.includes(model.slug);
              const isInStack = cartModelSlugs.includes(model.slug);
              const modMeta = getModalityMeta(model.modality);
              const friendlyLicense = getFriendlyLicense(model.licenseCategory, model.license);
              const liveSig = getLiveSignalForModel(model.runtimeSpec.hfRepo);

              return (
                <article
                  key={model.slug}
                  className="editorial-card editorial-card-interactive flex min-w-0 flex-col justify-between rounded-2xl p-4 sm:p-6 hover:-translate-y-0.5"
                >
                  <div className="min-w-0 space-y-3">
                    {/* Top Row: Strength pill + Retired/Fit Badge */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <span className="inline-flex max-w-full items-center rounded-full border border-[var(--ultra)]/30 bg-[var(--ultra)]/[0.07] px-3 py-1 text-[11px] font-semibold text-[var(--ultra)]">
                        <span className="truncate">{getStrengthLabel(model.slug, model.modality)}</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {model.deprecatedNote ? (
                          <span
                            title={model.deprecatedNote}
                            className="inline-flex items-center rounded-full border border-[var(--plum)]/35 bg-[var(--plum)]/10 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--plum)]"
                          >
                            Retired
                          </span>
                        ) : null}
                        {pairing ? (
                          <FitBadge status={pairing.bestStatus} size="xs" />
                        ) : null}
                      </div>
                    </div>

                    {/* Title + What it gives you */}
                    <div className="space-y-2">
                      <h2 className="m-0 font-display text-lg font-semibold leading-snug text-[var(--text-primary)]">
                        <a
                          href={`#/model/${model.slug}`}
                          className="text-inherit no-underline hover:text-[var(--link-wiki)]"
                        >
                          {model.name}
                        </a>
                      </h2>
                      <p className="m-0 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {model.summary}
                      </p>
                    </div>

                    {/* Fit & feel + download */}
                    {pairing ? (
                      <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-3 py-3 text-xs">
                        <div className={`flex items-center gap-2 font-semibold ${FEEL_COLOR[pairing.bestStatus]}`}>
                          <Gauge size={12} className="shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {getFeelLabel(pairing.bestStatus, pairing.bestQuant.estimatedTokPerSec, model.contextLength > 0)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                          <Download size={12} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                          <span className="truncate tabular-nums">{getFriendlyDownloadSize(pairing.bestQuant.diskGb)}</span>
                        </div>
                      </div>
                    ) : null}

                    {/* Muted technical footer */}
                    <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                      <span>{model.publisher}</span>
                      <span aria-hidden="true">·</span>
                      <span>{modMeta.shortLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatParams(model.totalParamsB, model.activeParamsB, model.architecture)}</span>
                      {pairing ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{pairing.bestQuant.format}</span>
                        </>
                      ) : null}
                      <span aria-hidden="true">·</span>
                      <span className="font-sans">{friendlyLicense.label}</span>
                      {liveSig && liveSig.downloads > 0 ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span title="30-day Hugging Face Hub pulls">
                            {formatCompactDownloads(liveSig.downloads)} HF pulls
                          </span>
                        </>
                      ) : null}
                    </p>
                  </div>

                  {/* Card Actions */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleCart(model.slug)}
                        aria-pressed={isInStack}
                        className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          isInStack
                            ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                            : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--link-wiki)] hover:text-[var(--link-wiki)]'
                        }`}
                      >
                        {isInStack ? (
                          <>
                            <Check size={12} aria-hidden="true" />
                            <span>In Stack</span>
                          </>
                        ) : (
                          <>
                            <Layers size={12} aria-hidden="true" />
                            <span>+ Add to Stack</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleCompare(model.slug)}
                        aria-pressed={isComparing}
                        className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          isComparing
                            ? 'border-[var(--link-wiki)] bg-[var(--link-wiki)]/10 text-[var(--link-wiki)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {isComparing ? (
                          <>
                            <Check size={12} aria-hidden="true" />
                            <span>Comparing</span>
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
                      className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold wiki-link"
                    >
                      <span>Details</span>
                      <ArrowRight size={12} aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
          {!showAllModels && filteredModels.length > 24 ? (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setShowAllModels(true)}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--signal)] hover:text-[var(--signal)]"
              >
                Show all {filteredModels.length} models
              </button>
            </div>
          ) : null}
          </div>
        ) : (
          /* Minimalist 2026 List View (zero horizontal overflow on mobile) */
          <div className="editorial-card divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl">
            {filteredModels.map((model) => {
              const pairing = pairingMap[model.slug];
              const isComparing = compareSlugs.includes(model.slug);
              const isInStack = cartModelSlugs.includes(model.slug);
              const modMeta = getModalityMeta(model.modality);
              const friendlyLicense = getFriendlyLicense(model.licenseCategory, model.license);

              return (
                <article
                  key={model.slug}
                  className="flex flex-col gap-3 p-4 sm:p-6 transition-colors hover:bg-[var(--bg-subtle)]/55 md:flex-row md:items-center md:justify-between md:gap-4"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="m-0 font-display text-lg font-semibold leading-snug text-[var(--text-primary)]">
                        <a
                          href={`#/model/${model.slug}`}
                          className="text-inherit no-underline hover:text-[var(--link-wiki)]"
                        >
                          {model.name}
                        </a>
                      </h2>
                      {pairing ? <FitBadge status={pairing.bestStatus} size="xs" /> : null}
                      <span className="rounded-full border border-[var(--ultra)]/30 bg-[var(--ultra)]/[0.07] px-2 py-1 text-[11px] font-semibold text-[var(--ultra)]">
                        {getStrengthLabel(model.slug, model.modality)}
                      </span>
                    </div>

                    <p className="m-0 line-clamp-2 text-xs text-[var(--text-primary)]">
                      {model.summary}
                    </p>

                    {pairing ? (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span className={`font-semibold ${FEEL_COLOR[pairing.bestStatus]}`}>
                          {getFeelLabel(pairing.bestStatus, pairing.bestQuant.estimatedTokPerSec, model.contextLength > 0)}
                        </span>
                        <span className="tabular-nums text-[var(--text-secondary)]">
                          {getFriendlyDownloadSize(pairing.bestQuant.diskGb)}
                        </span>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                      <span>{model.publisher}</span>
                      <span>{modMeta.shortLabel}</span>
                      <span>{formatParams(model.totalParamsB, model.activeParamsB, model.architecture)}</span>
                      {pairing ? <span>{pairing.bestQuant.format}</span> : null}
                      <span className="font-sans">{friendlyLicense.label}</span>
                      {model.runtimes.length > 0 ? (
                        <span>{model.runtimes.slice(0, 3).map((r) => RUNTIME_LABELS[r]).join(', ')}</span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCart(model.slug)}
                      aria-pressed={isInStack}
                      className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        isInStack
                          ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--link-wiki)] hover:text-[var(--link-wiki)]'
                      }`}
                    >
                      {isInStack ? (
                        <>
                          <Check size={12} aria-hidden="true" />
                          <span>In Stack</span>
                        </>
                      ) : (
                        <>
                          <Layers size={12} aria-hidden="true" />
                          <span>+ Add to Stack</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleCompare(model.slug)}
                      aria-pressed={isComparing}
                      className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        isComparing
                          ? 'border-[var(--link-wiki)] bg-[var(--link-wiki)]/10 text-[var(--link-wiki)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {isComparing ? (
                        <>
                          <Check size={12} aria-hidden="true" />
                          <span>Comparing</span>
                        </>
                      ) : (
                        <>
                          <Plus size={12} aria-hidden="true" />
                          <span>Compare</span>
                        </>
                      )}
                    </button>

                    <a
                      href={`#/model/${model.slug}`}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] no-underline transition-colors hover:border-[var(--link-wiki)] hover:text-[var(--link-wiki)]"
                    >
                      <span>Read</span>
                      <ArrowRight size={12} aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
