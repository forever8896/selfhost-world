import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Brain,
  Check,
  ChevronDown,
  Code2,
  Eye,
  FileText,
  Film,
  Image as ImageIcon,
  Keyboard,
  Loader2,
  MessageSquare,
  Mic,
  Plus,
  Radar,
  Search,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import type { Modality, ModelEntry, QuantTier, RuntimeId } from '../types/model';
import type { FitStatus, HardwareProfile, QuantFitEvaluation } from '../types/hardware';
import type { PlaybookEntry } from '../types/playbook';
import { ALL_MODELS, getModelsByModality } from '../data/models';
import { PLAYBOOKS } from '../data/playbooks';
import { useWiki } from '../context/WikiContext';
import { getPresetById } from '../lib/hardwarePresets';
import { generateRuntimeRecipes } from '../lib/commands';
import { getOneLineRunCommand } from '../lib/plainEnglish';
import { searchModels } from '../lib/search';
import { CopyButton } from '../components/CopyButton';
import { ConciergeWidget } from '../components/ConciergeWidget';

type GoalId = 'llm' | 'coding' | 'image' | 'audio' | 'reasoning' | 'vision' | 'video';
type SpotlightMode = 'best' | 'fastest' | 'strongest';

interface HomePageProps {
  initialTag?: string;
  initialModality?: Modality | 'all';
}

interface GoalOption {
  id: GoalId;
  label: string;
  Icon: typeof MessageSquare;
}

const GOAL_OPTIONS: GoalOption[] = [
  { id: 'llm', label: 'Chat', Icon: MessageSquare },
  { id: 'coding', label: 'Code', Icon: Code2 },
  { id: 'image', label: 'Images', Icon: ImageIcon },
  { id: 'audio', label: 'Voice', Icon: Mic },
  { id: 'reasoning', label: 'Thinking', Icon: Brain },
  { id: 'vision', label: 'Vision', Icon: Eye },
  { id: 'video', label: 'Video', Icon: Film },
];

const VALID_GOALS = new Set<string>(GOAL_OPTIONS.map((g) => g.id));

const HARDWARE_TIER_CHIPS: { id: string; label: string }[] = [
  { id: 'apple-m1-8gb', label: '8 GB Mac' },
  { id: 'apple-m2-16gb', label: '16 GB Mac' },
  { id: 'nvidia-rtx-3060-12gb', label: '12 GB PC' },
  { id: 'nvidia-rtx-4090-24gb', label: 'RTX 4090' },
  { id: 'apple-m3-max-64gb', label: '64 GB Mac' },
];

const FRIENDLY_DEVICE_TITLES: Record<string, string> = {
  'apple-m1-8gb': 'MacBook · 8 GB',
  'apple-m2-16gb': 'MacBook · 16 GB',
  'apple-m4-pro-24gb': 'MacBook Pro · 24 GB',
  'apple-m3-pro-36gb': 'MacBook Pro · 36 GB',
  'apple-m4-pro-48gb': 'MacBook Pro · 48 GB',
  'apple-m3-max-64gb': 'MacBook Pro · 64 GB',
  'apple-m4-max-128gb': 'MacBook Pro · 128 GB',
  'apple-m2-ultra-192gb': 'Mac Studio · 192 GB',
  'apple-m3-ultra-512gb': 'Mac Studio · 512 GB',
  'nvidia-rtx-3060-12gb': 'Gaming PC · 12 GB',
  'nvidia-rtx-4060ti-16gb': 'Gaming PC · 16 GB',
  'nvidia-rtx-3090-24gb': 'RTX 3090 · 24 GB',
  'nvidia-rtx-4090-24gb': 'RTX 4090 · 24 GB',
  'nvidia-rtx-5090-32gb': 'RTX 5090 · 32 GB',
  'nvidia-2x-3090-48gb': 'Dual RTX 3090 · 48 GB',
  'nvidia-2x-4090-48gb': 'Dual RTX 4090 · 48 GB',
  'nvidia-rtx-6000-ada-48gb': 'RTX 6000 · 48 GB',
  'nvidia-h100-80gb': 'H100 Server · 80 GB',
  'amd-rx-7900-xtx-24gb': 'Radeon 7900 XTX · 24 GB',
  'amd-strix-halo-128gb': 'Ryzen AI · 128 GB',
  'cpu-laptop-16gb': 'Standard Laptop · 16 GB',
  'cpu-workstation-64gb': 'Desktop PC · 64 GB',
};

const ROLE_LABELS: Record<Modality, string> = {
  llm: 'Chat',
  coding: 'Code',
  reasoning: 'Thinking',
  vision: 'Vision',
  image: 'Images',
  audio: 'Voice',
  video: 'Video',
  embedding: 'Search',
  edge: 'Compact',
};

const PLAIN_MODEL_BLURBS: Record<string, string> = {
  'qwen3-8b': 'Sharp, fast everyday assistant for writing, answers, and quick thinking.',
  'qwen3-32b': 'Flagship all-round local assistant for writing, analysis, and deep questions.',
  'qwen3-30b-a3b': 'Surprisingly fast big-brain assistant for chat, summaries, and everyday work.',
  'qwen3-235b-a22b': 'Studio-scale flagship assistant built for workstation-class memory.',
  'qwen3-4b': 'Snappy pocket-sized assistant that runs effortlessly on everyday laptops.',
  'qwen3-1-7b': 'Ultra-light instant assistant built for thin laptops and small devices.',
  'llama-3-3-70b': 'Meta’s heavyweight generalist for nuanced writing, summaries, and chat.',
  'llama-4-scout': 'Versatile next-gen assistant that reads long documents and images.',
  'llama-3-2-3b': 'Featherweight everyday chat assistant with near-instant replies.',
  'gemma-3-27b': 'Google’s crisp all-rounder for writing, research, and reading images.',
  'gemma-3-12b': 'Balanced everyday assistant from Google that also understands photos.',
  'gemma-3-4b': 'Compact Google assistant that handles chat and images on small laptops.',
  'mistral-small-3-1-24b': 'Clean, quick European assistant for writing, images, and reliable answers.',
  'deepseek-v3-0324': 'Massive open frontier assistant built for server-grade memory pools.',
  'smollm2-1-7b': 'Tiny, super-responsive offline assistant that barely touches your memory.',
  'qwen2-5-coder-32b': 'Top-tier local coding partner for refactoring, debugging, and writing features.',
  'qwen2-5-coder-14b': 'Sweet-spot local coding assistant with strong accuracy across languages.',
  'qwen2-5-coder-7b': 'Lightweight, snappy coding helper for autocomplete and quick fixes.',
  'qwen3-coder-30b-a3b': 'Fast agentic coder built to navigate whole projects and fix bugs.',
  'devstral-small-24b': 'Purpose-built software engineering assistant for multi-file code tasks.',
  'codestral-22b': 'Fast inline code completion and editing specialist by Mistral.',
  'deepseek-coder-v2-lite': 'Swift, memory-friendly coding model covering hundreds of languages.',
  'flux-1-dev': 'Photorealistic image generator famous for crisp details and readable text.',
  'flux-1-schnell': 'Ultra-fast image generator that creates sharp art in just seconds.',
  'flux-1-kontext-dev': 'Edit existing photos with plain-English instructions while keeping subjects consistent.',
  'sdxl-1-0': 'Classic open image generator with thousands of community art styles and presets.',
  'sd-3-5-large': 'High-detail image generator with crisp lighting, anatomy, and varied art styles.',
  'hidream-i1-full': 'Open high-resolution image generator built for rich scenes and sharp text.',
  'whisper-large-v3-turbo': 'Fast, accurate speech-to-text transcription across nearly 100 languages.',
  'whisper-large-v3': 'Gold-standard offline transcription for podcasts, meetings, and voice notes.',
  'kokoro-82m': 'Natural, expressive text-to-speech that speaks in real time on any laptop.',
  'chatterbox-tts': 'Expressive voice cloning and natural speech with controllable emotion.',
  'orpheus-3b-tts': 'Human-sounding voice synthesis with natural laughs, sighs, and tone.',
  'ace-step-3-5b': 'Generate complete songs with lyrics and vocals right on your machine.',
  'deepseek-r1-distill-qwen-14b': 'Step-by-step problem solver for math, logic puzzles, and tough questions.',
  'deepseek-r1-distill-qwen-32b': 'Heavy-duty local thinker for math, science, and structured reasoning.',
  'deepseek-r1-distill-qwen-7b': 'Compact step-by-step thinker built to fit smaller laptops smoothly.',
  'deepseek-r1-671b': 'Full-scale open reasoning powerhouse for workstation-class machines.',
  'qwq-32b': 'Deep analytical thinker built for complex math, logic, and planning.',
  'phi-4-reasoning-plus': 'Microsoft’s focused science and math thinker in a mid-sized footprint.',
  'gpt-oss-20b': 'OpenAI’s fast open-weights thinker with adjustable reasoning depth.',
  'qwen2-5-vl-7b': 'Reads screenshots, receipts, charts, and PDFs accurately on normal laptops.',
  'qwen2-5-vl-72b': 'Flagship visual reader for dense documents, charts, and video clips.',
  'pixtral-12b': 'Sharp visual assistant great for turning UI screenshots into clean code.',
  'internvl3-14b': 'Strong all-round visual assistant for charts, slides, and complex docs.',
  'llama-3-2-11b-vision': 'Meta’s approachable visual assistant for analyzing photos and documents.',
  'wan-2-1-1-3b': 'Create short 5-second AI video clips on a standard desktop GPU.',
  'wan-2-1-14b': 'High-motion cinematic video generator from text prompts or still images.',
  'hunyuan-video-13b': 'Realistic, cinematic text-to-video generator for high-memory machines.',
  'ltx-video-2b': 'Fast local video generator built for rapid creative previews.',
};

function getPlainBlurb(model: ModelEntry): string {
  if (PLAIN_MODEL_BLURBS[model.slug]) {
    return PLAIN_MODEL_BLURBS[model.slug];
  }
  // Fall back to a clean, jargon-trimmed first sentence from summary or subtitle
  const raw = model.subtitle || model.summary;
  const cleaned = raw
    .replace(/\b\d+(\.\d+)?[BM]\b/gi, '')
    .replace(/\b(dense|sparse|MoE|GQA|MLA|DiT|VLM|FIM|RL-trained|quantized|Q4_K_M|FP8|BF16|128K|256K|32K|10M-token)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .trim();
  const capped = cleaned.length > 96 ? `${cleaned.slice(0, 93).trim()}…` : cleaned;
  return capped.endsWith('.') || capped.endsWith('…') ? capped : `${capped}.`;
}

function formatGbClean(gb: number): string {
  if (gb < 0.05) return '0';
  if (gb < 10) return Number(gb.toFixed(1)).toString();
  return String(Math.round(gb));
}

function formatDownloadShort(diskGb: number): string {
  if (diskGb <= 0) return 'Tiny';
  if (diskGb < 1) {
    return `~${Math.max(1, Math.round(diskGb * 1000))} MB`;
  }
  return `~${formatGbClean(diskGb)} GB`;
}

function getLicensePill(category: ModelEntry['licenseCategory']): string {
  switch (category) {
    case 'permissive':
      return 'Free & Open';
    case 'community':
      return 'Free (Open)';
    case 'non-commercial':
      return 'Personal Only';
    case 'research':
      return 'Research Only';
  }
}

function getSpeedVisual(
  evalResult: QuantFitEvaluation,
  modality: Modality
): { dots: number; label: string } {
  if (evalResult.status === 'wont-fit') {
    return { dots: 0, label: 'Too large' };
  }
  if (modality === 'audio') {
    return { dots: 3, label: 'Real-time' };
  }
  if (modality === 'embedding') {
    return { dots: 3, label: 'Instant' };
  }
  if (modality === 'image') {
    if (evalResult.status === 'partial-offload') return { dots: 1, label: 'Slow' };
    if (evalResult.speedLabel.toLowerCase().includes('fast')) return { dots: 3, label: 'Fast' };
    if (evalResult.speedLabel.toLowerCase().includes('good')) return { dots: 2, label: 'Smooth' };
    return { dots: 2, label: 'Steady' };
  }
  if (modality === 'video') {
    if (evalResult.status === 'partial-offload') return { dots: 1, label: 'Very slow' };
    if (evalResult.speedLabel.toLowerCase().includes('moderate')) return { dots: 2, label: 'Steady' };
    return { dots: 1, label: 'Slow' };
  }

  const tps = evalResult.estimatedTokPerSec;
  if (tps >= 32) return { dots: 3, label: 'Fast' };
  if (tps >= 14) return { dots: 2, label: 'Smooth' };
  if (tps >= 5) return { dots: 1, label: 'Steady' };
  return { dots: 1, label: 'Slow' };
}

function getFitStatusBadge(status: FitStatus): {
  label: string;
  dotClass: string;
  pillClass: string;
} {
  switch (status) {
    case 'runs-great':
      return {
        label: 'Runs smoothly',
        dotClass: 'bg-emerald-500',
        pillClass:
          'text-emerald-700 bg-emerald-500/10 border-emerald-500/20 dark:text-emerald-300 dark:bg-emerald-500/15 dark:border-emerald-400/20',
      };
    case 'tight-fit':
      return {
        label: 'Tight fit',
        dotClass: 'bg-amber-500',
        pillClass:
          'text-amber-700 bg-amber-500/10 border-amber-500/20 dark:text-amber-300 dark:bg-amber-500/15 dark:border-amber-400/20',
      };
    case 'partial-offload':
      return {
        label: 'Slower offload',
        dotClass: 'bg-amber-500',
        pillClass:
          'text-amber-700 bg-amber-500/10 border-amber-500/20 dark:text-amber-300 dark:bg-amber-500/15 dark:border-amber-400/20',
      };
    case 'wont-fit':
      return {
        label: 'Too large',
        dotClass: 'bg-rose-500',
        pillClass:
          'text-rose-700 bg-rose-500/10 border-rose-500/20 dark:text-rose-300 dark:bg-rose-500/15 dark:border-rose-400/20',
      };
  }
}

function fitRank(status: FitStatus): number {
  switch (status) {
    case 'runs-great':
      return 3;
    case 'tight-fit':
      return 2;
    case 'partial-offload':
      return 1;
    case 'wont-fit':
      return 0;
  }
}

interface TerminalTab {
  id: string;
  shortLabel: string;
  command: string;
  installLabel: string;
  installCmd: string;
}

function getFriendlyInstall(runtime: RuntimeId | 'cli', os: HardwareProfile['os']): {
  label: string;
  cmd: string;
} {
  if (runtime === 'ollama') {
    if (os === 'macos') return { label: 'Ollama', cmd: 'brew install ollama' };
    if (os === 'windows') return { label: 'Ollama', cmd: 'winget install Ollama.Ollama' };
    return { label: 'Ollama', cmd: 'curl -fsSL https://ollama.com/install.sh | sh' };
  }
  if (runtime === 'lmstudio') {
    return { label: 'LM Studio', cmd: 'Download free app at https://lmstudio.ai' };
  }
  if (runtime === 'mlx') {
    return { label: 'MLX', cmd: 'pip install -U mlx-lm' };
  }
  if (runtime === 'comfyui') {
    return {
      label: 'ComfyUI',
      cmd: 'git clone https://github.com/comfyanonymous/ComfyUI.git',
    };
  }
  if (runtime === 'llamacpp') {
    if (os === 'macos') return { label: 'llama.cpp', cmd: 'brew install llama.cpp' };
    if (os === 'windows') return { label: 'llama.cpp', cmd: 'winget install ggml.llamacpp' };
    return { label: 'llama.cpp', cmd: 'brew install llama.cpp  # or build from ggml-org/llama.cpp' };
  }
  return { label: 'Python CLI', cmd: 'pip install -U huggingface_hub' };
}

function toSingleLineCommand(raw: string): string {
  const lines = raw
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));
  if (lines.length === 0) return raw.trim();
  // Join line continuations cleanly
  if (lines[0].endsWith('\\')) {
    return lines.join(' ').replace(/\\\s+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  }
  return lines[0];
}

function buildTerminalTabs(
  model: ModelEntry,
  quant: QuantTier,
  hw: HardwareProfile,
  prefs: Parameters<typeof generateRuntimeRecipes>[3]
): TerminalTab[] {
  const recipes = generateRuntimeRecipes(model, quant, hw, prefs);
  const tabs: TerminalTab[] = [];
  const seen = new Set<string>();

  const preferredOrder: RuntimeId[] =
    model.modality === 'image' || model.modality === 'video'
      ? ['comfyui', 'ollama', 'lmstudio', 'mlx', 'llamacpp']
      : hw.backend === 'metal'
      ? ['ollama', 'lmstudio', 'mlx', 'llamacpp']
      : ['ollama', 'lmstudio', 'llamacpp', 'vllm'];

  const shortLabels: Record<RuntimeId, string> = {
    ollama: 'Ollama',
    lmstudio: 'LM Studio',
    mlx: 'MLX',
    comfyui: 'ComfyUI',
    llamacpp: 'llama.cpp',
    vllm: 'vLLM',
    sglang: 'SGLang',
    openwebui: 'WebUI',
  };

  for (const rt of preferredOrder) {
    if (tabs.length >= 3) break;
    if (rt === 'mlx' && hw.backend !== 'metal') continue;
    const recipe = recipes.find((r) => r.runtime === rt);
    if (!recipe || seen.has(rt)) continue;
    seen.add(rt);

    const install = getFriendlyInstall(rt, hw.os);
    const cmd =
      rt === 'ollama' && model.modality !== 'embedding'
        ? `ollama run ${quant.ollamaTag || model.runtimeSpec.ollamaTag || model.slug}`
        : toSingleLineCommand(recipe.runCmd);

    tabs.push({
      id: rt,
      shortLabel: shortLabels[rt],
      command: cmd,
      installLabel: install.label,
      installCmd: install.cmd,
    });
  }

  if (tabs.length === 0) {
    const fallback = getOneLineRunCommand(model, quant, hw);
    const install = getFriendlyInstall('cli', hw.os);
    tabs.push({
      id: 'cli',
      shortLabel: fallback.runtimeLabel,
      command: fallback.command,
      installLabel: fallback.runtimeLabel,
      installCmd: install.cmd,
    });
  }

  return tabs;
}

function getPlaybookCardIcon(icon: PlaybookEntry['icon']) {
  switch (icon) {
    case 'mic':
      return Mic;
    case 'volume':
      return Volume2;
    case 'file-text':
      return FileText;
    case 'keyboard':
      return Keyboard;
    case 'message':
      return MessageSquare;
    case 'code':
      return Code2;
    case 'eye':
      return Eye;
    case 'image':
      return ImageIcon;
    default:
      return Sparkles;
  }
}

export function HomePage({ initialTag = '', initialModality = 'all' }: HomePageProps) {
  const {
    hardware,
    setHardware,
    prefs,
    pairingMap,
    compareSlugs,
    toggleCompare,
    setHardwareModalOpen,
    runAutoDetect,
    isDetecting,
    detectionResult,
  } = useWiki();

  const [playbookFilter, setPlaybookFilter] = useState<'all' | 'any-laptop'>('all');
  const [activeGoal, setActiveGoal] = useState<GoalId>(() =>
    VALID_GOALS.has(initialModality) ? (initialModality as GoalId) : 'llm'
  );
  const [spotlightMode, setSpotlightMode] = useState<SpotlightMode>('best');
  const [activeRuntimeId, setActiveRuntimeId] = useState<string>('');
  const [installOpen, setInstallOpen] = useState(false);
  const [showDetectNote, setShowDetectNote] = useState(false);
  const [searchQuery, setSearchQuery] = useState(initialTag);

  useEffect(() => {
    if (initialTag) setSearchQuery(initialTag);
  }, [initialTag]);

  useEffect(() => {
    if (VALID_GOALS.has(initialModality)) {
      setActiveGoal(initialModality as GoalId);
    }
  }, [initialModality]);

  // Select Best Match, Fastest, and Strongest models for activeGoal + hardware
  const spotlightSet = useMemo(() => {
    const primaryPool =
      activeGoal === 'llm'
        ? ALL_MODELS.filter((m) => m.modality === 'llm' || m.modality === 'edge')
        : ALL_MODELS.filter((m) => m.modality === activeGoal);

    const rawPool = primaryPool.length > 0 ? primaryPool : getModelsByModality(activeGoal);

    const uniqueMap = new Map<string, ModelEntry>();
    for (const m of rawPool) {
      if (!uniqueMap.has(m.slug)) uniqueMap.set(m.slug, m);
    }
    const candidates = Array.from(uniqueMap.values())
      .map((model) => ({ model, pairing: pairingMap[model.slug] }))
      .filter((x) => Boolean(x.pairing));

    const fitting = candidates.filter(
      (x) => x.pairing.bestStatus === 'runs-great' || x.pairing.bestStatus === 'tight-fit'
    );
    const offloadable = candidates.filter((x) => x.pairing.bestStatus === 'partial-offload');
    const usable = fitting.length > 0 ? fitting : offloadable.length > 0 ? offloadable : candidates;

    const hasFittingPrimary = fitting.some((x) => x.model.modality === activeGoal);

    // Best Match: smooth fit + highest fitScore + popularity
    const bestSorted = [...candidates].sort((a, b) => {
      const rankDiff = fitRank(b.pairing.bestStatus) - fitRank(a.pairing.bestStatus);
      if (rankDiff !== 0) {
        // Keep runs-great and tight-fit grouped if primary modality preference applies
        const aGood = fitRank(a.pairing.bestStatus) >= 2 ? 1 : 0;
        const bGood = fitRank(b.pairing.bestStatus) >= 2 ? 1 : 0;
        if (aGood !== bGood) return bGood - aGood;
      }
      if (hasFittingPrimary) {
        const aPrim = a.model.modality === activeGoal ? 1 : 0;
        const bPrim = b.model.modality === activeGoal ? 1 : 0;
        if (aPrim !== bPrim) return bPrim - aPrim;
      }
      if (b.pairing.fitScore !== a.pairing.fitScore) {
        return b.pairing.fitScore - a.pairing.fitScore;
      }
      return (a.model.popularity ?? 999) - (b.model.popularity ?? 999);
    });

    const isTokenGoal =
      activeGoal === 'llm' ||
      activeGoal === 'coding' ||
      activeGoal === 'reasoning' ||
      activeGoal === 'vision';

    // Fastest: highest tok/s (token goals) or lightest footprint (media goals)
    const fastestSorted = [...usable].sort((a, b) => {
      if (isTokenGoal) {
        const tpsDiff = b.pairing.bestQuant.estimatedTokPerSec - a.pairing.bestQuant.estimatedTokPerSec;
        if (Math.abs(tpsDiff) > 0.5) return tpsDiff;
      }
      const diskDiff = a.pairing.bestQuant.diskGb - b.pairing.bestQuant.diskGb;
      if (Math.abs(diskDiff) > 0.2) return diskDiff;
      return (a.model.popularity ?? 999) - (b.model.popularity ?? 999);
    });

    // Strongest: largest parameter capability that fits on this hardware
    const strongPool =
      fitting.length > 1
        ? fitting
        : fitting.length === 1 && offloadable.length > 0
        ? [...fitting, ...offloadable]
        : usable;

    const strongestSorted = [...strongPool].sort((a, b) => {
      const paramDiff = b.model.totalParamsB - a.model.totalParamsB;
      if (Math.abs(paramDiff) > 0.2) return paramDiff;
      const rankDiff = fitRank(b.pairing.bestStatus) - fitRank(a.pairing.bestStatus);
      if (rankDiff !== 0) return rankDiff;
      return (a.model.popularity ?? 999) - (b.model.popularity ?? 999);
    });

    return {
      best: bestSorted[0],
      fastest: fastestSorted[0] ?? bestSorted[0],
      strongest: strongestSorted[0] ?? bestSorted[0],
    };
  }, [activeGoal, pairingMap]);

  const activeSpotlight = spotlightSet[spotlightMode] ?? spotlightSet.best;
  const spotlightModel = activeSpotlight?.model ?? ALL_MODELS[0];
  const spotlightPairing = activeSpotlight?.pairing ?? pairingMap[spotlightModel.slug];
  const bestQuantEval = spotlightPairing.bestQuant;

  const matchedQuantTier: QuantTier = useMemo(() => {
    return (
      spotlightModel.quants.find((q) => q.format === bestQuantEval.format) ??
      spotlightModel.quants[spotlightModel.quants.length - 1]
    );
  }, [spotlightModel, bestQuantEval.format]);

  const terminalTabs = useMemo(
    () => buildTerminalTabs(spotlightModel, matchedQuantTier, hardware, prefs),
    [spotlightModel, matchedQuantTier, hardware, prefs]
  );

  const selectedTab =
    terminalTabs.find((t) => t.id === activeRuntimeId) ?? terminalTabs[0];

  // Reset inline install drawer when switching model or goal
  useEffect(() => {
    setInstallOpen(false);
  }, [spotlightModel.slug, activeGoal]);

  // Memory gauge math (plain human numbers)
  const memoryGauge = useMemo(() => {
    const mem = bestQuantEval.memory;
    const pool =
      hardware.backend === 'cpu'
        ? Math.max(1, mem.totalAddressableGb)
        : Math.max(1, mem.usableVramGb);
    const needed = mem.totalNeededGb;
    const free = Math.max(0, pool - needed);
    const pct = Math.min(100, Math.max(7, Math.round((needed / pool) * 100)));

    let barClass = 'bg-emerald-500';
    let caption = 'Fits comfortably with room for your other apps.';
    if (bestQuantEval.status === 'tight-fit') {
      barClass = 'bg-amber-500';
      caption = 'Fits closely — close heavy apps for best speed.';
    } else if (bestQuantEval.status === 'partial-offload') {
      barClass = 'bg-amber-500';
      caption = 'Spills into regular RAM — works, just noticeably slower.';
    } else if (bestQuantEval.status === 'wont-fit') {
      barClass = 'bg-rose-500';
      caption = 'Needs more memory than this device has. Try a bigger preset above.';
    }

    const summaryRight =
      needed <= pool
        ? `${formatGbClean(needed)} GB used · ${formatGbClean(free)} GB free`
        : `${formatGbClean(needed)} GB needed · ${formatGbClean(pool)} GB available`;

    return { pool, needed, free, pct, barClass, caption, summaryRight };
  }, [bestQuantEval, hardware.backend]);

  const friendlyDeviceTitle = FRIENDLY_DEVICE_TITLES[hardware.id] ?? hardware.shortName;
  const devicePoolSubtext = useMemo(() => {
    const mem = bestQuantEval.memory;
    if (hardware.backend === 'cpu') {
      return `${formatGbClean(mem.totalAddressableGb)} GB usable memory · CPU mode`;
    }
    if (hardware.unifiedMemory) {
      return `${formatGbClean(mem.usableVramGb)} GB usable shared AI memory`;
    }
    return `${formatGbClean(mem.usableVramGb)} GB dedicated GPU memory`;
  }, [bestQuantEval.memory, hardware.backend, hardware.unifiedMemory]);

  // Compact 6-row "Popular on Your [Device]" preview (diverse across modalities)
  const popularPreview = useMemo(() => {
    const desiredOrder: Modality[] = ['llm', 'coding', 'image', 'audio', 'reasoning', 'vision'];
    const picked: ModelEntry[] = [];
    const seen = new Set<string>();

    for (const mod of desiredOrder) {
      const top = getModelsByModality(mod)
        .filter((m) => m.modality === mod && !seen.has(m.slug))
        .map((m) => ({ m, p: pairingMap[m.slug] }))
        .filter((x) => Boolean(x.p))
        .sort((a, b) => {
          const rDiff = fitRank(b.p.bestStatus) - fitRank(a.p.bestStatus);
          if (rDiff !== 0) return rDiff;
          if (b.p.fitScore !== a.p.fitScore) return b.p.fitScore - a.p.fitScore;
          return (a.m.popularity ?? 999) - (b.m.popularity ?? 999);
        })[0];

      if (top) {
        picked.push(top.m);
        seen.add(top.m.slug);
      }
    }

    return picked.slice(0, 6);
  }, [pairingMap]);

  // Practical beginner Playbooks filtered by "All" vs "Runs on almost any laptop"
  const filteredPlaybooks = useMemo(() => {
    if (playbookFilter === 'any-laptop') {
      return PLAYBOOKS.filter((p) => p.runsOnAlmostAnything);
    }
    return PLAYBOOKS;
  }, [playbookFilter]);

  const anyLaptopCount = useMemo(
    () => PLAYBOOKS.filter((p) => p.runsOnAlmostAnything).length,
    []
  );

  // Live instant Spotlight search across all 54 models
  const trimmedSearch = searchQuery.trim();
  const searchResults = useMemo(() => {
    if (!trimmedSearch) return [];
    return searchModels(ALL_MODELS, trimmedSearch);
  }, [trimmedSearch]);

  const handleAutoDetect = async () => {
    await runAutoDetect();
    setShowDetectNote(true);
  };

  const fitBadge = getFitStatusBadge(bestQuantEval.status);
  const speedVisual = getSpeedVisual(bestQuantEval, spotlightModel.modality);
  const isCompared = compareSlugs.includes(spotlightModel.slug);

  return (
    <div className="editorial-hero-wash">
      {/* Section 1 — Minimalist 2026 Hero + Interactive On-Page AI Concierge */}
      <section className="mx-auto max-w-5xl px-4 pt-10 pb-8 text-center sm:px-6 sm:pt-16 sm:pb-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1 text-xs font-medium text-[var(--text-secondary)] shadow-2xs">
          <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-65" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <span>Free · Private · Runs on the laptop you already own</span>
        </div>

        <h1 className="mt-5 font-display text-4xl font-bold tracking-[-0.04em] leading-[1.03] text-[var(--text-primary)] sm:text-6xl">
          Private AI you actually own.
        </h1>

        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
          Transcribe meetings, narrate books, chat with private PDFs — free, offline, and matched to your computer.
        </p>

        {/* On-page interactive AI Guide / Concierge */}
        <div className="mx-auto mt-7 w-full max-w-3xl text-left">
          <ConciergeWidget variant="inline" />
        </div>
      </section>

      {/* Section 2 — Practical Playbooks Showcase (Value Within the First 15 Seconds) */}
      <section
        id="playbooks"
        aria-label="Practical everyday workflows"
        className="mx-auto max-w-5xl px-4 pt-4 pb-12 sm:px-6 sm:pt-6 sm:pb-16"
      >
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.09em] text-[var(--text-muted)]">
              START HERE · PRACTICAL EVERYDAY WORKFLOWS
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-[-0.03em] text-[var(--text-primary)] sm:text-[28px]">
              Things your laptop can do today.
            </h2>
          </div>

          <div
            role="group"
            aria-label="Filter practical workflows"
            className="inline-flex self-start rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5 sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setPlaybookFilter('all')}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-150 cursor-pointer ${
                playbookFilter === 'all'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs ring-1 ring-black/[0.05] dark:ring-white/[0.08]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              All ({PLAYBOOKS.length})
            </button>
            <button
              type="button"
              onClick={() => setPlaybookFilter('any-laptop')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-150 cursor-pointer ${
                playbookFilter === 'any-laptop'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs ring-1 ring-black/[0.05] dark:ring-white/[0.08]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              <span>Runs on almost any laptop ({anyLaptopCount})</span>
            </button>
          </div>
        </div>

        <div
          className={`grid gap-4 ${
            filteredPlaybooks.length <= 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {filteredPlaybooks.map((playbook) => {
            const Icon = getPlaybookCardIcon(playbook.icon);
            const firstReplaced = playbook.replacesTools[0];
            return (
              <a
                key={playbook.slug}
                href={`#/playbook/${playbook.slug}`}
                className="editorial-card editorial-card-interactive group flex min-w-0 flex-col justify-between rounded-2xl p-5 no-underline"
              >
                <div>
                  {/* Top icon + pills */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] transition-colors group-hover:border-[var(--border-strong)]">
                      <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
                    </span>

                    <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5">
                      {playbook.runsOnAlmostAnything ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/15 dark:text-emerald-300">
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                            aria-hidden="true"
                          />
                          <span>Runs on any laptop</span>
                        </span>
                      ) : null}
                      <span className="shrink-0 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 px-2 py-0.5 text-[10.5px] font-medium text-[var(--text-secondary)] tabular-nums">
                        {playbook.setupMinutes} min
                      </span>
                    </div>
                  </div>

                  {/* Crisp title + 1-line plain-English hook */}
                  <h3 className="mt-4 font-display text-[17px] font-bold tracking-[-0.025em] text-[var(--text-primary)]">
                    {playbook.shortTitle}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                    {playbook.hook}
                  </p>
                </div>

                {/* Subtle bottom savings & replacement strip */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-[11.5px]">
                  <span className="min-w-0 truncate text-[var(--text-muted)]">
                    {firstReplaced ? `Replaces ${firstReplaced}` : playbook.hardwareFloorLabel}
                    <span className="mx-1.5 opacity-60">·</span>
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                      Saves {playbook.monthlySavings}
                    </span>
                  </span>
                  <ArrowRight
                    size={14}
                    className="shrink-0 text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--text-primary)]"
                    aria-hidden="true"
                  />
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* Section 3 — Interactive Guided Model Studio */}
      <section aria-label="Guided AI Finder Studio" className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.09em] text-[var(--text-muted)]">
              INTERACTIVE MODEL STUDIO
            </p>
            <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.03em] text-[var(--text-primary)] sm:text-2xl">
              Match any open model to your computer.
            </h2>
          </div>
          <a
            href="#/hardware"
            className="text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Full hardware calculator →
          </a>
        </div>

        <div className="studio-surface overflow-hidden rounded-2xl">
          {/* Top Interactive Goal Bar */}
          <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 px-3 py-2.5 sm:px-5">
            <div
              role="tablist"
              aria-label="Choose what you want to do"
              className="flex items-center gap-1 overflow-x-auto thin-scrollbar sm:justify-between"
            >
              {GOAL_OPTIONS.map(({ id, label, Icon }) => {
                const active = activeGoal === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setActiveGoal(id);
                      setSpotlightMode('best');
                    }}
                    className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition-all duration-150 cursor-pointer sm:flex-1 ${
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-black/[0.06] dark:ring-white/[0.1]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/50 hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon
                      size={14}
                      strokeWidth={active ? 2.2 : 1.8}
                      className={active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main 2-Column Studio Split */}
          <div className="grid lg:grid-cols-12">
            {/* Left Column: Your Device & Visual Memory Gauge */}
            <div className="flex flex-col justify-between gap-6 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/25 p-5 sm:p-7 lg:col-span-5 lg:border-r lg:border-b-0">
              <div className="space-y-4">
                {/* Header & quick actions */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    Your Device
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleAutoDetect}
                      disabled={isDetecting}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-60 cursor-pointer"
                    >
                      {isDetecting ? (
                        <Loader2 size={11} className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Radar size={11} aria-hidden="true" />
                      )}
                      <span>{isDetecting ? 'Checking…' : 'Detect'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setHardwareModalOpen(true)}
                      className="inline-flex items-center gap-0.5 rounded-full px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <span>All 22 →</span>
                    </button>
                  </div>
                </div>

                {/* Active Device Readout */}
                <div>
                  <button
                    type="button"
                    onClick={() => setHardwareModalOpen(true)}
                    className="group text-left cursor-pointer"
                  >
                    <p className="font-display text-xl font-bold tracking-[-0.03em] text-[var(--text-primary)] group-hover:opacity-80 transition-opacity">
                      {friendlyDeviceTitle}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums">
                      {devicePoolSubtext}
                    </p>
                  </button>

                  {showDetectNote && detectionResult ? (
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.08] px-2.5 py-1.5 text-[11px] text-emerald-700 dark:text-emerald-300">
                      <span className="truncate">
                        Matched from browser · {detectionResult.profile.shortName}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowDetectNote(false)}
                        aria-label="Dismiss detection note"
                        className="shrink-0 opacity-75 hover:opacity-100 cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ) : null}
                </div>

                {/* Interactive 5-Chip Hardware Tier Rail */}
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick machine presets">
                  {HARDWARE_TIER_CHIPS.map((chip) => {
                    const active = hardware.id === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => {
                          const preset = getPresetById(chip.id);
                          if (preset) {
                            setHardware(preset);
                            setShowDetectNote(false);
                          }
                        }}
                        className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-150 cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] shadow-2xs'
                            : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Clever Component: Visual Memory Fit Gauge */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    Memory fit
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                    {memoryGauge.summaryRight}
                  </span>
                </div>

                <div
                  className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)] p-0.5"
                  role="meter"
                  aria-label="Estimated memory usage"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={memoryGauge.pct}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ease-out ${memoryGauge.barClass}`}
                    style={{ width: `${memoryGauge.pct}%` }}
                  />
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {memoryGauge.caption}
                </p>
              </div>
            </div>

            {/* Right Column: ONE Focused Spotlight Recommendation Card */}
            <div className="flex flex-col justify-between gap-5 p-5 sm:p-7 lg:col-span-7">
              <div className="space-y-4">
                {/* 3-Pill Spotlight Switcher + Live Fit Pill */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    role="group"
                    aria-label="Recommendation priority"
                    className="inline-flex items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5"
                  >
                    {(
                      [
                        { id: 'best', label: 'Best Match' },
                        { id: 'fastest', label: 'Fastest' },
                        { id: 'strongest', label: 'Strongest' },
                      ] as const
                    ).map((opt) => {
                      const active = spotlightMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSpotlightMode(opt.id)}
                          className={`rounded-full px-3 py-1 text-xs font-medium transition-all duration-150 cursor-pointer ${
                            active
                              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs ring-1 ring-black/[0.05] dark:ring-white/[0.08]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${fitBadge.pillClass}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${fitBadge.dotClass}`}
                      aria-hidden="true"
                    />
                    <span>{fitBadge.label}</span>
                  </span>
                </div>

                {/* Spotlight Model Identity */}
                <div>
                  <p className="text-xs font-medium text-[var(--text-muted)]">
                    {spotlightModel.publisher}
                  </p>
                  <a
                    href={`#/model/${spotlightModel.slug}`}
                    className="group mt-1 inline-flex items-center gap-2 text-[var(--text-primary)] no-underline"
                  >
                    <h2 className="font-display text-2xl font-bold tracking-[-0.03em] sm:text-[28px] group-hover:underline decoration-[var(--border-strong)] underline-offset-4">
                      {spotlightModel.name}
                    </h2>
                  </a>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {getPlainBlurb(spotlightModel)}
                  </p>
                </div>

                {/* 3 Clean Visual Metric Pills */}
                <div className="flex flex-wrap items-center gap-2">
                  {/* Speed dot visual */}
                  <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-3 py-1 text-xs font-medium text-[var(--text-primary)]">
                    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                      {[1, 2, 3].map((idx) => (
                        <span
                          key={idx}
                          className={`h-1.5 w-1.5 rounded-full ${
                            idx <= speedVisual.dots
                              ? 'bg-emerald-500'
                              : 'bg-[var(--border-strong)]'
                          }`}
                        />
                      ))}
                    </span>
                    <span>{speedVisual.label}</span>
                  </div>

                  {/* Download size */}
                  <div className="inline-flex items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-3 py-1 text-xs font-medium text-[var(--text-primary)] tabular-nums">
                    {formatDownloadShort(bestQuantEval.diskGb)}
                  </div>

                  {/* License */}
                  <div className="inline-flex items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
                    {getLicensePill(spotlightModel.licenseCategory)}
                  </div>
                </div>
              </div>

              {/* Clever Component: 1-Tap "Run It Now" macOS-Style Terminal Bar */}
              <div className="overflow-hidden rounded-xl border border-black/10 bg-[#0c0c0f] text-zinc-100 shadow-md dark:border-white/[0.1]">
                {/* Terminal top bar */}
                <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-white/[0.025] px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="hidden sm:flex items-center gap-1.5" aria-hidden="true">
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    </div>
                    <div className="flex items-center gap-1 overflow-x-auto thin-scrollbar">
                      {terminalTabs.map((tab) => {
                        const active = tab.id === selectedTab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveRuntimeId(tab.id)}
                            className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                              active
                                ? 'bg-white/15 text-white'
                                : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-200'
                            }`}
                          >
                            {tab.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <CopyButton
                    text={selectedTab.command}
                    size="xs"
                    className="!border-white/15 !bg-white/[0.08] !text-zinc-100 hover:!border-white/25 hover:!bg-white/15 shrink-0"
                  />
                </div>

                {/* Single-line command viewport */}
                <div className="overflow-x-auto px-3.5 py-3.5 thin-scrollbar">
                  <code className="block whitespace-nowrap font-mono text-[13px] leading-snug text-zinc-100">
                    <span className="mr-2 select-none text-emerald-400">$</span>
                    {selectedTab.command}
                  </code>
                </div>

                {/* Expandable 1-line inline install drawer */}
                <div className="border-t border-white/[0.07] bg-white/[0.02]">
                  <button
                    type="button"
                    onClick={() => setInstallOpen((v) => !v)}
                    aria-expanded={installOpen}
                    className="flex w-full items-center justify-between px-3.5 py-2 text-left text-[11px] font-medium text-zinc-400 transition-colors hover:text-zinc-200 cursor-pointer"
                  >
                    <span>New to {selectedTab.installLabel}? 10-second install</span>
                    <ChevronDown
                      size={13}
                      className={`transition-transform duration-200 ${
                        installOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {installOpen ? (
                    <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] bg-black/30 px-3.5 py-2.5">
                      <code className="min-w-0 truncate font-mono text-[11.5px] text-zinc-300">
                        {selectedTab.installCmd}
                      </code>
                      <CopyButton
                        text={selectedTab.installCmd}
                        size="xs"
                        className="!border-white/15 !bg-white/[0.07] !text-zinc-200 hover:!bg-white/15 shrink-0"
                      />
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Clean bottom link row */}
              <div className="flex items-center justify-between gap-3 pt-0.5 text-xs">
                <a
                  href={`#/model/${spotlightModel.slug}`}
                  className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)] transition-opacity hover:opacity-75 no-underline"
                >
                  <span>Full specs & benchmarks</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </a>

                <button
                  type="button"
                  onClick={() => toggleCompare(spotlightModel.slug)}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    isCompared
                      ? 'bg-[var(--accent-cobalt)]/12 text-[var(--accent-cobalt)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {isCompared ? (
                    <>
                      <Check size={12} aria-hidden="true" />
                      <span>In Compare</span>
                    </>
                  ) : (
                    <>
                      <Plus size={12} aria-hidden="true" />
                      <span>Compare</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3 — Minimalist 3-Card Bento Strip */}
      <section aria-label="How local AI works" className="mx-auto mt-16 max-w-5xl px-4 sm:mt-20 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            How local AI works
          </h2>
          <div className="flex items-center gap-4 text-xs font-medium text-[var(--text-secondary)]">
            <a
              href="#/guides"
              className="inline-flex items-center gap-1 transition-colors hover:text-[var(--text-primary)] no-underline"
            >
              <span>Visual Guides →</span>
            </a>
            <a
              href="#/glossary"
              className="inline-flex items-center gap-1 transition-colors hover:text-[var(--text-primary)] no-underline"
            >
              <span>Plain-English Glossary →</span>
            </a>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              num: '01',
              title: '100% Private',
              copy: 'Downloads once. Runs offline with zero accounts or fees.',
            },
            {
              num: '02',
              title: 'Memory = Power',
              copy: 'Bigger models need more RAM or GPU memory. We do the math.',
            },
            {
              num: '03',
              title: 'One Free App',
              copy: 'Install Ollama or LM Studio once, then run any model.',
            },
          ].map((tile) => (
            <div
              key={tile.num}
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-2xs"
            >
              <p className="font-mono text-[11px] font-medium text-[var(--text-muted)]">
                {tile.num} · {tile.title}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {tile.copy}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 4 — Sleek Spotlight Search & Compact Library Preview */}
      <section aria-label="Search and explore models" className="mx-auto mt-16 max-w-5xl px-4 sm:mt-20 sm:px-6">
        {/* Raycast-inspired search input */}
        <div className="relative">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search all ${ALL_MODELS.length} models (e.g. DeepSeek, Llama, Flux, Whisper)...`}
            aria-label={`Search all ${ALL_MODELS.length} models`}
            className="h-12 w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] pr-16 pl-11 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] shadow-2xs transition-colors focus:border-[var(--border-strong)] focus:outline-none"
          />
          {trimmedSearch ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Reset
            </button>
          ) : (
            <kbd className="pointer-events-none absolute top-1/2 right-4 hidden -translate-y-1/2 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)] sm:inline-block">
              /
            </kbd>
          )}
        </div>

        {/* Search results OR Compact 6-row preview */}
        {trimmedSearch ? (
          <div className="mt-4">
            <div className="mb-2.5 flex items-center justify-between px-1 text-xs text-[var(--text-muted)]">
              <span className="tabular-nums">
                {searchResults.length}{' '}
                {searchResults.length === 1 ? 'match' : 'matches'} for “{trimmedSearch}”
              </span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Reset
              </button>
            </div>

            {searchResults.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-10 text-center">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No models matched “{trimmedSearch}”.
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Try searching by family name like Qwen, DeepSeek, Llama, Flux, or Whisper.
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-4 inline-flex items-center rounded-full bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-medium text-[var(--accent-primary-fg)] transition-opacity hover:opacity-90 cursor-pointer"
                >
                  Reset search
                </button>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)] shadow-2xs">
                {searchResults.map((model) => {
                  const pairing = pairingMap[model.slug];
                  const statusInfo = getFitStatusBadge(pairing.bestStatus);
                  return (
                    <a
                      key={model.slug}
                      href={`#/model/${model.slug}`}
                      className="group flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-[var(--bg-subtle)]/65 no-underline"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="truncate font-medium text-[var(--text-primary)]">
                          {model.name}
                        </span>
                        <span className="hidden truncate text-xs text-[var(--text-muted)] sm:inline">
                          {model.publisher}
                        </span>
                        <span className="shrink-0 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                          {ROLE_LABELS[model.modality]}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-3 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${statusInfo.dotClass}`}
                            aria-hidden="true"
                          />
                          <span className="hidden md:inline">{statusInfo.label}</span>
                        </span>
                        <span className="w-16 text-right font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                          {formatDownloadShort(pairing.bestQuant.diskGb)}
                        </span>
                        <ArrowRight
                          size={14}
                          className="text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--text-primary)]"
                          aria-hidden="true"
                        />
                      </div>
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-6">
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="font-display text-sm font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Popular on your {friendlyDeviceTitle}
              </h2>
              <span className="text-xs text-[var(--text-muted)] tabular-nums">
                6 of {ALL_MODELS.length} models
              </span>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)] shadow-2xs">
              {popularPreview.map((model) => {
                const pairing = pairingMap[model.slug];
                const statusInfo = getFitStatusBadge(pairing.bestStatus);
                return (
                  <a
                    key={model.slug}
                    href={`#/model/${model.slug}`}
                    className="group flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-[var(--bg-subtle)]/65 no-underline"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="truncate font-medium text-[var(--text-primary)]">
                        {model.name}
                      </span>
                      <span className="hidden truncate text-xs text-[var(--text-muted)] sm:inline">
                        {model.publisher}
                      </span>
                      <span className="shrink-0 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                        {ROLE_LABELS[model.modality]}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-3 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${statusInfo.dotClass}`}
                          aria-hidden="true"
                        />
                        <span className="hidden md:inline">{statusInfo.label}</span>
                      </span>
                      <span className="w-16 text-right font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        {formatDownloadShort(pairing.bestQuant.diskGb)}
                      </span>
                      <ArrowRight
                        size={14}
                        className="text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--text-primary)]"
                        aria-hidden="true"
                      />
                    </div>
                  </a>
                );
              })}
            </div>

            {/* Clean prominent Library & Hardware CTAs */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <a
                href="#/library"
                className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)] shadow-xs transition-opacity hover:opacity-90 no-underline"
              >
                <span>Explore all {ALL_MODELS.length} models in Library</span>
                <ArrowRight size={14} aria-hidden="true" />
              </a>

              <a
                href="#/hardware"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] no-underline"
              >
                <SlidersHorizontal size={13} aria-hidden="true" />
                <span>Customize hardware →</span>
              </a>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
