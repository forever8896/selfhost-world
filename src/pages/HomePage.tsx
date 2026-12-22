import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  Code2,
  Download,
  ExternalLink,
  Eye,
  Film,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Mic,
  Monitor,
  Plus,
  Search,
  SlidersHorizontal,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import type { Modality, ModelEntry } from '../types/model';
import type { FitStatus, HostOS } from '../types/hardware';
import { INTERFACE_CHOICES, type InterfaceChoiceId } from '../types/cart';
import { ALL_MODELS, MODEL_BY_SLUG, getModelsByModality } from '../data/models';
import { useWiki } from '../context/WikiContext';
import {
  generateStackBundle,
  getRecommendedStacksForHardware,
  type StackPresetRecommendation,
} from '../lib/stackScript';
import { searchModels } from '../lib/search';
import { CopyButton } from '../components/CopyButton';
import { ConciergeWidget } from '../components/ConciergeWidget';
import { DeviceWizard } from '../components/DeviceWizard';
import { PlaybookMiniGraphic, type PlaybookGraphicKind } from '../components/VisualGraphics';

type CatalogCategoryId =
  | 'llm'
  | 'coding'
  | 'reasoning'
  | 'vision'
  | 'audio'
  | 'image'
  | 'embedding'
  | 'video';

type LaunchTabId = 'setup' | 'custom-ui';

interface HomePageProps {
  initialTag?: string;
  initialModality?: Modality | 'all';
}

interface CatalogCategory {
  id: CatalogCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  Icon: typeof MessageSquare;
}

const CATALOG_CATEGORIES: CatalogCategory[] = [
  {
    id: 'llm',
    label: 'Chat',
    shortLabel: 'Chat',
    description: 'Everyday writing, answers, summaries, and personal assistants.',
    Icon: MessageSquare,
  },
  {
    id: 'coding',
    label: 'Code',
    shortLabel: 'Code',
    description: 'Write, debug, and refactor code across your own repositories.',
    Icon: Code2,
  },
  {
    id: 'reasoning',
    label: 'Reasoning',
    shortLabel: 'Reasoning',
    description: 'Step-by-step thinkers for math, logic, science, and complex plans.',
    Icon: Brain,
  },
  {
    id: 'vision',
    label: 'Vision',
    shortLabel: 'Vision',
    description: 'Read screenshots, photos, charts, receipts, and scanned pages.',
    Icon: Eye,
  },
  {
    id: 'audio',
    label: 'Audio & Voice',
    shortLabel: 'Audio & Voice',
    description: 'Offline transcription, natural speech synthesis, and local music.',
    Icon: Mic,
  },
  {
    id: 'image',
    label: 'Images',
    shortLabel: 'Images',
    description: 'Generate artwork, photography, posters, and image edits offline.',
    Icon: ImageIcon,
  },
  {
    id: 'embedding',
    label: 'Search / RAG',
    shortLabel: 'Search / RAG',
    description: 'Index PDFs, notes, and folders so your local assistant cites facts.',
    Icon: Search,
  },
  {
    id: 'video',
    label: 'Video',
    shortLabel: 'Video',
    description: 'Generate short motion clips from text prompts or still frames.',
    Icon: Film,
  },
];

const VALID_CATALOG_CATEGORIES = new Set<string>(CATALOG_CATEGORIES.map((c) => c.id));

const OS_OPTIONS: { id: HostOS; label: string }[] = [
  { id: 'macos', label: 'macOS' },
  { id: 'linux', label: 'Linux' },
  { id: 'windows', label: 'Windows' },
];

interface StackColorTheme {
  topEdge: string;
  hoverGlow: string;
  iconTile: string;
  ifaceBadge: string;
  capPill: string;
}

const DEFAULT_STACK_THEME: StackColorTheme = {
  topEdge: 'border-t-[3px] border-t-blue-500',
  hoverGlow:
    'hover:border-blue-500/40 hover:shadow-[0_14px_34px_-14px_rgba(37,99,235,0.22)] dark:hover:shadow-[0_16px_38px_-14px_rgba(59,130,246,0.28)]',
  iconTile:
    'border-blue-500/20 bg-blue-500/10 text-blue-600 dark:border-blue-400/25 dark:bg-blue-500/15 dark:text-blue-400',
  ifaceBadge:
    'border-blue-500/20 bg-blue-500/[0.08] text-blue-700 dark:border-blue-400/25 dark:bg-blue-500/15 dark:text-blue-300',
  capPill:
    'border-blue-500/15 bg-blue-500/[0.05] text-blue-800 dark:border-blue-400/20 dark:bg-blue-500/10 dark:text-blue-200',
};

const STACK_THEME_MAP: Record<string, StackColorTheme> = {
  'everyday-complete': DEFAULT_STACK_THEME,
  'coding-studio': {
    topEdge: 'border-t-[3px] border-t-emerald-500',
    hoverGlow:
      'hover:border-emerald-500/40 hover:shadow-[0_14px_34px_-14px_rgba(5,150,105,0.22)] dark:hover:shadow-[0_16px_38px_-14px_rgba(16,185,129,0.28)]',
    iconTile:
      'border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-400',
    ifaceBadge:
      'border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300',
    capPill:
      'border-emerald-500/15 bg-emerald-500/[0.05] text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-200',
  },
  'private-research': {
    topEdge: 'border-t-[3px] border-t-amber-500',
    hoverGlow:
      'hover:border-amber-500/40 hover:shadow-[0_14px_34px_-14px_rgba(217,119,6,0.22)] dark:hover:shadow-[0_16px_38px_-14px_rgba(245,158,11,0.28)]',
    iconTile:
      'border-amber-500/20 bg-amber-500/10 text-amber-600 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-400',
    ifaceBadge:
      'border-amber-500/20 bg-amber-500/[0.08] text-amber-800 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-300',
    capPill:
      'border-amber-500/15 bg-amber-500/[0.06] text-amber-800 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-200',
  },
  'creator-multimodal': {
    topEdge: 'border-t-[3px] border-t-rose-500',
    hoverGlow:
      'hover:border-rose-500/40 hover:shadow-[0_14px_34px_-14px_rgba(225,29,72,0.2)] dark:hover:shadow-[0_16px_38px_-14px_rgba(244,63,94,0.26)]',
    iconTile:
      'border-rose-500/20 bg-rose-500/10 text-rose-600 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-400',
    ifaceBadge:
      'border-rose-500/20 bg-rose-500/[0.08] text-rose-700 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-300',
    capPill:
      'border-rose-500/15 bg-rose-500/[0.05] text-rose-800 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-200',
  },
  'build-your-own': {
    topEdge: 'border-t-[3px] border-t-cyan-500',
    hoverGlow:
      'hover:border-cyan-500/40 hover:shadow-[0_14px_34px_-14px_rgba(13,148,136,0.22)] dark:hover:shadow-[0_16px_38px_-14px_rgba(6,182,212,0.28)]',
    iconTile:
      'border-cyan-500/20 bg-cyan-500/10 text-cyan-600 dark:border-cyan-400/25 dark:bg-cyan-500/15 dark:text-cyan-400',
    ifaceBadge:
      'border-cyan-500/20 bg-cyan-500/[0.08] text-cyan-800 dark:border-cyan-400/25 dark:bg-cyan-500/15 dark:text-cyan-300',
    capPill:
      'border-cyan-500/15 bg-cyan-500/[0.05] text-cyan-800 dark:border-cyan-400/20 dark:bg-cyan-500/10 dark:text-cyan-200',
  },
};

interface CategoryColorTheme {
  dot: string;
  activeTab: string;
  inactiveHover: string;
  cardHover: string;
}

const CATEGORY_COLOR_MAP: Record<CatalogCategoryId, CategoryColorTheme> = {
  llm: {
    dot: 'bg-blue-500',
    activeTab: 'border-blue-600 bg-blue-600 text-white shadow-xs shadow-blue-600/25',
    inactiveHover: 'hover:border-blue-500/40 hover:text-blue-700 dark:hover:text-blue-300',
    cardHover: 'hover:border-blue-500/40',
  },
  coding: {
    dot: 'bg-emerald-500',
    activeTab: 'border-emerald-600 bg-emerald-600 text-white shadow-xs shadow-emerald-600/25',
    inactiveHover: 'hover:border-emerald-500/40 hover:text-emerald-700 dark:hover:text-emerald-300',
    cardHover: 'hover:border-emerald-500/40',
  },
  reasoning: {
    dot: 'bg-indigo-500',
    activeTab: 'border-indigo-600 bg-indigo-600 text-white shadow-xs shadow-indigo-600/25',
    inactiveHover: 'hover:border-indigo-500/40 hover:text-indigo-700 dark:hover:text-indigo-300',
    cardHover: 'hover:border-indigo-500/40',
  },
  vision: {
    dot: 'bg-teal-500',
    activeTab: 'border-teal-600 bg-teal-600 text-white shadow-xs shadow-teal-600/25',
    inactiveHover: 'hover:border-teal-500/40 hover:text-teal-700 dark:hover:text-teal-300',
    cardHover: 'hover:border-teal-500/40',
  },
  audio: {
    dot: 'bg-amber-500',
    activeTab: 'border-amber-600 bg-amber-600 text-white shadow-xs shadow-amber-600/25',
    inactiveHover: 'hover:border-amber-500/40 hover:text-amber-700 dark:hover:text-amber-300',
    cardHover: 'hover:border-amber-500/40',
  },
  image: {
    dot: 'bg-rose-500',
    activeTab: 'border-rose-600 bg-rose-600 text-white shadow-xs shadow-rose-600/25',
    inactiveHover: 'hover:border-rose-500/40 hover:text-rose-700 dark:hover:text-rose-300',
    cardHover: 'hover:border-rose-500/40',
  },
  embedding: {
    dot: 'bg-cyan-500',
    activeTab: 'border-cyan-600 bg-cyan-600 text-white shadow-xs shadow-cyan-600/25',
    inactiveHover: 'hover:border-cyan-500/40 hover:text-cyan-700 dark:hover:text-cyan-300',
    cardHover: 'hover:border-cyan-500/40',
  },
  video: {
    dot: 'bg-orange-500',
    activeTab: 'border-orange-600 bg-orange-600 text-white shadow-xs shadow-orange-600/25',
    inactiveHover: 'hover:border-orange-500/40 hover:text-orange-700 dark:hover:text-orange-300',
    cardHover: 'hover:border-orange-500/40',
  },
};

const TERMINAL_CMD_TOKENS = new Set([
  'ollama',
  'brew',
  'winget',
  'curl',
  'uvx',
  'pip',
  'npm',
  'python3',
  'open',
  'echo',
  'command',
  'sh',
  'pull',
  'install',
  'serve',
  'run',
  'i',
  'opencode',
]);

const TERMINAL_MODEL_TOKENS = new Set([
  'faster-whisper',
  'kokoro',
  'soundfile',
  'open-webui',
  'opencode-ai',
  'lm-studio',
  'anythingllm',
  'Ollama.Ollama',
  '"LM',
  'Studio"',
  '"AnythingLLM"',
  'http.server',
]);

function renderHighlightedCommand(command: string) {
  const parts = command.split(/(\s+)/);
  return parts.map((part, idx) => {
    if (!part || /^\s+$/.test(part)) {
      return <span key={idx}>{part}</span>;
    }
    if (part === '&&' || part === '||' || part === '|' || part === '&' || part === '>/dev/null') {
      return (
        <span key={idx} className="text-slate-500">
          {part}
        </span>
      );
    }
    if (part.includes('http://') || part.includes('https://') || part.startsWith('OLLAMA_')) {
      return (
        <span key={idx} className="text-teal-300">
          {part}
        </span>
      );
    }
    if (TERMINAL_CMD_TOKENS.has(part)) {
      return (
        <span key={idx} className="font-medium text-sky-300">
          {part}
        </span>
      );
    }
    if (
      TERMINAL_MODEL_TOKENS.has(part) ||
      (part.includes(':') && !part.startsWith('-'))
    ) {
      return (
        <span key={idx} className="text-amber-300">
          {part}
        </span>
      );
    }
    if (part.startsWith('-')) {
      return (
        <span key={idx} className="text-slate-400">
          {part}
        </span>
      );
    }
    return (
      <span key={idx} className="text-slate-200">
        {part}
      </span>
    );
  });
}

const STACK_GRAPHIC_MAP: Record<string, PlaybookGraphicKind> = {
  'everyday-complete': 'message',
  'coding-studio': 'code',
  'private-research': 'file-text',
  'creator-multimodal': 'image',
  'build-your-own': 'keyboard',
};

const INTERFACE_ICON_MAP: Record<InterfaceChoiceId, typeof Globe> = {
  'open-webui': Globe,
  'lm-studio': Monitor,
  anythingllm: FolderOpen,
  opencode: Terminal,
  'custom-web-ui': Code2,
};

const INTERFACE_SHORT_TAGLINES: Record<InterfaceChoiceId, string> = {
  'open-webui': 'ChatGPT-style browser workspace',
  'lm-studio': 'Native desktop app (no terminal)',
  anythingllm: 'Private PDF & folder workspace',
  opencode: 'Terminal & editor coding agent',
  'custom-web-ui': 'Single-file HTML/JS app + local API',
};

const ROLE_LABELS: Record<Modality, string> = {
  llm: 'Chat',
  coding: 'Code',
  reasoning: 'Reasoning',
  vision: 'Vision',
  image: 'Images',
  audio: 'Audio & Voice',
  video: 'Video',
  embedding: 'Search / RAG',
  edge: 'Compact',
};

const PLAIN_MODEL_BLURBS: Record<string, string> = {
  'qwen3-8b': 'Sharp, fast everyday assistant for writing, answers, and quick thinking.',
  'qwen3-32b': 'Flagship all-round local assistant for writing, analysis, and deep questions.',
  'qwen3-30b-a3b': 'Surprisingly fast big-brain assistant for chat, summaries, and daily work.',
  'qwen3-235b-a22b': 'Studio-scale flagship assistant built for workstation-class computers.',
  'qwen3-4b': 'Snappy pocket-sized assistant that runs effortlessly on everyday laptops.',
  'qwen3-1-7b': 'Ultra-light instant assistant built for thin laptops and compact devices.',
  'llama-3-3-70b': 'Meta heavyweight generalist for nuanced writing, summaries, and chat.',
  'llama-4-scout': 'Versatile next-gen assistant that reads long documents and images.',
  'llama-3-2-3b': 'Featherweight everyday chat assistant with near-instant replies.',
  'gemma-3-27b': 'Crisp all-rounder from Google for writing, research, and reading images.',
  'gemma-3-12b': 'Balanced everyday assistant from Google that also understands photos.',
  'gemma-3-4b': 'Compact Google assistant that handles chat and images on small laptops.',
  'mistral-small-3-1-24b': 'Clean, quick European assistant for writing, images, and reliable answers.',
  'deepseek-v3-0324': 'Massive open frontier assistant built for server-grade computers.',
  'smollm2-1-7b': 'Tiny, super-responsive offline assistant that barely touches your memory.',
  'qwen2-5-coder-32b': 'Top-tier local coding partner for refactoring, debugging, and new features.',
  'qwen2-5-coder-14b': 'Sweet-spot local coding assistant with strong accuracy across languages.',
  'qwen2-5-coder-7b': 'Lightweight, snappy coding helper for autocomplete and quick fixes.',
  'qwen3-coder-30b-a3b': 'Fast agentic coder built to navigate whole projects and fix bugs.',
  'devstral-small-24b': 'Purpose-built software engineering assistant for multi-file code tasks.',
  'codestral-22b': 'Fast inline code completion and editing specialist by Mistral.',
  'deepseek-coder-v2-lite': 'Swift, memory-friendly coding model covering hundreds of languages.',
  'flux-1-dev': 'Photorealistic image generator famous for crisp details and readable text.',
  'flux-1-schnell': 'Ultra-fast image generator that creates sharp artwork in seconds.',
  'flux-1-kontext-dev': 'Edit existing photos with plain-English instructions while keeping subjects consistent.',
  'sdxl-1-0': 'Classic open image generator with thousands of community art styles.',
  'sd-3-5-large': 'High-detail image generator with crisp lighting and varied art styles.',
  'hidream-i1-full': 'Open high-resolution image generator built for rich scenes and sharp text.',
  'whisper-large-v3-turbo': 'Fast, accurate offline speech-to-text across nearly 100 languages.',
  'whisper-large-v3': 'Gold-standard offline transcription for podcasts, meetings, and voice notes.',
  'kokoro-82m': 'Natural, expressive text-to-speech that speaks in real time on any laptop.',
  'chatterbox-tts': 'Expressive voice cloning and natural speech with controllable emotion.',
  'orpheus-3b-tts': 'Human-sounding voice synthesis with natural expression and tone.',
  'ace-step-3-5b': 'Generate complete songs with lyrics and vocals right on your computer.',
  'deepseek-r1-distill-qwen-14b': 'Step-by-step problem solver for math, logic puzzles, and tough questions.',
  'deepseek-r1-distill-qwen-32b': 'Heavy-duty local thinker for math, science, and structured reasoning.',
  'deepseek-r1-distill-qwen-7b': 'Compact step-by-step thinker built to fit smaller laptops smoothly.',
  'deepseek-r1-671b': 'Full-scale open reasoning powerhouse for workstation-class machines.',
  'qwq-32b': 'Deep analytical thinker built for complex math, logic, and planning.',
  'phi-4-reasoning-plus': 'Focused science and math thinker from Microsoft in a mid-sized footprint.',
  'gpt-oss-20b': 'Open-weights thinker from OpenAI with adjustable reasoning depth.',
  'qwen2-5-vl-7b': 'Reads screenshots, receipts, charts, and PDFs accurately on normal laptops.',
  'qwen2-5-vl-72b': 'Flagship visual reader for dense documents, charts, and video clips.',
  'pixtral-12b': 'Sharp visual assistant great for turning UI screenshots into clean code.',
  'internvl3-14b': 'Strong all-round visual assistant for charts, slides, and complex docs.',
  'llama-3-2-11b-vision': 'Approachable visual assistant from Meta for analyzing photos and docs.',
  'wan-2-1-1-3b': 'Create short 5-second AI video clips on a standard desktop computer.',
  'wan-2-1-14b': 'High-motion cinematic video generator from text prompts or still images.',
  'hunyuan-video-13b': 'Realistic, cinematic text-to-video generator for high-memory machines.',
  'ltx-video-2b': 'Fast local video generator built for rapid creative previews.',
  'bge-m3': 'Multilingual document indexer for accurate search across 100+ languages.',
  'nomic-embed-text-v1-5': 'Fast, lightweight local search engine for PDFs, notes, and folders.',
  'qwen3-embedding-8b': 'High-precision document search encoder for large private libraries.',
  'qwen3-embedding-0-6b': 'Featherweight instant search indexer that runs effortlessly on any laptop.',
  'bge-reranker-v2-m3': 'Precision second-pass ranker that surfaces the exact right paragraph.',
};

function getPlainBlurb(model: ModelEntry): string {
  if (PLAIN_MODEL_BLURBS[model.slug]) {
    return PLAIN_MODEL_BLURBS[model.slug];
  }
  const raw = model.subtitle || model.summary;
  const cleaned = raw
    .replace(/\b\d+(\.\d+)?[BM]\b/gi, '')
    .replace(
      /\b(dense|sparse|MoE|GQA|MLA|DiT|VLM|FIM|RL-trained|quantized|Q4_K_M|FP8|BF16|GGUF|VRAM|KV|128K|256K|32K|10M-token)\b/gi,
      ''
    )
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .trim();
  const capped = cleaned.length > 92 ? `${cleaned.slice(0, 89).trim()}...` : cleaned;
  return capped.endsWith('.') ? capped : `${capped}.`;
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

function getFitIndicator(status: FitStatus): {
  label: string;
  dotClass: string;
  textClass: string;
} {
  switch (status) {
    case 'runs-great':
      return {
        label: 'Runs smoothly',
        dotClass: 'bg-emerald-500',
        textClass: 'text-emerald-700 dark:text-emerald-300',
      };
    case 'tight-fit':
    case 'partial-offload':
      return {
        label: 'Tight fit',
        dotClass: 'bg-amber-500',
        textClass: 'text-amber-700 dark:text-amber-300',
      };
    case 'wont-fit':
      return {
        label: 'Too large for this computer',
        dotClass: 'bg-rose-500',
        textClass: 'text-rose-700 dark:text-rose-300',
      };
  }
}

function isStackLoaded(
  stack: StackPresetRecommendation,
  cartSlugs: string[],
  cartInterface: InterfaceChoiceId
): boolean {
  if (cartInterface !== stack.interfaceId) return false;
  if (cartSlugs.length !== stack.modelSlugs.length) return false;
  const set = new Set(cartSlugs);
  return stack.modelSlugs.every((s) => set.has(s));
}

function triggerTextDownload(filename: string, content: string, mimeType: string): void {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function HomePage({ initialTag = '', initialModality = 'all' }: HomePageProps) {
  const {
    hardware,
    setHardware,
    prefs,
    pairingMap,
    cartModelSlugs,
    cartInterface,
    toggleCart,
    removeFromCart,
    setCartInterface,
    loadStackIntoCart,
    clearCart,
  } = useWiki();

  const [activeCategory, setActiveCategory] = useState<CatalogCategoryId>(() => {
    if (initialModality === 'edge') return 'llm';
    if (VALID_CATALOG_CATEGORIES.has(initialModality)) {
      return initialModality as CatalogCategoryId;
    }
    return 'llm';
  });

  const [launchTab, setLaunchTab] = useState<LaunchTabId>('setup');
  const [searchQuery, setSearchQuery] = useState(initialTag);
  const [downloadedKey, setDownloadedKey] = useState<'script' | 'html' | null>(null);
  const downloadTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (downloadTimerRef.current !== null) {
        window.clearTimeout(downloadTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (initialTag) setSearchQuery(initialTag);
  }, [initialTag]);

  useEffect(() => {
    if (initialModality === 'edge') {
      setActiveCategory('llm');
    } else if (VALID_CATALOG_CATEGORIES.has(initialModality)) {
      setActiveCategory(initialModality as CatalogCategoryId);
    }
  }, [initialModality]);

  // 5 hardware-matched Recommended Local Stacks
  const recommendedStacks = useMemo(
    () => getRecommendedStacksForHardware(hardware, ALL_MODELS, prefs),
    [hardware, prefs]
  );

  // Resolved models in the shopping cart
  const cartModels = useMemo(
    () =>
      cartModelSlugs
        .map((slug) => MODEL_BY_SLUG[slug])
        .filter((m): m is ModelEntry => Boolean(m)),
    [cartModelSlugs]
  );

  const cartSlugSet = useMemo(() => new Set(cartModelSlugs), [cartModelSlugs]);

  // Live generated 1-command launch bundle + custom Web UI starter
  const stackBundle = useMemo(
    () => generateStackBundle(cartModels, cartInterface, hardware, prefs),
    [cartModels, cartInterface, hardware, prefs]
  );

  // Top 4 best-fitting models in the selected catalog category
  const categoryModels = useMemo(() => {
    const rawPool =
      activeCategory === 'llm'
        ? ALL_MODELS.filter((m) => m.modality === 'llm' || m.modality === 'edge')
        : getModelsByModality(activeCategory);

    const unique = new Map<string, ModelEntry>();
    for (const m of rawPool) {
      if (!unique.has(m.slug)) unique.set(m.slug, m);
    }

    return Array.from(unique.values())
      .map((model) => ({ model, pairing: pairingMap[model.slug] }))
      .filter((x) => Boolean(x.pairing))
      .sort((a, b) => {
        const rankDiff = fitRank(b.pairing.bestStatus) - fitRank(a.pairing.bestStatus);
        if (rankDiff !== 0) return rankDiff;
        const primaryDiff =
          (b.model.modality === activeCategory ? 1 : 0) -
          (a.model.modality === activeCategory ? 1 : 0);
        if (primaryDiff !== 0) return primaryDiff;
        if (b.pairing.fitScore !== a.pairing.fitScore) {
          return b.pairing.fitScore - a.pairing.fitScore;
        }
        return (a.model.popularity ?? 999) - (b.model.popularity ?? 999);
      })
      .slice(0, 4);
  }, [activeCategory, pairingMap]);

  // Count how many models currently in cart belong to each category (for subtle tab indicators)
  const cartCountByCategory = useMemo(() => {
    const counts: Record<CatalogCategoryId, number> = {
      llm: 0,
      coding: 0,
      reasoning: 0,
      vision: 0,
      audio: 0,
      image: 0,
      embedding: 0,
      video: 0,
    };
    for (const m of cartModels) {
      const cat: CatalogCategoryId = m.modality === 'edge' ? 'llm' : m.modality;
      counts[cat] = (counts[cat] ?? 0) + 1;
    }
    return counts;
  }, [cartModels]);

  // Live instant Atlas search across all 54 models
  const trimmedSearch = searchQuery.trim();
  const searchResults = useMemo(() => {
    if (!trimmedSearch) return [];
    return searchModels(ALL_MODELS, trimmedSearch).slice(0, 12);
  }, [trimmedSearch]);

  const activeCategoryMeta =
    CATALOG_CATEGORIES.find((c) => c.id === activeCategory) ?? CATALOG_CATEGORIES[0];

  const handleDownloadInstaller = () => {
    triggerTextDownload(
      stackBundle.scriptFilename,
      stackBundle.downloadScript,
      'text/plain;charset=utf-8'
    );
    setDownloadedKey('script');
    if (downloadTimerRef.current !== null) window.clearTimeout(downloadTimerRef.current);
    downloadTimerRef.current = window.setTimeout(() => setDownloadedKey(null), 1800);
  };

  const handleDownloadStarterHtml = () => {
    triggerTextDownload(
      'local-ai.html',
      stackBundle.customUiStarterHtml,
      'text/html;charset=utf-8'
    );
    setDownloadedKey('html');
    if (downloadTimerRef.current !== null) window.clearTimeout(downloadTimerRef.current);
    downloadTimerRef.current = window.setTimeout(() => setDownloadedKey(null), 1800);
  };

  const readinessTone =
    cartModels.length === 0
      ? {
          dot: 'bg-[var(--text-muted)]',
          bar: 'bg-[var(--border-strong)] w-0',
          text: 'text-[var(--text-secondary)]',
        }
      : stackBundle.verdictTone === 'great'
      ? {
          dot: 'bg-emerald-500',
          bar: 'bg-emerald-500 w-full',
          text: 'text-emerald-700 dark:text-emerald-300',
        }
      : stackBundle.verdictTone === 'tight'
      ? {
          dot: 'bg-amber-500',
          bar: 'bg-amber-500 w-3/4',
          text: 'text-amber-700 dark:text-amber-300',
        }
      : {
          dot: 'bg-rose-500',
          bar: 'bg-rose-500 w-full',
          text: 'text-rose-700 dark:text-rose-300',
        };

  return (
    <div className="editorial-hero-wash">
      {/* =====================================================================
          BEAT 1 — Authoritative Minimalist Hero + Effortless 1-Tap Computer Confirmation
         ===================================================================== */}
      <section className="relative overflow-hidden border-b border-[var(--border-hairline)]">
        <div
          className="ow-dot-grid ow-dot-grid-fade pointer-events-none absolute inset-0"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-6xl px-4 pt-10 pb-9 text-center sm:px-6 sm:pt-16 sm:pb-12">
          <p className="ow-animate-in inline-flex max-w-full items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/[0.07] px-3.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-blue-700 shadow-2xs dark:border-blue-400/25 dark:bg-blue-500/[0.12] dark:text-blue-300 sm:text-[11px] sm:tracking-[0.11em]">
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span className="min-w-0">
              OPENWEIGHTS · {ALL_MODELS.length} OPEN MODELS · 9 MODALITIES · 100% LOCAL
            </span>
          </p>

          <h1 className="ow-animate-in mx-auto mt-5 max-w-4xl font-display text-4xl font-bold tracking-[-0.04em] leading-[1.02] text-[var(--text-primary)] sm:text-6xl lg:text-[64px]">
            The Open-Source{' '}
            <span className="bg-gradient-to-r from-blue-600 via-teal-600 to-emerald-600 bg-clip-text text-transparent dark:from-blue-400 dark:via-teal-300 dark:to-emerald-400">
              AI Atlas.
            </span>
          </h1>

          <p className="ow-animate-in mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-[var(--text-secondary)] sm:text-lg">
            The comprehensive map of local open-source AI. Match models to your computer, assemble
            your stack, and launch both the models and your interface with one command.
          </p>

          {/* Effortless 1-2 tap hardware confirmation (zero VRAM questions) */}
          <div className="ow-animate-in mx-auto mt-7 flex w-full max-w-3xl justify-center text-left">
            <DeviceWizard />
          </div>
        </div>
      </section>

      {/* =====================================================================
          BEAT 2 — THE CENTERPIECE: Interactive Local Stack Shopping Cart Studio
         ===================================================================== */}
      <section
        id="stack-builder"
        aria-label="Local Stack Shopping Cart Studio"
        className="mx-auto max-w-6xl px-4 pt-10 pb-14 sm:px-6 sm:pt-14 sm:pb-18"
      >
        {/* Top Row — Recommended Local Stacks for Your Computer */}
        <div className="mb-10 sm:mb-12">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-blue-600 dark:text-blue-400">
                STEP 1 · RECOMMENDED LOCAL STACKS FOR YOUR COMPUTER
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-bold tracking-[-0.03em] text-[var(--text-primary)] sm:text-[30px]">
                Start with a matched stack, or build your own.
              </h2>
            </div>
            <p className="m-0 max-w-md text-xs leading-relaxed text-[var(--text-secondary)] sm:text-right sm:text-[13px]">
              Every stack below automatically selects the best-fitting models for your computer and
              wires them to an interaction interface.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-6">
            {recommendedStacks.map((stack, index) => {
              const active = isStackLoaded(stack, cartModelSlugs, cartInterface);
              const graphicKind = STACK_GRAPHIC_MAP[stack.id] ?? 'message';
              const stackTheme = STACK_THEME_MAP[stack.id] ?? DEFAULT_STACK_THEME;
              const resolvedModels = stack.modelSlugs
                .map((slug) => MODEL_BY_SLUG[slug])
                .filter((m): m is ModelEntry => Boolean(m));
              const stackDownloadGb = resolvedModels.reduce((sum, m) => {
                const p = pairingMap[m.slug];
                return sum + (p?.bestQuant.diskGb ?? 0);
              }, 0);
              const ifaceName =
                INTERFACE_CHOICES.find((i) => i.id === stack.interfaceId)?.name ?? 'Open WebUI';

              return (
                <div
                  key={stack.id}
                  className={`editorial-card ow-card-hover flex min-w-0 flex-col justify-between rounded-2xl p-4 sm:p-5 ${
                    stackTheme.topEdge
                  } ${stackTheme.hoverGlow} ${index < 3 ? 'lg:col-span-2' : 'lg:col-span-3'} ${
                    active
                      ? 'ring-2 ring-emerald-500/35 bg-[var(--bg-surface)] dark:ring-emerald-400/35'
                      : ''
                  }`}
                >
                  <div>
                    {/* Header row: miniature graphic + interface/size pill */}
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${stackTheme.iconTile}`}
                      >
                        <PlaybookMiniGraphic kind={graphicKind} className="h-8 w-8" />
                      </span>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${stackTheme.ifaceBadge}`}
                        >
                          {ifaceName}
                        </span>
                        <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[var(--text-muted)] tabular-nums">
                          {formatDownloadShort(stackDownloadGb)}
                        </span>
                      </div>
                    </div>

                    {/* Title + concise 1-line tagline */}
                    <h3 className="mt-3.5 font-display text-[17px] font-bold tracking-[-0.025em] text-[var(--text-primary)]">
                      {stack.name}
                    </h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      {stack.tagline}
                    </p>

                    {/* Capability pills */}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {stack.includes.map((cap) => (
                        <span
                          key={cap}
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${stackTheme.capPill}`}
                        >
                          {cap}
                        </span>
                      ))}
                    </div>

                    {/* Auto-sized matched models inside this stack */}
                    <div className="mt-3.5 border-t border-[var(--border-hairline)] pt-3">
                      <p className="m-0 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
                        Matched models ({resolvedModels.length})
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {resolvedModels.map((m) => {
                          const status = pairingMap[m.slug]?.bestStatus ?? 'runs-great';
                          const fit = getFitIndicator(status);
                          return (
                            <span
                              key={m.slug}
                              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)]"
                            >
                              <span
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${fit.dotClass}`}
                                aria-hidden="true"
                              />
                              <span className="truncate">{m.name}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* 1-click Load into Stack button */}
                  <div className="mt-4 pt-1">
                    <button
                      type="button"
                      onClick={() => loadStackIntoCart(stack.modelSlugs, stack.interfaceId)}
                      className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                        active
                          ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 shadow-2xs dark:border-emerald-400/40 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : 'ow-btn-primary'
                      }`}
                    >
                      {active ? (
                        <>
                          <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                          <span>Active in Stack</span>
                        </>
                      ) : (
                        <>
                          <Layers size={13} aria-hidden="true" />
                          <span>Load into Stack</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ===================================================================
            2-Column Interactive Cart Workbench (Left: Catalog | Right: Sticky Cart)
           =================================================================== */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-7">
          {/* LEFT COLUMN (lg:col-span-7) — Assemble Your Stack Catalog */}
          <div className="min-w-0 lg:col-span-7">
            <div className="editorial-card rounded-2xl p-4 sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-teal-600 dark:text-teal-400">
                    STEP 2 · CUSTOMIZE YOUR STACK
                  </p>
                  <h3 className="mt-1 font-display text-xl font-bold tracking-[-0.03em] text-[var(--text-primary)] sm:text-2xl">
                    Assemble Your Stack
                  </h3>
                </div>
                <a
                  href={`#/library?modality=${activeCategory}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 no-underline hover:underline dark:text-blue-400"
                >
                  <span>Browse all {ALL_MODELS.length} models</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </a>
              </div>

              {/* Clean Category Tabs with Cartographic Color Dots (wraps cleanly at 390px mobile) */}
              <div
                role="tablist"
                aria-label="Model categories"
                className="mt-4 flex flex-wrap gap-1.5 border-b border-[var(--border-hairline)] pb-4"
              >
                {CATALOG_CATEGORIES.map((cat) => {
                  const isSelected = activeCategory === cat.id;
                  const countInCart = cartCountByCategory[cat.id];
                  const catTheme = CATEGORY_COLOR_MAP[cat.id];
                  const Icon = cat.Icon;
                  return (
                    <button
                      key={cat.id}
                      role="tab"
                      type="button"
                      aria-selected={isSelected}
                      onClick={() => setActiveCategory(cat.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-150 cursor-pointer ${
                        isSelected
                          ? catTheme.activeTab
                          : `border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 text-[var(--text-secondary)] ${catTheme.inactiveHover}`
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          isSelected ? 'bg-white/90' : catTheme.dot
                        }`}
                        aria-hidden="true"
                      />
                      <Icon size={13} aria-hidden="true" />
                      <span>{cat.label}</span>
                      {countInCart > 0 ? (
                        <span
                          className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] font-semibold tabular-nums ${
                            isSelected
                              ? 'bg-white/25 text-white'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {countInCart}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {/* Category context line */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                <span>{activeCategoryMeta.description}</span>
                <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                  Top 4 best matches
                </span>
              </div>

              {/* Top 4 best-fitting model tiles */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {categoryModels.map(({ model, pairing }) => {
                  const inCart = cartSlugSet.has(model.slug);
                  const cartFull = !inCart && cartModelSlugs.length >= 8;
                  const fit = getFitIndicator(pairing.bestStatus);
                  const downloadLabel = formatDownloadShort(pairing.bestQuant.diskGb);
                  const activeCatTheme = CATEGORY_COLOR_MAP[activeCategory];

                  return (
                    <article
                      key={model.slug}
                      className={`flex min-w-0 flex-col justify-between rounded-xl border p-4 transition-all duration-150 ${
                        inCart
                          ? 'border-emerald-500/45 bg-emerald-500/[0.045] shadow-2xs dark:border-emerald-400/40 dark:bg-emerald-500/[0.08]'
                          : `border-[var(--border-hairline)] bg-[var(--bg-page)]/65 hover:bg-[var(--bg-surface)] hover:shadow-xs ${activeCatTheme.cardHover}`
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <a
                              href={`#/model/${model.slug}`}
                              className="block truncate font-display text-[15px] font-bold tracking-[-0.02em] text-[var(--text-primary)] no-underline hover:text-blue-600 hover:underline dark:hover:text-blue-400"
                            >
                              {model.name}
                            </a>
                            <p className="mt-0.5 truncate text-[11.5px] font-medium text-[var(--text-muted)]">
                              {model.publisher}
                            </p>
                          </div>

                          <span className="shrink-0 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--text-secondary)] tabular-nums">
                            {downloadLabel}
                          </span>
                        </div>

                        <p className="mt-2.5 line-clamp-2 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                          {getPlainBlurb(model)}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                        <span
                          className={`inline-flex min-w-0 items-center gap-1.5 text-[11.5px] font-medium ${fit.textClass}`}
                        >
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${fit.dotClass}`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{fit.label}</span>
                        </span>

                        <button
                          type="button"
                          disabled={cartFull}
                          onClick={() => toggleCart(model.slug)}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                            inCart
                              ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/22 dark:border-emerald-400/40 dark:bg-emerald-500/20 dark:text-emerald-300'
                              : 'border border-blue-500/30 bg-blue-500/[0.08] text-blue-700 hover:border-blue-600 hover:bg-blue-600 hover:text-white dark:border-blue-400/30 dark:bg-blue-500/15 dark:text-blue-300 dark:hover:border-blue-500 dark:hover:bg-blue-500 dark:hover:text-white'
                          }`}
                        >
                          {inCart ? (
                            <>
                              <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                              <span>In Stack</span>
                            </>
                          ) : (
                            <>
                              <Plus size={12} strokeWidth={2.5} aria-hidden="true" />
                              <span>Add to Stack</span>
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (lg:col-span-5) — Sticky Local Stack Cart & 1-Command Interface Launcher */}
          <aside
            aria-label="Your Local AI Stack Cart"
            className="min-w-0 lg:sticky lg:top-20 lg:col-span-5"
          >
            <div className="studio-surface overflow-hidden rounded-2xl border-t-[3px] border-t-blue-600">
              {/* Cart Header */}
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-gradient-to-r from-blue-500/[0.06] via-transparent to-teal-500/[0.05] px-4 py-3.5 sm:px-5">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-teal-600 text-white shadow-xs shadow-blue-600/25">
                    <Layers size={14} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="m-0 truncate font-display text-[15px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
                      Your Local AI Stack
                    </h3>
                  </div>
                  <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full border border-blue-500/25 bg-blue-500/10 px-1.5 font-mono text-[11px] font-semibold text-blue-700 dark:border-blue-400/30 dark:bg-blue-500/15 dark:text-blue-300 tabular-nums">
                    {cartModels.length}
                  </span>
                </div>

                {cartModels.length > 0 ? (
                  <button
                    type="button"
                    onClick={clearCart}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <Trash2 size={12} aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                ) : null}
              </div>

              <div className="space-y-5 p-4 sm:p-5">
                {/* 1. Selected Models List */}
                <div>
                  {cartModels.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/50 px-4 py-5 text-center">
                      <p className="m-0 text-xs font-semibold text-[var(--text-primary)]">
                        Your stack is empty
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                        Pick a recommended stack above or add individual models on the left.
                      </p>
                      {recommendedStacks[0] ? (
                        <button
                          type="button"
                          onClick={() =>
                            loadStackIntoCart(
                              recommendedStacks[0].modelSlugs,
                              recommendedStacks[0].interfaceId
                            )
                          }
                          className="ow-btn-primary mt-3 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          <Plus size={12} aria-hidden="true" />
                          <span>Load Complete Personal Stack</span>
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <ul className="m-0 list-none space-y-1.5 p-0">
                      {cartModels.map((model) => {
                        const pairing = pairingMap[model.slug];
                        const fit = getFitIndicator(pairing?.bestStatus ?? 'runs-great');
                        const sizeLabel = formatDownloadShort(pairing?.bestQuant.diskGb ?? 0);

                        return (
                          <li
                            key={model.slug}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]/70 px-3 py-2"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className={`h-2 w-2 shrink-0 rounded-full ${fit.dotClass}`}
                                title={fit.label}
                                aria-hidden="true"
                              />
                              <a
                                href={`#/model/${model.slug}`}
                                className="truncate text-xs font-semibold text-[var(--text-primary)] no-underline hover:text-blue-600 hover:underline dark:hover:text-blue-400"
                              >
                                {model.name}
                              </a>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                                {sizeLabel}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeFromCart(model.slug)}
                                aria-label={`Remove ${model.name} from stack`}
                                className="inline-flex h-5 w-5 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                              >
                                <X size={12} aria-hidden="true" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {/* Live Stack Readiness Bar */}
                  <div className="mt-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 p-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[var(--text-secondary)]">
                        Total Download
                      </span>
                      <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                        {cartModels.length > 0
                          ? `~${formatGbClean(stackBundle.totalDownloadGb)} GB`
                          : '0 GB'}
                      </span>
                    </div>

                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${readinessTone.bar}`}
                      />
                    </div>

                    <div className="mt-2 flex items-start gap-2">
                      <span
                        className={`mt-1 h-2 w-2 shrink-0 rounded-full ${readinessTone.dot}`}
                        aria-hidden="true"
                      />
                      <p className={`m-0 text-[11.5px] leading-snug font-medium ${readinessTone.text}`}>
                        {stackBundle.verdictLabel}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 2. Choose Your Interaction Interface */}
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="m-0 font-mono text-[10.5px] font-semibold uppercase tracking-[0.09em] text-teal-700 dark:text-teal-400">
                      CHOOSE YOUR INTERACTION INTERFACE
                    </p>
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="Choose your interaction interface"
                    className="grid grid-cols-1 gap-1.5"
                  >
                    {INTERFACE_CHOICES.map((choice) => {
                      const selected = cartInterface === choice.id;
                      const Icon = INTERFACE_ICON_MAP[choice.id];
                      const shortTagline =
                        INTERFACE_SHORT_TAGLINES[choice.id] ?? choice.tagline;

                      return (
                        <button
                          key={choice.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setCartInterface(choice.id)}
                          className={`flex w-full min-w-0 items-center justify-between gap-2.5 rounded-xl border px-3 py-2 text-left transition-all duration-150 cursor-pointer ${
                            selected
                              ? 'border-blue-500/60 bg-blue-500/[0.08] shadow-2xs dark:border-blue-400/55 dark:bg-blue-500/[0.14]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-blue-500/35 hover:bg-[var(--bg-subtle)]/50'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                                selected
                                  ? 'border-blue-500/30 bg-blue-500/15 text-blue-600 dark:border-blue-400/35 dark:text-blue-300'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                              }`}
                            >
                              <Icon size={13} aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <div
                                className={`truncate text-xs font-semibold ${
                                  selected
                                    ? 'text-blue-700 dark:text-blue-300'
                                    : 'text-[var(--text-primary)]'
                                }`}
                              >
                                {choice.name}
                              </div>
                              <div className="truncate text-[11px] text-[var(--text-muted)]">
                                {shortTagline}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              selected
                                ? 'border-emerald-500 bg-emerald-500 text-white'
                                : 'border-[var(--border-strong)] bg-transparent'
                            }`}
                            aria-hidden="true"
                          >
                            {selected ? <Check size={10} strokeWidth={3} /> : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Live Launch Output — Tabbed Dark Midnight Terminal + Live OS Switcher */}
                <div className="ow-terminal-surface overflow-hidden rounded-xl text-slate-100">
                  {/* Terminal top chrome bar + mode tabs */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-3 py-2">
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-400/75" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400/75" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/75" />
                    </div>

                    <div
                      role="tablist"
                      aria-label="Launch output tabs"
                      className="inline-flex rounded-lg bg-white/[0.06] p-0.5"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={launchTab === 'setup'}
                        onClick={() => setLaunchTab('setup')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          launchTab === 'setup'
                            ? 'bg-blue-600 text-white shadow-2xs'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        One-Command Setup
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={launchTab === 'custom-ui'}
                        onClick={() => setLaunchTab('custom-ui')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          launchTab === 'custom-ui'
                            ? 'bg-blue-600 text-white shadow-2xs'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        Build Your Own UI
                      </button>
                    </div>
                  </div>

                  {/* Live OS Switcher Bar (macOS · Linux · Windows) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/25 px-3 py-2">
                    <span className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-slate-400">
                      {hardware.os === 'windows' ? 'PowerShell' : 'Shell'} · Target OS
                    </span>

                    <div
                      role="group"
                      aria-label="Target operating system"
                      className="inline-flex rounded-full border border-white/10 bg-white/[0.05] p-0.5"
                    >
                      {OS_OPTIONS.map((opt) => {
                        const activeOs = hardware.os === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={activeOs}
                            onClick={() => setHardware({ ...hardware, os: opt.id })}
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-all cursor-pointer ${
                              activeOs
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'text-slate-400 hover:text-slate-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Tab 1 — One-Command Setup */}
                  {launchTab === 'setup' ? (
                    <div className="p-3.5">
                      <div className="flex items-center justify-between gap-2 pb-2">
                        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-slate-400">
                          Models + Interface
                        </span>
                        <CopyButton
                          text={stackBundle.oneLineCommand}
                          label="Copy"
                          size="xs"
                          className="!border-white/15 !bg-white/10 !text-slate-100 hover:!border-white/30 hover:!bg-white/15"
                        />
                      </div>

                      <div className="thin-scrollbar max-h-36 overflow-auto rounded-lg border border-white/10 bg-black/55 p-3 font-mono text-[11.5px] leading-relaxed text-slate-100">
                        <code className="block break-words whitespace-pre-wrap">
                          <span className="mr-1.5 select-none font-bold text-emerald-400">$</span>
                          {renderHighlightedCommand(stackBundle.oneLineCommand)}
                        </code>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleDownloadInstaller}
                          className="ow-btn-primary inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer"
                        >
                          {downloadedKey === 'script' ? (
                            <>
                              <Check size={13} className="text-emerald-200" aria-hidden="true" />
                              <span>Downloaded {stackBundle.scriptFilename}</span>
                            </>
                          ) : (
                            <>
                              <Download size={13} aria-hidden="true" />
                              <span className="truncate">
                                Download Installer ({stackBundle.scriptFilename})
                              </span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11.5px]">
                        <span className="shrink-0 text-slate-400">Then open:</span>
                        <span className="inline-flex min-w-0 items-center gap-1.5 rounded-md border border-teal-400/25 bg-teal-500/15 px-2 py-0.5 font-mono text-[11px] font-medium text-teal-300">
                          <span className="truncate">{stackBundle.openTarget}</span>
                          <ExternalLink size={11} className="shrink-0 text-teal-300" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  ) : (
                    /* Tab 2 — Build Your Own UI */
                    <div className="p-3.5">
                      <div className="flex items-center justify-between gap-2 pb-2">
                        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-slate-400">
                          Local OpenAI-Compatible API
                        </span>
                        <CopyButton
                          text={stackBundle.apiSnippet}
                          label="Copy"
                          size="xs"
                          className="!border-white/15 !bg-white/10 !text-slate-100 hover:!border-white/30 hover:!bg-white/15"
                        />
                      </div>

                      <div className="thin-scrollbar max-h-48 overflow-auto rounded-lg border border-white/10 bg-black/55 p-3 font-mono text-[11px] leading-relaxed text-sky-200">
                        <pre className="m-0 whitespace-pre-wrap break-words">
                          <code>{stackBundle.apiSnippet}</code>
                        </pre>
                      </div>

                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={handleDownloadStarterHtml}
                          className="ow-btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer"
                        >
                          {downloadedKey === 'html' ? (
                            <>
                              <Check size={13} className="text-emerald-200" aria-hidden="true" />
                              <span>Downloaded local-ai.html</span>
                            </>
                          ) : (
                            <>
                              <Download size={13} aria-hidden="true" />
                              <span>Download Starter local-ai.html</span>
                            </>
                          )}
                        </button>
                      </div>

                      <p className="mt-2.5 mb-0 text-[11px] leading-relaxed text-slate-400">
                        Double-click or serve this single HTML file to chat with your local models
                        in a clean interface you completely own.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* =====================================================================
          BEAT 3 — Ask OpenWeights AI Guide + Instant Atlas Search
         ===================================================================== */}
      <section
        aria-label="Ask the Atlas Guide and Search all models"
        className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/35 py-12 sm:py-16"
      >
        <div className="mx-auto max-w-5xl space-y-10 px-4 sm:px-6">
          {/* Embedded Concierge Guide */}
          <div>
            <div className="mb-4">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-emerald-600 dark:text-emerald-400">
                ASK THE ATLAS GUIDE
              </p>
              <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.03em] text-[var(--text-primary)] sm:text-2xl">
                Not sure what belongs in your stack? Ask in plain English.
              </h2>
            </div>
            <ConciergeWidget variant="inline" />
          </div>

          {/* Instant Raycast-style Atlas Search */}
          <div>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-blue-600 dark:text-blue-400">
                  INSTANT ATLAS SEARCH
                </p>
                <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.03em] text-[var(--text-primary)] sm:text-2xl">
                  Search every open model in the Atlas.
                </h2>
              </div>
              {trimmedSearch ? (
                <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                  {searchResults.length} {searchResults.length === 1 ? 'match' : 'matches'}
                </span>
              ) : null}
            </div>

            <div className="relative">
              <Search
                size={16}
                className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-blue-500/80 dark:text-blue-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search all 54 models in the Atlas"
                placeholder="Search all 54 models in the Atlas (DeepSeek, Qwen, Llama, Whisper, Flux)..."
                className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-3.5 pr-10 pl-11 text-sm text-[var(--text-primary)] shadow-[var(--shadow-card)] placeholder:text-[var(--text-muted)] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
              />
              {trimmedSearch ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-3 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {/* Live Search Results with inline + Add to Stack buttons */}
            {trimmedSearch ? (
              <div className="editorial-card mt-3 overflow-hidden rounded-2xl">
                {searchResults.length === 0 ? (
                  <div className="px-5 py-8 text-center">
                    <p className="m-0 text-sm font-medium text-[var(--text-primary)]">
                      No models matched "{trimmedSearch}".
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      Try searching by family (DeepSeek, Qwen, Llama, Gemma, Whisper, Flux) or
                      explore the full library.
                    </p>
                  </div>
                ) : (
                  <ul className="m-0 divide-y divide-[var(--border-hairline)] p-0 list-none">
                    {searchResults.map((model) => {
                      const pairing = pairingMap[model.slug];
                      const fit = getFitIndicator(pairing?.bestStatus ?? 'runs-great');
                      const downloadLabel = formatDownloadShort(pairing?.bestQuant.diskGb ?? 0);
                      const inCart = cartSlugSet.has(model.slug);
                      const cartFull = !inCart && cartModelSlugs.length >= 8;

                      return (
                        <li
                          key={model.slug}
                          className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--bg-subtle)]/40 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <a
                                href={`#/model/${model.slug}`}
                                className="font-display text-sm font-bold tracking-[-0.015em] text-[var(--text-primary)] no-underline hover:text-[var(--link-wiki)] hover:underline"
                              >
                                {model.name}
                              </a>
                              <span className="text-xs text-[var(--text-muted)]">
                                {model.publisher}
                              </span>
                              <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--text-secondary)]">
                                {ROLE_LABELS[model.modality]}
                              </span>
                            </div>
                            <p className="mt-1 mb-0 truncate text-xs text-[var(--text-secondary)]">
                              {getPlainBlurb(model)}
                            </p>
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center gap-3">
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs font-medium ${fit.textClass}`}
                            >
                              <span
                                className={`h-2 w-2 rounded-full ${fit.dotClass}`}
                                aria-hidden="true"
                              />
                              <span>{fit.label}</span>
                            </span>

                            <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                              {downloadLabel}
                            </span>

                            <button
                              type="button"
                              disabled={cartFull}
                              onClick={() => toggleCart(model.slug)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                                inCart
                                  ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-500/20 dark:text-emerald-300'
                                  : 'border border-blue-500/30 bg-blue-500/[0.08] text-blue-700 hover:border-blue-600 hover:bg-blue-600 hover:text-white dark:border-blue-400/30 dark:bg-blue-500/15 dark:text-blue-300 dark:hover:border-blue-500 dark:hover:bg-blue-500 dark:hover:text-white'
                              }`}
                            >
                              {inCart ? (
                                <>
                                  <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                                  <span>In Stack</span>
                                </>
                              ) : (
                                <>
                                  <Plus size={12} strokeWidth={2.5} aria-hidden="true" />
                                  <span>Add to Stack</span>
                                </>
                              )}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ) : (
              /* Sleek compact Atlas navigation bar when search is empty */
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <a
                  href="#/library"
                  className="editorial-card editorial-card-interactive ow-card-hover group flex items-center justify-between gap-3 rounded-xl px-4 py-3.5 text-sm font-semibold text-[var(--text-primary)] no-underline hover:border-blue-500/40"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                      <Layers size={14} aria-hidden="true" />
                    </span>
                    <span className="truncate">Explore full {ALL_MODELS.length}-model Library</span>
                  </span>
                  <ArrowRight
                    size={15}
                    className="shrink-0 text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-blue-600 dark:group-hover:text-blue-400"
                    aria-hidden="true"
                  />
                </a>

                <a
                  href="#/guides"
                  className="editorial-card editorial-card-interactive ow-card-hover group flex items-center justify-between gap-3 rounded-xl px-4 py-3.5 text-sm font-semibold text-[var(--text-primary)] no-underline hover:border-emerald-500/40"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                      <BookOpen size={14} aria-hidden="true" />
                    </span>
                    <span className="truncate">Read Guides &amp; Glossary</span>
                  </span>
                  <ArrowRight
                    size={15}
                    className="shrink-0 text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-emerald-600 dark:group-hover:text-emerald-400"
                    aria-hidden="true"
                  />
                </a>

                <a
                  href="#/compare"
                  className="editorial-card editorial-card-interactive ow-card-hover group flex items-center justify-between gap-3 rounded-xl px-4 py-3.5 text-sm font-semibold text-[var(--text-primary)] no-underline hover:border-amber-500/40"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                      <SlidersHorizontal size={14} aria-hidden="true" />
                    </span>
                    <span className="truncate">Compare Models</span>
                  </span>
                  <ArrowRight
                    size={15}
                    className="shrink-0 text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-amber-600 dark:group-hover:text-amber-400"
                    aria-hidden="true"
                  />
                </a>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
