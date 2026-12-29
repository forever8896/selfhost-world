import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  MessagesSquare,
  PanelsTopLeft,
  BookOpen,
  Brain,
  Check,
  Code2,
  Download,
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
  Terminal,
  Trash2,
  Lock,
  Palette,
  X,
} from 'lucide-react';
import type { Modality, ModelEntry } from '../types/model';
import type { FitStatus, HostOS } from '../types/hardware';
import { INTERFACE_CHOICES, type InterfaceChoiceId } from '../types/cart';
import { getModelBenchmarks } from '../data/modelBenchmarks';
import { LiveWorkspacePreview } from '../components/LiveWorkspacePreview';
import { ALL_MODELS, MODEL_BY_SLUG, getModelsByModality } from '../data/models';
import { useWiki } from '../context/WikiContext';
import {
  generateStackBundle,
  getModelWorkspaceRole,
  getRecommendedStacksForHardware,
  type StackPresetRecommendation,
} from '../lib/stackScript';
import { searchModels } from '../lib/search';
import { CopyButton } from '../components/CopyButton';
import { ConciergeWidget } from '../components/ConciergeWidget';
import { DeviceWizard } from '../components/DeviceWizard';
import { LiveHuggingFacePulse } from '../components/LiveHuggingFacePulse';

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
  description: string;
  Icon: typeof MessageSquare;
}

const CATALOG_CATEGORIES: CatalogCategory[] = [
  {
    id: 'llm',
    label: 'Chat',
      description: 'Everyday writing, answers, summaries, and personal assistants.',
    Icon: MessageSquare,
  },
  {
    id: 'coding',
    label: 'Code',
      description: 'Write, debug, and refactor code across your own repositories.',
    Icon: Code2,
  },
  {
    id: 'reasoning',
    label: 'Reasoning',
      description: 'Step-by-step thinkers for math, logic, science, and complex plans.',
    Icon: Brain,
  },
  {
    id: 'vision',
    label: 'Vision',
      description: 'Read screenshots, photos, charts, receipts, and scanned pages.',
    Icon: Eye,
  },
  {
    id: 'audio',
    label: 'Audio & Voice',
      description: 'Offline transcription, natural speech synthesis, and local music.',
    Icon: Mic,
  },
  {
    id: 'image',
    label: 'Images',
      description: 'Generate artwork, photography, posters, and image edits offline.',
    Icon: ImageIcon,
  },
  {
    id: 'embedding',
    label: 'Search / RAG',
      description: 'Index PDFs, notes, and folders so your local assistant cites facts.',
    Icon: Search,
  },
  {
    id: 'video',
    label: 'Video',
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

const TERMINAL_CMD_TOKENS = new Set([
  'const',
  'await',
  'ollama',
  'brew',
  'winget',
  'curl',
  'uv',
  'uvx',
  'venv',
  'pip',
  'npm',
  'python3',
  'python',
  'open',
  'echo',
  'command',
  'export',
  'sleep',
  'sh',
  'bash',
  'pull',
  'list',
  'install',
  'serve',
  'run',
  'i',
  'irm',
  'iex',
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
        <span key={idx} className="text-stone-400">
          {part}
        </span>
      );
    }
    if (part.includes('http://') || part.includes('https://') || part.startsWith('OLLAMA_')) {
      return (
        <span key={idx} className="text-[#76cfad]">
          {part}
        </span>
      );
    }
    if (TERMINAL_CMD_TOKENS.has(part)) {
      return (
        <span key={idx} className="font-medium text-[#ff9879]">
          {part}
        </span>
      );
    }
    if (
      TERMINAL_MODEL_TOKENS.has(part) ||
      (part.includes(':') && !part.startsWith('-'))
    ) {
      return (
        <span key={idx} className="text-[#efc07a]">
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

const INTERFACE_ICON_MAP: Record<InterfaceChoiceId, typeof Globe> = {
  'lm-studio': Monitor,
  anythingllm: FolderOpen,
  'open-webui': Globe,
  opencode: Terminal,
  'custom-web-ui': Code2,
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
  'qwen3-4b': 'Compact thinking assistant—strong at step-by-step logic on a GPU or Mac; use /no_think for fast replies.',
  'qwen3-1-7b': 'Ultra-light instant assistant built for thin laptops and compact devices.',
  'llama-3-3-70b': 'Meta heavyweight generalist for nuanced writing, summaries, and chat.',
  'llama-4-scout': 'Versatile next-gen assistant that reads long documents and images.',
  'llama-3-2-3b': 'Fast, lightweight everyday chat that starts replying in seconds—even without a GPU.',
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
        dotClass: 'bg-[var(--forest)]',
        textClass: 'text-[var(--forest)]',
      };
    case 'tight-fit':
    case 'partial-offload':
      return {
        label: 'Tight fit',
        dotClass: 'bg-[var(--ochre)]',
        textClass: 'text-[var(--text-secondary)]',
      };
    case 'wont-fit':
      return {
        label: 'Too large for this computer',
        dotClass: 'bg-[var(--signal)]',
        textClass: 'text-[var(--signal)]',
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

function AtlasHeroPanorama() {
  const panoramaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = panoramaRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let frame: number | null = null;
    const updateScroll = () => {
      frame = null;
      const y = Math.min(window.scrollY, 420);
      el.style.setProperty('--hero-scroll', `${y}px`);
    };
    const handleScroll = () => {
      if (frame === null) frame = window.requestAnimationFrame(updateScroll);
    };

    updateScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={panoramaRef} className="atlas-panorama" aria-hidden="true">
      <img src="/art/hero/hero-far-light.webp" alt="" width={2880} height={1234} decoding="async" fetchPriority="high" className="atlas-hero-img atlas-hero-img-light atlas-parallax-far" />
      <img src="/art/hero/hero-far-dark.webp" alt="" width={2880} height={1234} decoding="async" fetchPriority="high" className="atlas-hero-img atlas-hero-img-dark atlas-parallax-far" />
      <img src="/art/hero/hero-mid-light.webp" alt="" width={2880} height={1234} decoding="async" className="atlas-hero-img atlas-hero-img-light atlas-hero-layer-mid atlas-parallax-mid" />
      <img src="/art/hero/hero-mid-dark.webp" alt="" width={2880} height={1234} decoding="async" className="atlas-hero-img atlas-hero-img-dark atlas-hero-layer-mid atlas-parallax-mid" />
      <img src="/art/hero/hero-near-light.webp" alt="" width={2880} height={1234} decoding="async" className="atlas-hero-img atlas-hero-img-light atlas-hero-layer-near atlas-parallax-near" />
      <img src="/art/hero/hero-near-dark.webp" alt="" width={2880} height={1234} decoding="async" className="atlas-hero-img atlas-hero-img-dark atlas-hero-layer-near atlas-parallax-near" />
      <svg className="atlas-route-overlay" viewBox="0 0 1440 430" preserveAspectRatio="none" fill="none">
        <g className="atlas-route">
          <path d="M-5 310C63 314 61 226 136 226S209 281 332 249 415 298 549 300M964 286C1045 282 1061 235 1164 251S1275 218 1343 210Q1413 202 1452 258" stroke="#fff" strokeWidth="1.8" strokeDasharray="4 6" strokeLinecap="round" />
          <g transform="translate(136 226)">
            <circle r="13" fill="#fff" opacity=".23" />
            <circle r="8" fill="#fff" />
            <circle r="5.5" fill="var(--signal)" />
          </g>
          <g transform="translate(1343 210)">
            <circle r="13" fill="#fff" opacity=".23" />
            <circle r="8" fill="#fff" />
            <circle r="5.5" fill="var(--signal)" />
          </g>
        </g>
      </svg>
    </div>
  );
}

function CompassRose() {
  return (
    <div className="atlas-compass" aria-hidden="true">
      <svg viewBox="-25 -25 50 50" fill="none" stroke="currentColor">
        <circle r="17" opacity=".55" />
        <circle r="20" strokeDasharray="1 3" opacity=".55" />
        <path d="M-12 -12L12 12M-12 12L12 -12" />
        {[0, 90, 180, 270].map(angle => (
          <g key={angle} transform={`rotate(${angle})`} stroke="none">
            <path d="M0 0L-4 -4 0 -25 4 -4Z" fill={angle === 0 ? '#c84b28' : 'currentColor'} />
            <path d="M0 0V-25L4 -4Z" fill="#fff" opacity=".6" />
          </g>
        ))}
        <circle r="3" fill="var(--bg-surface)" />
      </svg>
    </div>
  );
}

const PRESETS: Record<string, { title: string; caption: string; Icon: typeof MessageSquare; artSrc: string }> = {
  'everyday-complete': { title: 'Everyday AI', caption: 'Chat · Vision', Icon: MessagesSquare, artSrc: '/art/stacks/everyday-complete.webp' },
  'coding-studio': { title: 'Coding Studio', caption: 'Code · Debug · Repo', Icon: Code2, artSrc: '/art/stacks/coding-studio.webp' },
  'private-research': { title: 'Private Research', caption: 'PDFs · Notes · Citations', Icon: BookOpen, artSrc: '/art/stacks/private-research.webp' },
  'creator-multimodal': { title: 'Creative Studio', caption: 'Images · Audio · Voice', Icon: ImageIcon, artSrc: '/art/stacks/creator-multimodal.webp' },
  'build-your-own': { title: 'Custom Web App', caption: 'Local API · Custom UI', Icon: PanelsTopLeft, artSrc: '/art/stacks/build-your-own.webp' },
};

function Contours() {
  return (
    <svg aria-hidden="true" className="atlas-contours" viewBox="0 0 220 88" preserveAspectRatio="none">
      {Array.from({ length: 18 }, (_, i) => (
        <path key={i} transform={`translate(${i*5} ${i*4})`} d="M-40 28C12 28 20 -13 65 -9S97 20 133 11 158 -40 189 -38 212 -14 270 -25" />
      ))}
    </svg>
  );
}

export function HomePage({ initialTag = '', initialModality = 'all' }: HomePageProps) {
  const {
    hardware,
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
  const [previewOs, setPreviewOs] = useState<HostOS>(hardware.os);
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

  useEffect(() => setPreviewOs(hardware.os), [hardware.os]);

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

  // OS tabs only preview commands; they never mutate the saved hardware profile.
  const stackBundle = useMemo(
    () => generateStackBundle(cartModels, cartInterface, { ...hardware, os: previewOs }, prefs),
    [cartModels, cartInterface, hardware, previewOs, prefs]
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

  // Live instant Atlas search across all models
  const trimmedSearch = searchQuery.trim();
  const searchResults = useMemo(() => {
    if (!trimmedSearch) return [];
    return searchModels(ALL_MODELS, trimmedSearch);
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
    downloadTimerRef.current = window.setTimeout(() => setDownloadedKey(null), 2400);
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

  const openCart = () => {
    requestAnimationFrame(() => document.getElementById('atlas-cart')?.scrollIntoView());
  };
  const results = trimmedSearch
    ? searchResults.map(model => ({ model, pairing: pairingMap[model.slug] }))
    : categoryModels;

  return (
    <div className="atlas">
      <section className="atlas-hero">
        <div className="atlas-cover">
          <AtlasHeroPanorama />
          <div className="atlas-intro ow-animate-in">
            <CompassRose />
            <h1 className="font-display">The Open-Source <em>AI Atlas.</em></h1>
            <p>Local AI matched to your machine.</p>
            <ul className="atlas-preview-promise" aria-label="What you can do locally">
              <li style={{ ['--tone' as string]: 'var(--signal)' }}><Lock size={15} aria-hidden="true" />Private Chat &amp; Docs</li>
              <li style={{ ['--tone' as string]: 'var(--forest)' }}><Code2 size={15} aria-hidden="true" />Autonomous Coding</li>
              <li style={{ ['--tone' as string]: 'var(--ochre)' }}><Palette size={15} aria-hidden="true" />Offline Voice, Vision &amp; Art</li>
            </ul>
          </div>
        </div>
        <div className="atlas-device">
          <DeviceWizard />
        </div>
      </section>

      <section id="advisor" className="atlas-wrap atlas-advisor" aria-label="Interactive advisor">
        <ConciergeWidget variant="inline" />
      </section>

      <section id="stack-builder" className="atlas-wrap" aria-label="Local stack builder">
        <div className="atlas-heading">
          <h2 className="font-display">Starter stacks</h2>
          <button type="button" className="atlas-link" onClick={() => document.getElementById('atlas-models')?.scrollIntoView()}>
            Pick models yourself <ArrowDown size={16} />
          </button>
        </div>
        <div className="atlas-presets !gap-4 lg:!gap-6">
          {recommendedStacks.map(stack => {
            const active = isStackLoaded(stack, cartModelSlugs, cartInterface);
            const preset = PRESETS[stack.id];
            const title = preset?.title ?? stack.name;
            const caption = preset?.caption ?? stack.tagline;
            const Icon = preset?.Icon ?? Layers;
            const artSrc = preset?.artSrc;
            const total = stack.modelSlugs.reduce((sum, slug) => sum + (pairingMap[slug]?.bestQuant.diskGb ?? 0), 0);
            const iface = INTERFACE_CHOICES.find(i => i.id === stack.interfaceId);
            return (
              <article key={stack.id} className="atlas-preset !rounded-2xl !p-4 sm:!p-6" data-selected={active}>
                <Contours />
                <div className="atlas-preset-head">
                  {artSrc ? (
                    <img
                      src={artSrc}
                      alt=""
                      aria-hidden="true"
                      width={512}
                      height={384}
                      loading="lazy"
                      decoding="async"
                      className="atlas-stack-art"
                    />
                  ) : (
                    <span><Icon size={23} strokeWidth={1.8} /></span>
                  )}
                  <small className="!text-xs font-mono tabular-nums"><Download size={13} /> {formatDownloadShort(total)}</small>
                </div>
                <h3 className="font-display">{title}</h3>
                <p>{caption}</p>
                <details>
                  <summary className="tabular-nums">{stack.modelSlugs.length} models <ChevronDown size={13} /></summary>
                  {stack.modelSlugs.map(slug => (
                    <a key={slug} href={`#/model/${slug}`}>{MODEL_BY_SLUG[slug].name}</a>
                  ))}
                </details>
                <span className="atlas-app"><PanelsTopLeft size={14} /> {iface?.name}</span>
                <button
                  type="button"
                  className="!min-h-[44px] sm:!min-h-10"
                  aria-pressed={active}
                  title={cartModels.length && !active ? 'Replace the current stack' : undefined}
                  onClick={() => {
                    loadStackIntoCart(stack.modelSlugs, stack.interfaceId);
                    openCart();
                  }}
                >
                  {active ? <Check size={15} /> : <Plus size={15} />}
                  {active ? 'In Stack' : cartModels.length ? 'Switch stack' : 'Load stack'}
                </button>
              </article>
            );
          })}
        </div>

        <div className="atlas-workbench !mt-6 !gap-4 !pt-6 lg:!gap-6">
          <div className="min-w-0" id="atlas-models">
            <div className="atlas-panel !rounded-2xl !p-4 sm:!p-6">
              <div className="atlas-heading">
                <h2 className="font-display">Choose models</h2>
                <a href="#/library" className="atlas-link">
                  Explore All {ALL_MODELS.length} Models <ArrowRight size={15} />
                </a>
              </div>
              <label className="atlas-search">
                <Search size={18} />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={event => setSearchQuery(event.target.value)}
                  aria-label="Search all models in the Atlas"
                  className="!min-h-[44px] sm:!min-h-10"
                  placeholder={`Search ${ALL_MODELS.length} models by name or task`}
                />
              </label>
              <div role="group" aria-label="Model categories" className="atlas-categories">
                {CATALOG_CATEGORIES.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={!trimmedSearch && activeCategory === id}
                    className="!min-h-[36px] !text-xs"
                    onClick={() => { setActiveCategory(id); setSearchQuery(''); }}
                  >
                    <Icon size={16} />
                    {label}
                    {cartCountByCategory[id] > 0 && <sup>{cartCountByCategory[id]}</sup>}
                  </button>
                ))}
              </div>
              <p className="atlas-caption" role="status">
                {trimmedSearch
                  ? results.length
                    ? `${results.length} ${results.length === 1 ? 'match' : 'matches'} across all categories`
                    : 'No matches. Try a model family like DeepSeek or Qwen.'
                  : activeCategoryMeta.description}
              </p>
              <div className="atlas-results !gap-4 lg:!gap-6" key={trimmedSearch}>
                {results.map(({ model, pairing }) => {
                  const inCart = cartSlugSet.has(model.slug);
                  const cartFull = !inCart && cartModelSlugs.length >= 8;
                  const fit = getFitIndicator(pairing.bestStatus);
                  const tps = pairing.bestQuant.estimatedTokPerSec;
                  if (pairing.bestStatus === 'runs-great') fit.label = tps >= 30 ? 'Feels instant' : tps >= 12 ? 'Smooth & fast' : 'Fits comfortably';
                  return (
                    <article key={model.slug} className="!rounded-xl" data-selected={inCart}>
                      <div className="atlas-meta">
                        <span>{model.publisher} · {ROLE_LABELS[model.modality]}</span>
                        <span className="font-mono tabular-nums">{formatDownloadShort(pairing.bestQuant.diskGb)}</span>
                      </div>
                      <h3 className="font-display"><a href={`#/model/${model.slug}`}>{model.name}</a></h3>
                      <p>{getPlainBlurb(model)}</p>
                      {(() => {
                        const sc = getModelBenchmarks(model.slug)?.scores;
                        if (!sc) return null;
                        const rows = ([
                          ['Coding Help', sc.coding, 'var(--forest)'],
                          ['Reasoning', sc.reasoning, 'var(--ochre)'],
                          ['Voice, Vision & Art', sc.multimodalOrCreative, 'var(--plum)'],
                          ['Writing & Clarity', sc.generalQuality, 'var(--signal)'],
                          ['Everyday Speed', sc.efficiency, 'var(--signal)'],
                        ] as Array<[string, number | null, string]>)
                          .filter((r): r is [string, number, string] => r[1] !== null)
                          .sort((a, b) => b[1] - a[1])
                          .slice(0, 2);
                        return (
                          <div className="atlas-preview-bars" aria-label="Top capabilities">
                            {rows.map(([label, value, color]) => (
                              <div key={label} className="atlas-preview-bar" style={{ ['--tone' as string]: color }}>
                                <span className="tabular-nums">{label} {value}</span>
                                <i role="img" aria-label={`${label} ${value} out of 100`}><b style={{ width: `${value}%` }} /></i>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                      <div className="atlas-fit">
                        <span className={fit.textClass}>
                          <span className={fit.dotClass} />{fit.label}
                        </span>
                        <button
                          type="button"
                          className="!min-h-[44px] sm:!min-h-10"
                          disabled={cartFull}
                          onClick={() => toggleCart(model.slug)}
                          aria-pressed={inCart}
                        >
                          {inCart ? <Check size={14} /> : !cartFull && <Plus size={14} />}
                          {inCart ? 'In Stack' : cartFull ? 'Stack full' : 'Add to Stack'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
              <div className="atlas-more">
                <a href="#/compare" className="atlas-link">Compare models <ArrowRight size={14} /></a>
                <button type="button" className="atlas-link" onClick={openCart}>Stack cart ({cartModels.length}) <ArrowDown size={14} /></button>
              </div>
            </div>
          </div>
          <aside id="atlas-cart" aria-label="Your local AI stack cart" className="atlas-panel !rounded-2xl !p-4 sm:!p-6">
            <div className="atlas-heading">
              <h2 className="font-display"><Layers size={22} /> Stack cart <small className="font-mono tabular-nums">{cartModels.length} / 8</small></h2>
              {cartModels.length > 0 && (
                <button type="button" className="atlas-link" onClick={clearCart}>
                  <Trash2 size={14} /> Clear
                </button>
              )}
            </div>
            {cartModels.length === 0 ? (
              <div className="atlas-empty">
                <p>Add a model or start with a recommended stack.</p>
                <button type="button" className="atlas-link" onClick={() => {
                  const first = recommendedStacks[0];
                  loadStackIntoCart(first.modelSlugs, first.interfaceId);
                }}>
                  <Plus size={15} /> Load Everyday AI
                </button>
              </div>
            ) : (
              <ul>
                {cartModels.map(model => {
                  const pairing = pairingMap[model.slug];
                  const fit = getFitIndicator(pairing.bestStatus);
                  const role = getModelWorkspaceRole(model, cartInterface);
                  return (
                    <li key={model.slug}>
                      <span className={fit.dotClass} title={fit.label} />
                      <div className="min-w-0 flex-1">
                        <a className="font-display" href={`#/model/${model.slug}`}>{model.name}</a>
                        <div className="text-xs" style={{ color: role.wiredInUi ? 'var(--forest)' : 'var(--text-muted)' }}>
                          {role.label}
                        </div>
                      </div>
                      <small className="font-mono text-xs tabular-nums">{formatDownloadShort(pairing.bestQuant.diskGb)}</small>
                      <button type="button" onClick={() => removeFromCart(model.slug)} aria-label={`Remove ${model.name} from stack`}
                        className="!h-9 !w-9">
                        <X size={15} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="atlas-readiness" role="status" data-tone={cartModels.length ? stackBundle.verdictTone : 'empty'}>
              <strong>Total download <span className="font-mono tabular-nums">{cartModels.length ? formatDownloadShort(stackBundle.totalDownloadGb) : '0 GB'}</span></strong>
              <p>{stackBundle.verdictLabel}</p>
            </div>
            <fieldset className="atlas-interfaces">
              <legend>Choose your interface</legend>
              {INTERFACE_CHOICES.map(choice => {
                const Icon = INTERFACE_ICON_MAP[choice.id];
                return (
                  <label key={choice.id}>
                    <Icon size={18} />
                    <span><strong>{choice.name}</strong>{choice.tagline}</span>
                    <input
                      type="radio"
                      name="atlas-interface"
                      value={choice.id}
                      checked={cartInterface === choice.id}
                      onChange={() => setCartInterface(choice.id)}
                    />
                  </label>
                );
              })}
            </fieldset>
            <a href="#/interface" className="atlas-builder !min-h-[44px] sm:!min-h-10">
              Build &amp; Preview Your Interface <ArrowRight size={16} />
            </a>
            <LiveWorkspacePreview models={cartModels} interfaceId={cartInterface} hardware={hardware} pairingMap={pairingMap} />
            <div className="atlas-terminal">
              <div role="group" aria-label="Launch output">
                <button type="button" aria-pressed={launchTab === 'setup'} onClick={() => setLaunchTab('setup')}>
                  One-Command Setup
                </button>
                <button type="button" aria-pressed={launchTab === 'custom-ui'} onClick={() => setLaunchTab('custom-ui')}>
                  Build Your Own UI
                </button>
              </div>
              <div role="group" aria-label="Target operating system">
                <Terminal size={16} />
                {OS_OPTIONS.map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={previewOs === opt.id}
                    onClick={() => setPreviewOs(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {launchTab === 'setup' ? (
                <>
                  <div className="atlas-copy">
                    {previewOs === 'windows' ? 'PowerShell' : 'Shell'}
                    <CopyButton text={stackBundle.oneLineCommand} label="Copy" size="xs" />
                  </div>
                  <code tabIndex={0} aria-label="Setup command"><span aria-hidden="true">{previewOs === 'windows' ? 'PS> ' : '$ '}</span>{renderHighlightedCommand(stackBundle.oneLineCommand)}</code>
                  <button type="button" className="!min-h-[44px] sm:!min-h-10" onClick={handleDownloadInstaller}>
                    {downloadedKey === 'script' ? <Check size={16} /> : <Download size={16} />}
                    {downloadedKey === 'script' ? 'Downloaded' : 'Download Installer'}
                  </button>
                  <p>Next: <strong>{stackBundle.openTarget}{cartInterface === 'custom-web-ui' && '/local-ai.html'}</strong></p>
                </>
              ) : (
                <>
                  <div className="atlas-copy">
                    Local API
                    <CopyButton text={stackBundle.apiSnippet} label="Copy" size="xs" />
                  </div>
                  <code tabIndex={0} aria-label="Local API command">{renderHighlightedCommand(stackBundle.apiSnippet)}</code>
                  <button type="button" className="!min-h-[44px] sm:!min-h-10" onClick={handleDownloadStarterHtml}>
                    {downloadedKey === 'html' ? <Check size={16} /> : <Download size={16} />}
                    {downloadedKey === 'html' ? 'Downloaded' : 'Download'} local-ai.html
                  </button>
                  <p>Run Ollama locally before opening your chat page.</p>
                </>
              )}
            </div>
          </aside>
        </div>
      </section>

      <LiveHuggingFacePulse />
    </div>
  );
}
