import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Cpu,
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
import { searchModels, type ModelSearchFilters } from '../lib/search';
import { getPlainModelPitch, isThinkingByDefault } from '../lib/plainEnglish';
import { useWiki } from '../context/WikiContext';
import { AtlasHeroPlate } from '../components/AtlasHeroPlate';
import { FitBadge } from '../components/FitBadge';
import {
  CONTEXT_OPTIONS,
  KV_OPTIONS,
  getModalityMeta,
} from '../components/formatters';

type SortKey = 'best-match' | 'popular' | 'smallest-download' | 'newest';
type ViewMode = 'grid' | 'list';
type CapabilityId = 'all' | 'chat' | 'coding' | 'tts' | 'stt' | 'docs' | 'images' | 'video' | 'music';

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
            { value: String(ALL_MODELS.length), label: 'Models' },
            { value: String(hardwareFitCount), label: 'Fit yours' },
            { value: String(filteredModels.length), label: 'Showing' },
          ]}
        />

        {/* Hardware-matched Top Picks shelf */}
        {showStaffPicks && staffPicks.length > 0 ? (
          <section aria-label="Top picks for your hardware" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--signal)]">
                  Top Picks
                </p>
                <h2 className="font-display m-0 mt-1 text-xl font-bold tracking-[-0.025em] text-[var(--text-primary)]">
                  Best starting models for your {hardware.shortName}
                </h2>
              </div>
              <span className="text-xs text-[var(--text-muted)]">
                Matched to your hardware for quality and speed
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {staffPicks.map((pick) => {
                const inCart = cartModelSlugs.includes(pick.model.slug);
                const sizeText = formatCompactSize(pick.pairing.bestQuant.diskGb);
                return (
                  <article
                    key={pick.id}
                    className="editorial-card editorial-card-interactive group flex flex-col justify-between overflow-hidden rounded-2xl p-5 hover:-translate-y-0.5"
                    style={{ borderTop: `2px solid ${pick.accent}` }}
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
                      <h3 className="font-display m-0 mt-2.5 text-[17px] font-bold leading-[1.2] tracking-[-0.025em] text-[var(--text-primary)]">
                        <a
                          href={`#/model/${pick.model.slug}`}
                          className="text-inherit no-underline transition-colors group-hover:text-[var(--signal)]"
                        >
                          {pick.model.name}
                        </a>
                      </h3>
                      <p className="m-0 mt-1.5 line-clamp-2 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
                        {getPlainModelPitch(pick.model)}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3.5">
                      <FitBadge status={pick.pairing.bestStatus} size="xs" inline />
                      <button
                        type="button"
                        onClick={() => toggleCart(pick.model.slug)}
                        aria-pressed={inCart}
                        className={`inline-flex min-h-[32px] items-center gap-1 px-2.5 text-xs font-semibold cursor-pointer ${
                          inCart ? 'ow-btn-selected' : 'ow-btn-secondary'
                        }`}
                      >
                        {inCart ? <Check size={12} aria-hidden="true" /> : <Plus size={12} aria-hidden="true" />}
                        <span>{inCart ? 'In Stack' : 'Add'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Sleek Architectural Filter Bar */}
        <section
          aria-label="Filter model library"
          className="editorial-card rounded-2xl p-3.5 sm:p-4 space-y-3"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              className="thin-scrollbar -mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1 pb-0.5"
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
                    className={`inline-flex min-h-[34px] sm:min-h-[32px] shrink-0 items-center rounded-[8px] border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                        : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFitsOnly((v) => !v)}
                aria-pressed={fitsOnly}
                className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  fitsOnly ? 'ow-btn-selected' : 'ow-btn-secondary'
                }`}
              >
                {fitsOnly ? <Check size={12} aria-hidden="true" /> : null}
                <span>Fits my device</span>
              </button>

              <button
                type="button"
                onClick={() => setTuningOpen((v) => !v)}
                aria-expanded={tuningOpen}
                className={`inline-flex min-h-[34px] items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  tuningOpen || license !== 'all' || runtime !== 'all'
                    ? 'ow-btn-selected'
                    : 'ow-btn-secondary'
                }`}
              >
                <SlidersHorizontal size={12} aria-hidden="true" />
                <span>Filters</span>
                <ChevronDown
                  size={12}
                  className={`transition-transform ${tuningOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              <div
                className="inline-flex shrink-0 rounded-[9px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5"
                role="group"
                aria-label="Layout view"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-pressed={viewMode === 'grid'}
                  aria-label="Grid view"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-[7px] transition-colors cursor-pointer ${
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
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-[7px] transition-colors cursor-pointer ${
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

          {tag || hasActiveFilters ? (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {tag ? (
                <button
                  type="button"
                  onClick={() => setTag('')}
                  className="inline-flex min-h-[28px] items-center gap-1 rounded-[7px] border border-[var(--signal)]/35 bg-[var(--signal)]/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[var(--signal)] cursor-pointer"
                >
                  <span>#{tag}</span>
                  <X size={11} aria-hidden="true" />
                </button>
              ) : null}
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex min-h-[28px] items-center gap-1 rounded-[7px] px-2 py-0.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <RotateCcw size={11} aria-hidden="true" />
                  <span>Reset filters</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {/* Collapsible Filters & Memory Tuning (tucked cleanly away by default) */}
          {tuningOpen ? (
            <div className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="space-y-1.5">
                  <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">License</span>
                  <select
                    value={license}
                    onChange={(e) => setLicense(e.target.value as LicenseCategory | 'all')}
                    aria-label="Filter by license"
                    className="min-h-[36px] w-full rounded-[9px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--signal)] focus:outline-none"
                  >
                    {LICENSE_FILTER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">Runtime</span>
                  <select
                    value={runtime}
                    onChange={(e) => setRuntime(e.target.value as RuntimeId | 'all')}
                    aria-label="Filter by runtime"
                    className="min-h-[36px] w-full rounded-[9px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--signal)] focus:outline-none"
                  >
                    {RUNTIME_FILTER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">Sort</span>
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as SortKey)}
                    aria-label="Sort models"
                    className="min-h-[36px] w-full rounded-[9px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--signal)] focus:outline-none"
                  >
                    <option value="best-match">Best Match</option>
                    <option value="popular">Most Popular</option>
                    <option value="smallest-download">Smallest Download</option>
                    <option value="newest">Newest</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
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
                          className={`min-h-[32px] rounded-[8px] border px-3 py-1 font-mono text-xs tabular-nums transition-colors cursor-pointer ${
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
                  <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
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
                          className={`min-h-[32px] rounded-[8px] border px-3 py-1 font-mono text-xs transition-colors cursor-pointer ${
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
            </div>
          ) : null}
        </section>

        {/* Results section: count tightly coupled (16px) to cards */}
        <section aria-label="Model results" className="space-y-4">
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
              const accent = MODALITY_ACCENT[model.modality];

              return (
                <article
                  key={model.slug}
                  className="editorial-card editorial-card-interactive group flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl p-5 hover:-translate-y-0.5"
                  style={{ borderTop: `2px solid ${accent}` }}
                >
                  <div className="min-w-0 space-y-3">
                    {/* Row 1: Quiet publisher + role | Crisp inline Swiss 4-bar Fit Gauge */}
                    <div className="flex items-center justify-between gap-3">
                      <span className="truncate text-xs font-medium text-[var(--text-muted)]">
                        {model.publisher} · {modMeta.shortLabel}
                        {isThinkingByDefault(model) ? (
                          <span
                            title="Pauses to think before answering (best for hard math & debugging)"
                            className="ml-1.5 font-mono text-[11px] font-medium text-[var(--ochre)]"
                          >
                            · Thinking
                          </span>
                        ) : null}
                        {model.deprecatedNote ? (
                          <span
                            title={model.deprecatedNote}
                            className="ml-1.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-[var(--plum)]"
                          >
                            · Retired
                          </span>
                        ) : null}
                      </span>
                      {pairing ? (
                        <FitBadge status={pairing.bestStatus} size="xs" inline />
                      ) : null}
                    </div>

                    {/* Row 2: Sculptural Display Title + ONE crisp plain-English sentence */}
                    <div className="space-y-1.5">
                      <h2 className="m-0 font-display text-[19px] font-bold leading-[1.2] tracking-[-0.03em] text-[var(--text-primary)]">
                        <a
                          href={`#/model/${model.slug}`}
                          className="text-inherit no-underline transition-colors group-hover:text-[var(--signal)]"
                        >
                          {model.name}
                        </a>
                      </h2>
                      <p className="m-0 line-clamp-2 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
                        {getPlainModelPitch(model)}
                      </p>
                    </div>
                  </div>

                  {/* Row 3 & 4: Clean 3-column Swiss spec strip + serene action footer */}
                  <div className="mt-5 space-y-3.5">
                    {pairing ? (
                      <dl className="m-0 grid grid-cols-3 divide-x divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] py-2.5">
                        <div className="pr-2">
                          <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                            Size
                          </dt>
                          <dd className="m-0 mt-0.5 truncate font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                            {formatCompactSize(pairing.bestQuant.diskGb)}
                          </dd>
                        </div>
                        <div className="px-2.5">
                          <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                            Pace
                          </dt>
                          <dd className={`m-0 mt-0.5 truncate text-xs font-semibold ${FEEL_COLOR[pairing.bestStatus]}`}>
                            {getShortPace(pairing.bestStatus, pairing.bestQuant.estimatedTokPerSec, model.contextLength > 0)}
                          </dd>
                        </div>
                        <div className="pl-2.5">
                          <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                            License
                          </dt>
                          <dd className="m-0 mt-0.5 truncate text-xs font-medium text-[var(--text-secondary)]">
                            {getShortLicense(model.licenseCategory)}
                          </dd>
                        </div>
                      </dl>
                    ) : null}

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => toggleCart(model.slug)}
                        aria-pressed={isInStack}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          isInStack ? 'ow-btn-selected' : 'ow-btn-secondary'
                        }`}
                      >
                        {isInStack ? (
                          <>
                            <Check size={12} aria-hidden="true" />
                            <span>In Stack</span>
                          </>
                        ) : (
                          <>
                            <Plus size={12} aria-hidden="true" />
                            <span>Add</span>
                          </>
                        )}
                      </button>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleCompare(model.slug)}
                          aria-pressed={isComparing}
                          className={`text-xs font-medium transition-colors cursor-pointer ${
                            isComparing
                              ? 'text-[var(--signal)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {isComparing ? 'Comparing' : 'Compare'}
                        </button>
                        <a
                          href={`#/model/${model.slug}`}
                          className="inline-flex min-h-[32px] items-center gap-1 text-xs font-semibold text-[var(--text-primary)] no-underline transition-colors hover:text-[var(--signal)]"
                        >
                          <span>Specs</span>
                          <ArrowRight size={12} aria-hidden="true" />
                        </a>
                      </div>
                    </div>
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
                className="ow-btn-secondary inline-flex min-h-[40px] cursor-pointer items-center gap-2 px-6 py-2 text-xs font-semibold"
              >
                Show all {filteredModels.length} models
              </button>
            </div>
          ) : null}
          </div>
        ) : (
          /* Refined Swiss List View */
          <div className="editorial-card divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl">
            {filteredModels.map((model) => {
              const pairing = pairingMap[model.slug];
              const isComparing = compareSlugs.includes(model.slug);
              const isInStack = cartModelSlugs.includes(model.slug);
              const modMeta = getModalityMeta(model.modality);
              const accent = MODALITY_ACCENT[model.modality];

              return (
                <article
                  key={model.slug}
                  className="group flex flex-col gap-3 p-4 sm:px-6 sm:py-5 transition-colors hover:bg-[var(--bg-subtle)]/55 md:flex-row md:items-center md:justify-between md:gap-6"
                  style={{ borderLeft: `2px solid ${accent}` }}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-xs font-medium text-[var(--text-muted)]">
                        {model.publisher} · {modMeta.shortLabel}
                      </span>
                      {model.deprecatedNote ? (
                        <span
                          title={model.deprecatedNote}
                          className="font-mono text-[11px] font-semibold uppercase tracking-wide text-[var(--plum)]"
                        >
                          Retired
                        </span>
                      ) : null}
                      {pairing ? <FitBadge status={pairing.bestStatus} size="xs" inline /> : null}
                    </div>

                    <h2 className="m-0 font-display text-[17px] font-bold leading-[1.2] tracking-[-0.025em] text-[var(--text-primary)]">
                      <a
                        href={`#/model/${model.slug}`}
                        className="text-inherit no-underline transition-colors group-hover:text-[var(--signal)]"
                      >
                        {model.name}
                      </a>
                    </h2>

                    <p className="m-0 line-clamp-1 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
                      {getPlainModelPitch(model)}
                    </p>

                    {pairing ? (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs">
                        <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                          {formatCompactSize(pairing.bestQuant.diskGb)}
                        </span>
                        <span className={`font-semibold ${FEEL_COLOR[pairing.bestStatus]}`}>
                          {getShortPace(pairing.bestStatus, pairing.bestQuant.estimatedTokPerSec, model.contextLength > 0)}
                        </span>
                        <span className="text-[var(--text-muted)]">
                          {getShortLicense(model.licenseCategory)}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleCart(model.slug)}
                      aria-pressed={isInStack}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        isInStack ? 'ow-btn-selected' : 'ow-btn-secondary'
                      }`}
                    >
                      {isInStack ? (
                        <>
                          <Check size={12} aria-hidden="true" />
                          <span>In Stack</span>
                        </>
                      ) : (
                        <>
                          <Plus size={12} aria-hidden="true" />
                          <span>Add</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleCompare(model.slug)}
                      aria-pressed={isComparing}
                      className={`text-xs font-medium transition-colors cursor-pointer ${
                        isComparing
                          ? 'text-[var(--signal)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {isComparing ? 'Comparing' : 'Compare'}
                    </button>

                    <a
                      href={`#/model/${model.slug}`}
                      className="inline-flex min-h-[34px] items-center gap-1 text-xs font-semibold text-[var(--text-primary)] no-underline transition-colors hover:text-[var(--signal)]"
                    >
                      <span>Specs</span>
                      <ArrowRight size={12} aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        </section>
      </div>
    </div>
  );
}
