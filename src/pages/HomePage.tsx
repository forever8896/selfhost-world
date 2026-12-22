import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  Eye,
  Image as ImageIcon,
  Info,
  Layers,
  LayoutGrid,
  List,
  MessageSquare,
  Mic,
  Plus,
  Radar,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import {
  MODALITIES,
  type LicenseCategory,
  type Modality,
  type ModelEntry,
  type RuntimeId,
} from '../types/model';
import type { FitStatus, HardwareBackend, QuantFitEvaluation } from '../types/hardware';
import { ALL_MODELS, getModelsByModality } from '../data/models';
import { ALL_GUIDES } from '../data/guides';
import { useWiki } from '../context/WikiContext';
import { HARDWARE_PRESETS, getPresetById } from '../lib/hardwarePresets';
import { generateRuntimeRecipes } from '../lib/commands';
import { FitBadge } from '../components/FitBadge';
import { CopyButton } from '../components/CopyButton';
import {
  CONTEXT_OPTIONS,
  KV_OPTIONS,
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
type GoalModality = 'llm' | 'coding' | 'image' | 'audio' | 'reasoning' | 'vision';

interface HomePageProps {
  initialTag?: string;
  initialModality?: Modality | 'all';
}

interface GoalOption {
  id: GoalModality;
  label: string;
  subtitle: string;
  dotClass: string;
  Icon: typeof MessageSquare;
}

const GOAL_OPTIONS: GoalOption[] = [
  {
    id: 'llm',
    label: 'Chat & Writing',
    subtitle: 'Your private ChatGPT',
    dotClass: 'bg-blue-700 dark:bg-blue-400',
    Icon: MessageSquare,
  },
  {
    id: 'coding',
    label: 'Code & Debug',
    subtitle: 'Local dev assistant',
    dotClass: 'bg-indigo-700 dark:bg-indigo-400',
    Icon: Code2,
  },
  {
    id: 'image',
    label: 'Create Images',
    subtitle: 'Art & photos offline',
    dotClass: 'bg-amber-700 dark:bg-amber-400',
    Icon: ImageIcon,
  },
  {
    id: 'audio',
    label: 'Voice & Audio',
    subtitle: 'Speech, TTS & music',
    dotClass: 'bg-orange-700 dark:bg-orange-400',
    Icon: Mic,
  },
  {
    id: 'reasoning',
    label: 'Deep Thinking',
    subtitle: 'Math & complex logic',
    dotClass: 'bg-emerald-700 dark:bg-emerald-400',
    Icon: Brain,
  },
  {
    id: 'vision',
    label: 'Photos & PDFs',
    subtitle: 'Read screenshots & docs',
    dotClass: 'bg-teal-700 dark:bg-teal-400',
    Icon: Eye,
  },
];

const QUICK_DEVICE_CHIPS: { id: string; label: string; shortLabel: string }[] = [
  { id: 'apple-m2-16gb', label: 'MacBook (16 GB)', shortLabel: 'MacBook' },
  { id: 'apple-m3-max-64gb', label: 'MacBook Pro (64 GB)', shortLabel: 'MacBook Pro' },
  { id: 'nvidia-rtx-3060-12gb', label: 'Gaming PC (12 GB)', shortLabel: 'Gaming PC' },
  { id: 'nvidia-rtx-4090-24gb', label: 'RTX 4090 (24 GB)', shortLabel: 'RTX 4090' },
  { id: 'cpu-laptop-16gb', label: 'Regular Laptop (CPU)', shortLabel: 'Regular Laptop' },
];

const MODALITY_DOT_CLASS: Record<Modality, string> = {
  llm: 'bg-blue-700 dark:bg-blue-400',
  coding: 'bg-indigo-700 dark:bg-indigo-400',
  reasoning: 'bg-emerald-700 dark:bg-emerald-400',
  vision: 'bg-teal-700 dark:bg-teal-400',
  image: 'bg-amber-700 dark:bg-amber-400',
  audio: 'bg-orange-700 dark:bg-orange-400',
  video: 'bg-rose-700 dark:bg-rose-400',
  embedding: 'bg-lime-700 dark:bg-lime-400',
  edge: 'bg-slate-600 dark:bg-slate-400',
};

const LICENSE_FILTER_OPTIONS: { value: LicenseCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'All Licenses' },
  { value: 'permissive', label: 'Permissive (Apache / MIT)' },
  { value: 'community', label: 'Community' },
  { value: 'non-commercial', label: 'Non-Commercial' },
];

const RUNTIME_FILTER_OPTIONS: { value: RuntimeId | 'all'; label: string }[] = [
  { value: 'all', label: 'All Runtimes' },
  { value: 'ollama', label: 'Ollama' },
  { value: 'llamacpp', label: 'llama.cpp' },
  { value: 'mlx', label: 'MLX' },
  { value: 'vllm', label: 'vLLM' },
  { value: 'comfyui', label: 'ComfyUI' },
  { value: 'lmstudio', label: 'LM Studio' },
];

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    title: 'Download once, 100% private',
    body: 'Models live as files on your own drive. No subscriptions, no accounts, and nothing you type ever leaves your machine.',
  },
  {
    num: '02',
    title: 'Memory decides what fits',
    body: 'Just like video games, bigger AI models need more memory (RAM or GPU VRAM). We automatically size every model to your computer.',
  },
  {
    num: '03',
    title: 'One free app runs it all',
    body: 'Install Ollama (one terminal command) or LM Studio (point-and-click app), paste the command above, and start chatting in minutes.',
  },
];

function getFriendlyDeviceLabel(id: string, fallbackShortName: string): string {
  const chip = QUICK_DEVICE_CHIPS.find((c) => c.id === id);
  return chip ? chip.label : fallbackShortName;
}

function getFriendlyDeviceShort(id: string, fallbackShortName: string): string {
  const chip = QUICK_DEVICE_CHIPS.find((c) => c.id === id);
  return chip ? chip.shortLabel : fallbackShortName;
}

function formatFriendlyDownload(diskGb: number): string {
  if (diskGb < 1) {
    return `~${Math.max(50, Math.round(diskGb * 1000))} MB download`;
  }
  if (diskGb < 10) {
    return `~${diskGb.toFixed(1)} GB download`;
  }
  return `~${Math.round(diskGb)} GB download`;
}

function formatFriendlyDownloadCompact(diskGb: number): string {
  if (diskGb < 1) {
    return `~${Math.max(50, Math.round(diskGb * 1000))} MB`;
  }
  if (diskGb < 10) {
    return `~${diskGb.toFixed(1)} GB`;
  }
  return `~${Math.round(diskGb)} GB`;
}

function getFriendlySpeedPhrase(
  model: ModelEntry,
  quant: QuantFitEvaluation,
  status: FitStatus,
  backend: HardwareBackend
): string {
  if (status === 'wont-fit') {
    return 'Needs more memory';
  }
  if (model.modality === 'image') {
    if (status === 'partial-offload' || backend === 'cpu') {
      return 'Slow image generation';
    }
    if (quant.speedLabel.startsWith('Fast')) {
      return 'Fast image generation';
    }
    return 'Steady image generation';
  }
  if (model.modality === 'video') {
    return status === 'partial-offload' || backend === 'cpu'
      ? 'Slow video rendering'
      : 'Local video generation';
  }
  if (model.modality === 'audio') {
    return backend === 'cpu' ? 'Near real-time audio' : 'Real-time speech';
  }
  if (model.modality === 'embedding') {
    return 'Instant document indexing';
  }
  const tps = quant.estimatedTokPerSec;
  if (tps >= 45) return 'Instant, snappy replies';
  if (tps >= 20) return 'Smooth reading speed';
  if (tps >= 10) return 'Comfortable chat pace';
  if (tps >= 5) return 'Steady reading pace';
  return 'Slower, thoughtful pace';
}

function getFriendlyFitSentence(
  status: FitStatus,
  deviceShort: string,
  backend: HardwareBackend
): { text: string; toneClass: string; prefix: string } {
  if (status === 'runs-great') {
    return {
      prefix: '✓',
      text: `Runs smoothly on your ${deviceShort}`,
      toneClass: 'text-emerald-800 dark:text-emerald-300',
    };
  }
  if (status === 'tight-fit') {
    return {
      prefix: '◐',
      text: `Fits tightly on your ${deviceShort}`,
      toneClass: 'text-amber-800 dark:text-amber-300',
    };
  }
  if (status === 'partial-offload') {
    return {
      prefix: '◐',
      text:
        backend === 'cpu'
          ? 'Runs on CPU memory'
          : `Runs with system RAM help on ${deviceShort}`,
      toneClass: 'text-orange-800 dark:text-orange-300',
    };
  }
  return {
    prefix: '○',
    text: `Needs more memory than ${deviceShort}`,
    toneClass: 'text-rose-800 dark:text-rose-300',
  };
}

function getPlainFitPill(status: FitStatus): { label: string; className: string } {
  if (status === 'runs-great') {
    return {
      label: 'Runs Great',
      className:
        'border-emerald-200 bg-emerald-50/90 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300',
    };
  }
  if (status === 'tight-fit') {
    return {
      label: 'Tight Fit',
      className:
        'border-amber-200 bg-amber-50/90 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300',
    };
  }
  if (status === 'partial-offload') {
    return {
      label: 'Runs on CPU/RAM',
      className:
        'border-orange-200 bg-orange-50/90 text-orange-900 dark:border-orange-800/70 dark:bg-orange-950/50 dark:text-orange-300',
    };
  }
  return {
    label: 'Needs Larger GPU',
    className:
      'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]',
  };
}

function getFriendlyLicenseTag(model: ModelEntry): string {
  if (model.licenseCategory === 'permissive') {
    return model.license.length <= 14 ? `Free · ${model.license}` : 'Free · Open License';
  }
  if (model.licenseCategory === 'community') {
    return 'Free · Community';
  }
  if (model.licenseCategory === 'non-commercial') {
    return 'Personal Use';
  }
  return LICENSE_LABELS[model.licenseCategory];
}

function collapseCommandToOneLine(raw: string): string {
  const withoutContinuations = raw.replace(/\\\s*\n\s*/g, ' ');
  const lines = withoutContinuations
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));
  if (lines.length > 0) return lines[0];
  return raw.trim().split('\n')[0] ?? raw.trim();
}

interface EditorialPick {
  role: 'best-overall' | 'fastest-lightest' | 'most-capable';
  badgeLabel: string;
  model: ModelEntry;
}

export function HomePage({ initialTag = '', initialModality = 'all' }: HomePageProps) {
  const {
    hardware,
    setHardware,
    prefs,
    updatePrefs,
    pairingMap,
    compareSlugs,
    toggleCompare,
    detectionResult,
    isDetecting,
    runAutoDetect,
    setHardwareModalOpen,
  } = useWiki();

  // Beat 1 & 2 interactive state
  const [selectedGoal, setSelectedGoal] = useState<GoalModality>(
    initialModality !== 'all' &&
      (['llm', 'coding', 'image', 'audio', 'reasoning', 'vision'] as string[]).includes(
        initialModality
      )
      ? (initialModality as GoalModality)
      : 'llm'
  );
  const [showDetectionNotice, setShowDetectionNotice] = useState(false);

  // Beat 3 encyclopedia filter state
  const [modality, setModality] = useState<Modality | 'all'>(initialModality);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTag, setActiveTag] = useState(initialTag);
  const [fitsOnly, setFitsOnly] = useState(false);
  const [licenseFilter, setLicenseFilter] = useState<LicenseCategory | 'all'>('all');
  const [runtimeFilter, setRuntimeFilter] = useState<RuntimeId | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortKey>('best-fit');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [openQuickRunSlug, setOpenQuickRunSlug] = useState<string | null>(null);
  const [showAdvancedMemory, setShowAdvancedMemory] = useState(false);

  useEffect(() => {
    setActiveTag(initialTag);
  }, [initialTag]);

  useEffect(() => {
    setModality(initialModality);
  }, [initialModality]);

  const activeGoalMeta =
    GOAL_OPTIONS.find((g) => g.id === selectedGoal) ?? GOAL_OPTIONS[0];
  const friendlyDeviceFull = getFriendlyDeviceLabel(hardware.id, hardware.shortName);
  const friendlyDeviceShort = getFriendlyDeviceShort(hardware.id, hardware.shortName);
  const isQuickChipDevice = QUICK_DEVICE_CHIPS.some((c) => c.id === hardware.id);

  const handleAutoDetect = async () => {
    await runAutoDetect();
    setShowDetectionNotice(true);
  };

  // Catalog stats
  const catalogStats = useMemo(() => {
    let runsGreat = 0;
    let tightFit = 0;
    for (const m of ALL_MODELS) {
      const status = pairingMap[m.slug]?.bestStatus;
      if (status === 'runs-great') runsGreat += 1;
      else if (status === 'tight-fit') tightFit += 1;
    }
    return {
      totalModels: ALL_MODELS.length,
      fitsNow: runsGreat + tightFit,
      runsGreat,
      tightFit,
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

  // Top 3 Editorial Picks for Selected Goal + Active Device
  const topThreePicks = useMemo<EditorialPick[]>(() => {
    const primaryMatches = ALL_MODELS.filter(
      (m) => m.modality === selectedGoal || m.secondaryModalities?.includes(selectedGoal)
    );
    // For Chat & Writing on smaller machines, include edge models so CPU/8GB laptops get 3 great fitting picks
    const candidates =
      selectedGoal === 'llm'
        ? [
            ...primaryMatches,
            ...ALL_MODELS.filter(
              (m) =>
                m.modality === 'edge' && !primaryMatches.some((pm) => pm.slug === m.slug)
            ),
          ]
        : primaryMatches;

    const isFitting = (m: ModelEntry) => {
      const st = pairingMap[m.slug]?.bestStatus;
      return st === 'runs-great' || st === 'tight-fit';
    };

    const scoreForOverall = (m: ModelEntry) => {
      const p = pairingMap[m.slug];
      const fit = p?.fitScore ?? 0;
      const primaryBonus = m.modality === selectedGoal ? 12 : 0;
      const popBonus = Math.max(0, 35 - (m.popularity ?? 35)) * 0.45;
      return fit + primaryBonus + popBonus;
    };

    const fittingPool = candidates.filter(isFitting);
    const workingPool = fittingPool.length >= 3 ? fittingPool : candidates;

    // 1. Best Overall
    const sortedBest = [...workingPool].sort((a, b) => scoreForOverall(b) - scoreForOverall(a));
    const bestOverall = sortedBest[0];
    if (!bestOverall) return [];

    // 2. Fastest & Lightest (smallest download among remaining fitting picks)
    const remainingAfterBest = workingPool.filter((m) => m.slug !== bestOverall.slug);
    const remainingFitting = remainingAfterBest.filter(isFitting);
    const lightPool = remainingFitting.length > 0 ? remainingFitting : remainingAfterBest;
    const sortedLight = [...lightPool].sort((a, b) => {
      const qa = pairingMap[a.slug]?.bestQuant;
      const qb = pairingMap[b.slug]?.bestQuant;
      const diskDiff = (qa?.diskGb ?? 999) - (qb?.diskGb ?? 999);
      if (Math.abs(diskDiff) > 0.35) return diskDiff;
      return (qb?.estimatedTokPerSec ?? 0) - (qa?.estimatedTokPerSec ?? 0);
    });
    const fastestLightest = sortedLight[0];

    // 3. Most Capable (highest parameter count that still fits, or closest runner-up)
    const pickedSlugs = new Set<string>(
      [bestOverall.slug, fastestLightest?.slug].filter((s): s is string => Boolean(s))
    );
    const remainingAll = candidates.filter((m) => !pickedSlugs.has(m.slug));
    const remainingCapableFitting = remainingAll.filter(isFitting);
    const capablePool =
      remainingCapableFitting.length > 0 ? remainingCapableFitting : remainingAll;
    const sortedCapable = [...capablePool].sort((a, b) => {
      const primaryDiff =
        (b.modality === selectedGoal ? 1 : 0) - (a.modality === selectedGoal ? 1 : 0);
      if (primaryDiff !== 0) return primaryDiff;
      const paramDiff = b.totalParamsB - a.totalParamsB;
      if (Math.abs(paramDiff) > 0.2) return paramDiff;
      return (pairingMap[b.slug]?.fitScore ?? 0) - (pairingMap[a.slug]?.fitScore ?? 0);
    });
    const mostCapable = sortedCapable[0];

    const picks: EditorialPick[] = [
      {
        role: 'best-overall',
        badgeLabel: 'Best Overall',
        model: bestOverall,
      },
    ];
    if (fastestLightest) {
      picks.push({
        role: 'fastest-lightest',
        badgeLabel: 'Fastest & Lightest',
        model: fastestLightest,
      });
    }
    if (mostCapable) {
      picks.push({
        role: 'most-capable',
        badgeLabel: 'Most Capable',
        model: mostCapable,
      });
    }
    return picks;
  }, [selectedGoal, pairingMap]);

  // Filtered and sorted encyclopedia models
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

  // Single-line beginner-friendly copy command for editorial showcase cards
  const getOneLineCommand = (model: ModelEntry): { runtimeLabel: string; cmd: string } => {
    const pairing = pairingMap[model.slug];
    const quantObj =
      model.quants.find((q) => q.format === pairing?.bestQuant.format) ?? model.quants[0];
    const recipes = generateRuntimeRecipes(model, quantObj, hardware, prefs);

    // Prefer Ollama for instant 1-line familiarity when supported, then MLX on Mac, then ComfyUI/first recipe
    const ollamaRecipe = recipes.find((r) => r.runtime === 'ollama');
    const mlxRecipe =
      hardware.backend === 'metal' ? recipes.find((r) => r.runtime === 'mlx') : undefined;
    const comfyRecipe = recipes.find((r) => r.runtime === 'comfyui');
    const chosen =
      (model.modality === 'image' || model.modality === 'video' ? comfyRecipe : undefined) ??
      ollamaRecipe ??
      mlxRecipe ??
      recipes[0];

    if (chosen) {
      return {
        runtimeLabel: chosen.label,
        cmd: collapseCommandToOneLine(chosen.runCmd),
      };
    }

    if (model.runtimeSpec.customCli) {
      return {
        runtimeLabel: 'CLI',
        cmd: collapseCommandToOneLine(model.runtimeSpec.customCli),
      };
    }

    return {
      runtimeLabel: 'Hugging Face',
      cmd: `huggingface-cli download ${model.runtimeSpec.hfRepo}`,
    };
  };

  const getQuickRunCommand = (model: ModelEntry): { label: string; cmd: string } => {
    const pairing = pairingMap[model.slug];
    const quantObj =
      model.quants.find((q) => q.format === pairing?.bestQuant.format) ?? model.quants[0];
    const recipes = generateRuntimeRecipes(model, quantObj, hardware, prefs);
    const primary = recipes[0];
    return {
      label: primary ? primary.label : quantObj.format,
      cmd:
        primary?.runCmd ??
        model.runtimeSpec.customCli ??
        `huggingface-cli download ${model.runtimeSpec.hfRepo}`,
    };
  };

  return (
    <div className="min-w-0">
      {/* =================================================================== */}
      {/* BEAT 1 — MAGAZINE EDITORIAL HERO + 2-STEP GUIDED MATCHER            */}
      {/* =================================================================== */}
      <section className="editorial-hero-wash border-b border-[var(--border-hairline)]">
        <div className="mx-auto max-w-7xl px-3 pt-6 pb-7 sm:px-6 sm:pt-8 sm:pb-9 space-y-5 sm:space-y-6">
          {/* Masthead Headline */}
          <div className="mx-auto max-w-3xl text-center space-y-2.5 sm:space-y-3">
            <p className="font-mono text-[10.5px] sm:text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
              OpenWeights Wiki · Free, Private AI on Your Own Hardware
            </p>
            <h1 className="editorial-headline text-[32px] font-medium text-[var(--text-primary)] sm:text-[46px] lg:text-[52px]">
              Run powerful AI privately on your own computer.
            </h1>
            <p className="mx-auto max-w-2xl text-[14.5px] leading-relaxed text-[var(--text-secondary)] sm:text-[16px]">
              Discover the best free, open-weights AI models matched automatically to your laptop
              or GPU — explained in plain English with one-click setup commands.
            </p>
          </div>

          {/* Interactive 2-Step Guided Matcher Card */}
          <div className="editorial-card mx-auto max-w-5xl rounded-2xl p-4 sm:p-5 lg:p-6 space-y-4">
            {/* Step 1: Plain-English Goal Picker */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                  1. What do you want to do?
                </h2>
                <span className="hidden sm:inline text-xs text-[var(--text-muted)]">
                  Pick a goal to see your top 3 picks below
                </span>
              </div>

              <div
                className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6"
                role="radiogroup"
                aria-label="Choose your AI goal"
              >
                {GOAL_OPTIONS.map((goal) => {
                  const active = selectedGoal === goal.id;
                  const Icon = goal.Icon;
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSelectedGoal(goal.id)}
                      className={`group flex flex-col items-start rounded-xl border p-3 text-left transition-all duration-200 cursor-pointer ${
                        active
                          ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-sm'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-page)]/65 text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1.5">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                            active
                              ? 'bg-white/14 text-[var(--bg-surface)] dark:bg-black/15'
                              : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
                        </span>
                        <span
                          className={`h-2 w-2 rounded-full ${
                            active ? 'bg-emerald-400 dark:bg-emerald-600' : goal.dotClass
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                      <span className="mt-2.5 text-[13px] font-semibold leading-tight">
                        {goal.label}
                      </span>
                      <span
                        className={`mt-0.5 text-[11px] leading-snug ${
                          active ? 'opacity-78' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {goal.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Hairline Divider */}
            <div className="border-t border-[var(--border-hairline)]" />

            {/* Step 2: Friendly Device Switcher */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                  2. What machine are you using?
                </h2>
                <button
                  type="button"
                  onClick={() => setHardwareModalOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-medium wiki-link cursor-pointer"
                >
                  <span>All {HARDWARE_PRESETS.length} devices &amp; custom</span>
                  <ArrowRight size={12} aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Auto-Detect Button */}
                <button
                  type="button"
                  disabled={isDetecting}
                  onClick={() => void handleAutoDetect()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-cobalt)] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-all duration-200 hover:opacity-92 disabled:opacity-60 cursor-pointer"
                >
                  <Radar
                    size={13}
                    className={isDetecting ? 'animate-spin' : ''}
                    aria-hidden="true"
                  />
                  <span>{isDetecting ? 'Checking your machine…' : 'Auto-Detect My Device'}</span>
                </button>

                {/* 5 Friendly Quick Device Chips */}
                {QUICK_DEVICE_CHIPS.map((chip) => {
                  const preset = getPresetById(chip.id);
                  if (!preset) return null;
                  const active = hardware.id === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => {
                        setHardware(preset);
                        setShowDetectionNotice(false);
                      }}
                      className={`rounded-full border px-3.5 py-2 text-xs font-medium transition-all duration-200 cursor-pointer ${
                        active
                          ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]/80 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}

                {/* Active custom / non-quick device indicator */}
                {!isQuickChipDevice ? (
                  <button
                    type="button"
                    onClick={() => setHardwareModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--text-primary)] bg-[var(--text-primary)] px-3.5 py-2 text-xs font-medium text-[var(--bg-surface)] cursor-pointer"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 dark:bg-emerald-600" />
                    <span>{hardware.shortName}</span>
                  </button>
                ) : null}
              </div>

              {/* Warm Auto-Detect Confirmation Banner */}
              {showDetectionNotice && detectionResult ? (
                <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-100">
                  <div className="flex min-w-0 items-start gap-2">
                    <Info
                      size={14}
                      className="mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 space-y-1.5">
                      <p className="m-0 leading-relaxed">
                        <strong className="font-semibold">Matched to {hardware.name}.</strong>{' '}
                        {detectionResult.explanation}
                      </p>
                      {detectionResult.suggestedPresetIds.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] opacity-75">Or pick another size:</span>
                          {detectionResult.suggestedPresetIds.map((pid) => {
                            const preset = getPresetById(pid);
                            if (!preset) return null;
                            const active = hardware.id === preset.id;
                            return (
                              <button
                                key={pid}
                                type="button"
                                onClick={() => setHardware(preset)}
                                className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                                  active
                                    ? 'border-emerald-700 bg-emerald-700 text-white'
                                    : 'border-emerald-300 bg-white/80 text-emerald-950 hover:bg-white dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-100'
                                }`}
                              >
                                {preset.shortName}
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowDetectionNotice(false)}
                    aria-label="Dismiss detection note"
                    className="shrink-0 opacity-65 hover:opacity-100 cursor-pointer"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div className="mx-auto max-w-7xl px-3 py-7 sm:px-6 sm:py-9 space-y-14 sm:space-y-16">
        {/* =================================================================== */}
        {/* BEAT 2 — IMMEDIATE VALUE: TOP 3 EDITORIAL PICKS                     */}
        {/* =================================================================== */}
        <section aria-labelledby="best-picks-heading" className="space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Instant Recommendation · Tailored to Your Machine
              </p>
              <h2
                id="best-picks-heading"
                className="editorial-headline text-2xl font-medium text-[var(--text-primary)] sm:text-[32px]"
              >
                Best Picks for Your {friendlyDeviceFull}{' '}
                <span className="text-[var(--text-muted)]">·</span>{' '}
                <span className="italic">{activeGoalMeta.label}</span>
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setModality(selectedGoal);
                document.getElementById('browse-all-models')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1 self-start text-xs font-semibold wiki-link sm:self-auto cursor-pointer"
            >
              <span>See all {activeGoalMeta.label.toLowerCase()} models</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </div>

          {/* 3 Showcase Editorial Cards */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {topThreePicks.map((pick) => {
              const { model, role, badgeLabel } = pick;
              const pairing = pairingMap[model.slug];
              const bestQuant = pairing?.bestQuant;
              const status = pairing?.bestStatus ?? 'runs-great';
              const verdict = getFriendlyFitSentence(
                status,
                friendlyDeviceShort,
                hardware.backend
              );
              const downloadText = bestQuant
                ? formatFriendlyDownload(bestQuant.diskGb)
                : '';
              const speedText = bestQuant
                ? getFriendlySpeedPhrase(model, bestQuant, status, hardware.backend)
                : '';
              const oneLine = getOneLineCommand(model);

              const isBestOverall = role === 'best-overall';
              const ribbonStyle =
                role === 'best-overall'
                  ? 'border-emerald-200/90 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/55 dark:text-emerald-300'
                  : role === 'fastest-lightest'
                  ? 'border-amber-200/90 bg-amber-50 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'border-blue-200/90 bg-blue-50 text-blue-900 dark:border-blue-800/70 dark:bg-blue-950/50 dark:text-blue-300';

              return (
                <article
                  key={model.slug}
                  className={`editorial-card editorial-card-interactive flex min-w-0 flex-col justify-between rounded-2xl p-5 sm:p-6 ${
                    isBestOverall
                      ? 'ring-1 ring-emerald-700/18 dark:ring-emerald-400/20'
                      : ''
                  }`}
                >
                  <div className="space-y-4">
                    {/* Role Ribbon + Publisher */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight ${ribbonStyle}`}
                      >
                        {role === 'best-overall' ? (
                          <Sparkles size={11} aria-hidden="true" />
                        ) : role === 'fastest-lightest' ? (
                          <Zap size={11} aria-hidden="true" />
                        ) : (
                          <span aria-hidden="true" className="text-[10px]">
                            ◆
                          </span>
                        )}
                        <span>{badgeLabel}</span>
                      </span>
                      <span className="text-xs font-medium text-[var(--text-muted)]">
                        {model.publisher}
                      </span>
                    </div>

                    {/* Serif Model Title & Plain-English Summary */}
                    <div className="space-y-1.5">
                      <h3 className="font-serif text-[23px] font-medium leading-tight tracking-[-0.015em] text-[var(--text-primary)]">
                        <a
                          href={`#/model/${model.slug}`}
                          className="text-[var(--text-primary)] no-underline transition-colors hover:text-[var(--link-wiki)]"
                        >
                          {model.name}
                        </a>
                      </h3>
                      <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)] line-clamp-2">
                        {model.summary}
                      </p>
                    </div>

                    {/* Jargon-Free Verdict Strip */}
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/85 px-3.5 py-3 space-y-1">
                      <p className={`m-0 text-[13px] font-semibold ${verdict.toneClass}`}>
                        <span className="mr-1.5" aria-hidden="true">
                          {verdict.prefix}
                        </span>
                        {verdict.text}
                      </p>
                      <p className="m-0 text-xs text-[var(--text-secondary)]">
                        {downloadText}
                        {speedText ? ` · ${speedText}` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Instant 1-Click Copy Command Bar + Guide Link */}
                  <div className="mt-5 space-y-3 pt-1">
                    <div className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-code)] p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                          <Terminal size={11} aria-hidden="true" />
                          <span>Run with {oneLine.runtimeLabel}</span>
                        </span>
                        <CopyButton text={oneLine.cmd} size="xs" />
                      </div>
                      <pre className="thin-scrollbar m-0 overflow-x-auto font-mono text-[12px] leading-snug text-[var(--text-primary)]">
                        <code>{oneLine.cmd}</code>
                      </pre>
                    </div>

                    <div className="flex items-center justify-between pt-0.5">
                      <a
                        href={`#/model/${model.slug}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold wiki-link"
                      >
                        <span>Read plain-English guide &amp; all runtimes</span>
                        <ArrowRight size={12} aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Calm Beginner Strip: "New to running AI locally? How it works in 3 steps" */}
          <div className="editorial-card rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="font-serif text-lg font-medium text-[var(--text-primary)] sm:text-xl">
                New to running AI locally? How it works in 3 steps
              </h3>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold">
                <a href="#/guides" className="inline-flex items-center gap-1 wiki-link">
                  <span>Read the Beginner Guides</span>
                  <ArrowRight size={12} aria-hidden="true" />
                </a>
                <a href="#/glossary" className="inline-flex items-center gap-1 wiki-link">
                  <span>Plain-English Glossary</span>
                  <ArrowRight size={12} aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {HOW_IT_WORKS_STEPS.map((step) => (
                <div
                  key={step.num}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]/70 p-4 space-y-1.5"
                >
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-xs font-semibold text-[var(--accent-ochre)]">
                      {step.num}
                    </span>
                    <h4 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                      {step.title}
                    </h4>
                  </div>
                  <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* =================================================================== */}
        {/* BEAT 3 — THE COMPLETE OPEN-WEIGHTS ENCYCLOPEDIA (ALL 54 MODELS)     */}
        {/* =================================================================== */}
        <section
          id="browse-all-models"
          aria-labelledby="encyclopedia-heading"
          className="border-t border-[var(--border-hairline)] pt-10 sm:pt-12 space-y-6"
        >
          {/* Section Header */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Complete Reference Index
              </p>
              <h2
                id="encyclopedia-heading"
                className="editorial-headline text-2xl font-medium text-[var(--text-primary)] sm:text-[34px]"
              >
                Browse All {ALL_MODELS.length} Models
              </h2>
            </div>
            <p className="m-0 text-sm text-[var(--text-secondary)]">
              <strong className="font-semibold text-emerald-800 dark:text-emerald-300 tabular-nums">
                {catalogStats.fitsNow} fit your current device
              </strong>{' '}
              <span className="text-[var(--text-muted)]">({friendlyDeviceFull})</span>
            </p>
          </div>

          {/* Calm Modality Pills */}
          <div
            className="thin-scrollbar flex gap-1.5 overflow-x-auto pb-1"
            role="tablist"
            aria-label="Filter encyclopedia by modality"
          >
            <button
              type="button"
              role="tab"
              aria-selected={modality === 'all'}
              onClick={() => setModality('all')}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all duration-200 cursor-pointer ${
                modality === 'all'
                  ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>All Models</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  modality === 'all' ? 'opacity-75' : 'text-[var(--text-muted)]'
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
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all duration-200 cursor-pointer ${
                    active
                      ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? 'bg-current opacity-85' : MODALITY_DOT_CLASS[mod.id]
                    }`}
                    aria-hidden="true"
                  />
                  <span>{mod.shortLabel}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'opacity-75' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {modalityCounts[mod.id] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Clean Filter Bar */}
          <div className="editorial-card rounded-2xl p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
              {/* Instant Search Input */}
              <div className="relative flex-1 min-w-0">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search models, publishers, tags, runtimes..."
                  aria-label="Search models"
                  className="w-full rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] py-2 pl-10 pr-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent-cobalt)] focus:outline-none"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              {/* Fits My Device Pill Toggle */}
              <button
                type="button"
                onClick={() => setFitsOnly((v) => !v)}
                aria-pressed={fitsOnly}
                className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                  fitsOnly
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Check size={14} aria-hidden="true" />
                <span>Fits my device ({catalogStats.fitsNow})</span>
              </button>
            </div>

            {/* Secondary Facets + Sort + View Mode + Collapsible Advanced Memory Tuning */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by license"
                  value={licenseFilter}
                  onChange={(e) => setLicenseFilter(e.target.value as LicenseCategory | 'all')}
                  className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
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
                  className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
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
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-cobalt)] bg-[var(--accent-cobalt)]/10 px-2.5 py-1 font-mono text-xs text-[var(--accent-cobalt)] cursor-pointer"
                  >
                    <span>#{activeTag}</span>
                    <X size={12} aria-hidden="true" />
                  </button>
                ) : null}

                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium wiki-link cursor-pointer"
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
                    className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    <option value="best-fit">Best Fit for My Device</option>
                    <option value="popular">Featured / Popular</option>
                    <option value="smallest-vram">Smallest Download</option>
                    <option value="newest">Newest</option>
                    <option value="largest-context">Longest Memory</option>
                  </select>
                </div>

                {/* Cards / Table Switch */}
                <div
                  className="inline-flex rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5"
                  role="group"
                  aria-label="View mode"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('cards')}
                    aria-pressed={viewMode === 'cards'}
                    title="Card grid view"
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      viewMode === 'cards'
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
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
                    title="Encyclopedia table view"
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      viewMode === 'table'
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <List size={13} aria-hidden="true" />
                    <span className="hidden sm:inline">Table</span>
                  </button>
                </div>

                {/* Progressive Disclosure for Advanced Memory Controls */}
                <button
                  type="button"
                  onClick={() => setShowAdvancedMemory((v) => !v)}
                  aria-expanded={showAdvancedMemory}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <SlidersHorizontal size={12} aria-hidden="true" />
                  <span>Advanced memory tuning</span>
                  {showAdvancedMemory ? (
                    <ChevronUp size={12} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={12} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Collapsible Context & KV Cache Panel */}
            {showAdvancedMemory ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/80 px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="home-adv-ctx"
                      className="text-[11px] font-medium text-[var(--text-muted)]"
                    >
                      Context window:
                    </label>
                    <select
                      id="home-adv-ctx"
                      value={prefs.contextLength}
                      onChange={(e) => updatePrefs({ contextLength: Number(e.target.value) })}
                      className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-xs text-[var(--text-primary)]"
                    >
                      {CONTEXT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      KV Cache:
                    </span>
                    <div className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5">
                      {KV_OPTIONS.map((opt) => {
                        const active = prefs.kvCacheQuant === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => updatePrefs({ kvCacheQuant: opt.value })}
                            title={opt.hint}
                            className={`rounded px-2 py-0.5 font-mono text-[11px] transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--bg-subtle)] font-semibold text-[var(--text-primary)]'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <span className="text-[11px] text-[var(--text-muted)]">
                  Longer context holds bigger documents in memory; Q8/Q4 KV cache saves RAM.
                </span>
              </div>
            ) : null}
          </div>

          {/* Quiet Results Count Line */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
            <p className="m-0">
              Showing{' '}
              <strong className="font-semibold tabular-nums text-[var(--text-primary)]">
                {filteredModels.length}
              </strong>{' '}
              of <span className="tabular-nums">{ALL_MODELS.length}</span> models
              {modality !== 'all' ? (
                <>
                  {' '}
                  in{' '}
                  <strong className="text-[var(--text-primary)]">
                    {getModalityMeta(modality).label}
                  </strong>
                </>
              ) : null}
            </p>
            <button
              type="button"
              onClick={() => setHardwareModalOpen(true)}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline cursor-pointer"
            >
              Sizing for {hardware.name}
            </button>
          </div>

          {/* Model Grid / Table / Empty State */}
          {filteredModels.length === 0 ? (
            <div className="editorial-card rounded-2xl px-6 py-14 text-center space-y-3">
              <p className="font-serif text-2xl font-medium text-[var(--text-primary)]">
                No matching models found
              </p>
              <p className="mx-auto max-w-md text-sm text-[var(--text-secondary)]">
                Try clearing your search, turning off the device-fit filter, or switching to
                another category.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--text-primary)] px-4 py-2 text-xs font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90 cursor-pointer"
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Reset all filters</span>
              </button>
            </div>
          ) : viewMode === 'cards' ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredModels.map((model) => {
                const pairing = pairingMap[model.slug];
                const isComparing = compareSlugs.includes(model.slug);
                const isQuickRunOpen = openQuickRunSlug === model.slug;
                const quickRun = isQuickRunOpen ? getQuickRunCommand(model) : null;
                const modMeta = getModalityMeta(model.modality);
                const fitPill = pairing ? getPlainFitPill(pairing.bestStatus) : null;
                const compactDownload = pairing
                  ? formatFriendlyDownloadCompact(pairing.bestQuant.diskGb)
                  : '';
                const speedHint = pairing
                  ? getFriendlySpeedPhrase(
                      model,
                      pairing.bestQuant,
                      pairing.bestStatus,
                      hardware.backend
                    )
                  : '';

                return (
                  <article
                    key={model.slug}
                    className="editorial-card editorial-card-interactive flex min-w-0 flex-col justify-between rounded-2xl p-5"
                  >
                    <div className="space-y-3">
                      {/* Top Category Dot + Publisher / License */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
                          <span
                            className={`h-2 w-2 rounded-full ${MODALITY_DOT_CLASS[model.modality]}`}
                            aria-hidden="true"
                          />
                          <span>{modMeta.shortLabel}</span>
                        </span>
                        <span className="text-[var(--text-muted)]">
                          {model.publisher} · {getFriendlyLicenseTag(model)}
                        </span>
                      </div>

                      {/* Serif Title */}
                      <h3 className="font-serif text-[21px] font-medium leading-snug tracking-[-0.015em] text-[var(--text-primary)]">
                        <a
                          href={`#/model/${model.slug}`}
                          className="text-[var(--text-primary)] no-underline transition-colors hover:text-[var(--link-wiki)]"
                        >
                          {model.name}
                        </a>
                      </h3>

                      {/* Plain-English Fit Pill + Friendly Speed */}
                      {pairing && fitPill ? (
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${fitPill.className}`}
                          >
                            <span>{fitPill.label}</span>
                            <span className="opacity-75">· {compactDownload}</span>
                          </span>
                          <span className="text-xs text-[var(--text-muted)]">{speedHint}</span>
                        </div>
                      ) : null}

                      {/* 1 Crisp Sentence Summary */}
                      <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
                        {model.summary}
                      </p>

                      {/* First Best For Note */}
                      {model.goodFor[0] ? (
                        <p className="border-l-2 border-[var(--border-strong)] pl-3 text-xs leading-relaxed text-[var(--text-muted)]">
                          <span className="font-semibold text-[var(--text-secondary)]">
                            Best for:
                          </span>{' '}
                          {model.goodFor[0]}
                        </p>
                      ) : null}
                    </div>

                    {/* Airy Card Footer */}
                    <div className="mt-5 space-y-2.5 border-t border-[var(--border-hairline)] pt-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenQuickRunSlug(isQuickRunOpen ? null : model.slug)
                            }
                            aria-expanded={isQuickRunOpen}
                            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-2.5 py-1 text-[11.5px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] cursor-pointer"
                          >
                            <Terminal size={11} aria-hidden="true" />
                            <span>Command</span>
                            {isQuickRunOpen ? (
                              <ChevronUp size={11} aria-hidden="true" />
                            ) : (
                              <ChevronDown size={11} aria-hidden="true" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleCompare(model.slug)}
                            aria-pressed={isComparing}
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer ${
                              isComparing
                                ? 'border-[var(--accent-cobalt)] bg-[var(--accent-cobalt)]/10 text-[var(--accent-cobalt)]'
                                : 'border-transparent text-[var(--text-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {isComparing ? (
                              <>
                                <Check size={11} aria-hidden="true" />
                                <span>Comparing</span>
                              </>
                            ) : (
                              <>
                                <Plus size={11} aria-hidden="true" />
                                <span>Compare</span>
                              </>
                            )}
                          </button>
                        </div>

                        <a
                          href={`#/model/${model.slug}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold wiki-link"
                        >
                          <span>Full Guide</span>
                          <ArrowRight size={12} aria-hidden="true" />
                        </a>
                      </div>

                      {quickRun ? (
                        <div className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-code)] p-2.5 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-mono text-[10.5px] font-medium text-[var(--text-muted)]">
                              {quickRun.label}
                            </span>
                            <CopyButton text={quickRun.cmd} size="xs" />
                          </div>
                          <pre className="thin-scrollbar m-0 overflow-x-auto font-mono text-[11.5px] leading-relaxed text-[var(--text-primary)]">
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
            /* Clean Encyclopedia Index Table View */
            <div className="editorial-card overflow-hidden rounded-2xl">
              <div className="thin-scrollbar overflow-x-auto">
                <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/85 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="px-4 py-3">Model</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Size</th>
                      <th className="px-4 py-3">Context</th>
                      <th className="px-4 py-3">Fit on {friendlyDeviceShort}</th>
                      <th className="px-4 py-3">License</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {filteredModels.map((model) => {
                      const pairing = pairingMap[model.slug];
                      const isComparing = compareSlugs.includes(model.slug);
                      return (
                        <tr
                          key={model.slug}
                          className="transition-colors hover:bg-[var(--bg-subtle)]/55"
                        >
                          <td className="px-4 py-3.5">
                            <a
                              href={`#/model/${model.slug}`}
                              className="font-serif text-[15px] font-medium wiki-link"
                            >
                              {model.name}
                            </a>
                            <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                              {model.publisher} · {model.releaseDate}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-[var(--text-secondary)]">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${MODALITY_DOT_CLASS[model.modality]}`}
                                aria-hidden="true"
                              />
                              <span>{getModalityMeta(model.modality).shortLabel}</span>
                            </span>
                          </td>
                          <td className="px-4 py-3.5 font-mono tabular-nums text-[var(--text-primary)]">
                            {formatParams(
                              model.totalParamsB,
                              model.activeParamsB,
                              model.architecture
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-mono tabular-nums text-[var(--text-secondary)]">
                            {formatContext(model.contextLength)}
                          </td>
                          <td className="px-4 py-3.5">
                            {pairing ? (
                              <div className="space-y-1">
                                <FitBadge
                                  status={pairing.bestStatus}
                                  size="xs"
                                  detail={formatGb(pairing.bestQuant.memory.totalNeededGb)}
                                />
                                <div className="text-[11px] text-[var(--text-muted)]">
                                  {getFriendlySpeedPhrase(
                                    model,
                                    pairing.bestQuant,
                                    pairing.bestStatus,
                                    hardware.backend
                                  )}
                                </div>
                              </div>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5 text-[11.5px] text-[var(--text-secondary)]">
                            {model.license}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => toggleCompare(model.slug)}
                                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                                  isComparing
                                    ? 'border-[var(--accent-cobalt)] bg-[var(--accent-cobalt)]/10 text-[var(--accent-cobalt)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                                }`}
                              >
                                {isComparing ? 'In Compare' : '+ Compare'}
                              </button>
                              <a
                                href={`#/model/${model.slug}`}
                                className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] no-underline hover:border-[var(--border-strong)]"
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
        </section>

        {/* =================================================================== */}
        {/* EDITORIAL GUIDES, GLOSSARY & CURATED HARDWARE STACKS SHELF          */}
        {/* =================================================================== */}
        {ALL_GUIDES.length > 0 ? (
          <section
            aria-labelledby="guides-shelf-heading"
            className="border-t border-[var(--border-hairline)] pt-10 sm:pt-12 space-y-6"
          >
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="space-y-1">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Plain-English Handbooks
                </p>
                <h2
                  id="guides-shelf-heading"
                  className="editorial-headline text-2xl font-medium text-[var(--text-primary)] sm:text-[32px]"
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

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {ALL_GUIDES.map((guide) => (
                <a
                  key={guide.slug}
                  href={`#/guide/${guide.slug}`}
                  className="editorial-card editorial-card-interactive group flex flex-col justify-between rounded-2xl p-5 no-underline"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                      <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-0.5 font-medium text-[var(--text-secondary)]">
                        {guide.category}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Clock size={11} aria-hidden="true" />
                        {guide.readingTimeMin} min read
                      </span>
                    </div>
                    <h3 className="font-serif text-[20px] font-medium leading-snug text-[var(--text-primary)] transition-colors group-hover:text-[var(--link-wiki)]">
                      {guide.title}
                    </h3>
                    <p className="text-[13px] leading-relaxed text-[var(--text-secondary)] line-clamp-3">
                      {guide.summary}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-[var(--link-wiki)]">
                    <BookOpen size={12} aria-hidden="true" />
                    <span>Read guide</span>
                    <ArrowRight size={12} aria-hidden="true" />
                  </div>
                </a>
              ))}
            </div>
          </section>
        ) : null}

        {/* Curated Hardware Stacks & Plain-English Glossary Editorial Strip */}
        <section className="editorial-card rounded-2xl p-6 sm:p-8 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="inline-flex items-center gap-2 text-[var(--accent-cobalt)]">
              <Layers size={15} className="shrink-0" aria-hidden="true" />
              <p className="m-0 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Curated Hardware Stacks &amp; Lexicon
              </p>
            </div>
            <h2 className="editorial-headline text-2xl font-medium text-[var(--text-primary)]">
              Ready-made AI setups for every budget — plus every term explained simply.
            </h2>
            <p className="m-0 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
              Explore complete multi-model kits tuned for everyday laptops, gaming PCs, and Mac
              Studios, or look up words like quantization, VRAM, and GGUF in our plain-English
              glossary.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href="#/hardware"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--text-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--bg-surface)] no-underline transition-opacity hover:opacity-90"
            >
              <span>Curated Hardware Stacks</span>
              <ArrowRight size={13} aria-hidden="true" />
            </a>
            <a
              href="#/glossary"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] no-underline transition-colors hover:border-[var(--text-primary)]"
            >
              <span>Plain-English Glossary</span>
              <ArrowRight size={13} aria-hidden="true" />
            </a>
          </div>
        </section>

        {/* Quiet Runtime Footer Legend */}
        <section className="wiki-subtle rounded-2xl px-5 py-3.5 text-xs text-[var(--text-secondary)] flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="font-semibold text-[var(--text-primary)]">
            Free Local Apps &amp; Runtimes Covered:
          </span>
          {(Object.keys(RUNTIME_LABELS) as RuntimeId[]).map((r) => (
            <span key={r} className="font-mono text-[11px] text-[var(--text-muted)]">
              {RUNTIME_LABELS[r]}
            </span>
          ))}
        </section>
      </div>
    </div>
  );
}
