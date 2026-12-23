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
  'openweights-studio': Layers,
  'open-webui': Globe,
  'lm-studio': Monitor,
  anythingllm: FolderOpen,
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

// A fixed seed keeps each ridgeline and its tree line identical across renders.
function ridge(points: [number, number][], seed: number, trees = 0) {
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  let path = 'M' + points[0].join(' ');
  function segment(x: number, y: number, end: number, height: number) {
    const width = end - x;
    if (width > 3) {
      const mid = Math.round(x + width / 2);
      const rise = (random() - 0.5) * Math.min(20, width * 0.42);
      const peak = Math.round((y + height) / 2 + rise);
      segment(x, y, mid, peak);
      segment(mid, peak, end, height);
      return;
    }
    if (trees && random() < 0.63) {
      const h = Math.round((0.2 + random() ** 3) * trees);
      path += `l1 -${h} 1 ${h}`;
    }
    path += `L${end} ${height}`;
  }
  points.slice(1).forEach(([x, y], i) => segment(...points[i], x, y));
  return path + 'V430H0Z';
}

const horizon = ridge([[0,121],[75,166],[171,151],[245,188],[325,192],[450,226],[507,208],[713,258],[879,215],[989,225],[1100,195],[1139,193],[1230,147],[1302,174],[1440,134]], 7);
const foothills = ridge([[0,191],[104,229],[247,190],[309,217],[369,208],[498,250],[796,281],[997,240],[1120,231],[1250,188],[1370,199],[1440,176]], 867, 3);
const forest = ridge([[0,184],[42,197],[185,247],[258,226],[469,293],[912,292],[1086,247],[1180,254],[1327,204],[1440,185]], 567, 9);
const nearForest = ridge([[0,232],[60,254],[170,270],[281,308],[809,366],[1191,322],[1320,277],[1440,233]], 80, 19);

const atlasPanorama = (
  <div className="atlas-panorama" aria-hidden="true">
    <div className="atlas-disc" />
    <svg viewBox="0 0 1440 430" preserveAspectRatio="none" fill="none">
      <defs>
        <linearGradient id="distance">
          <stop stopColor="var(--ridge)" />
          <stop offset=".72" stopColor="var(--haze)" />
          <stop offset="1" stopColor="var(--sunset)" />
        </linearGradient>
        <linearGradient id="valley" x2="0" y2="1">
          <stop stopColor="var(--mtn)" />
          <stop offset=".84" stopColor="var(--haze)" />
        </linearGradient>
        <linearGradient id="pinewood">
          <stop stopColor="var(--fir)" />
          <stop offset=".48" stopColor="var(--haze)" />
          <stop offset="1" stopColor="var(--spruce)" />
        </linearGradient>
        <path id="pine" d="M0 0l-3 15 2 -1 -5 13 3 -2 -5 14 4 -2 -8 16 6 -2 -9 16 12 -3 -1 11h7l-1 -11 13 3 -10 -17 6 3 -8 -17 5 3 -6 -15 4 3 -5 -13 2 1Z" />
        <g id="waypoint">
          <circle r="13" fill="#fff" opacity=".23" />
          <circle r="8" fill="#fff" />
          <circle r="5.5" fill="#c84b28" />
        </g>
      </defs>
      <g fill="currentColor" opacity=".52">
        <path d="M0 86Q45 80 66 84L122 86ZM213 139L261 136 302 133 350 138ZM1087 158L1197 155 1225 159ZM1173 126L1275 118 1371 123ZM1335 99L1440 92V100Z" />
      </g>
      <path d={horizon} fill="url(#distance)" />
      <path fill="url(#valley)" d="M0 159L63 193 86 177 102 172 149 108 163 120 170 120 201 156 207 153 228 179 242 183 266 167 272 168 292 147 318 183 326 182 347 201 443 237 615 296H0ZM967 266L1077 221 1129 194 1146 174 1157 181 1164 179 1201 208 1253 159 1263 161 1298 132 1312 144 1318 144 1347 173 1380 141 1390 144 1440 98V312H967Z" />
      <path fill="var(--shade)" d="M0 159L63 193 86 177 102 172 149 108 133 155 142 154 92 214 0 240ZM219 203L266 167 272 168 292 147 264 206ZM1298 132L1312 144 1318 144 1347 173 1380 141 1390 144 1440 98V200L1392 183 1382 157 1337 208 1315 179Z" />
      <path fill="var(--snow)" d="M102 172L149 108 163 120 170 120 201 156 207 153 228 179 193 159 183 143 179 145 161 129 173 151 158 141 147 118 137 145 131 142 124 157 125 149ZM242 183L266 167 272 168 292 147 318 176 299 166 293 155 281 178 275 174 253 184 266 171ZM1253 159L1263 161 1298 132 1312 144 1318 144 1347 173 1313 152 1309 156 1298 138 1292 154 1288 149 1258 175 1261 165 1234 179ZM1390 144L1440 98V116L1426 122 1428 116Z" />
      <path d={foothills} fill="url(#valley)" />
      <path d={forest} fill="url(#pinewood)" />
      <path d={nearForest} fill="var(--near)" />
      <g fill="var(--near)">
        {[89,57,103,42,61,83,49,38,47,26,38,24,32].map((h,i) => (
          <g key={i}>
            <use href="#pine" transform={`translate(${i * 13} ${254 + i*4 - h}) scale(${h/70})`} />
            <use href="#pine" transform={`translate(${1436 - i*14} ${265 + i*4 - h}) scale(${h/65})`} />
          </g>
        ))}
      </g>
      <g className="atlas-birds" transform="translate(-28 -18)" stroke="var(--bird)" strokeWidth="1.6" strokeLinecap="round">
        <path d="M252 90q6 0 9 5 2-6 10-8M278 75q5 1 7 4 2-5 8-6M286 99q4 0 6 3 2-5 7-5" />
      </g>
      <g className="atlas-route">
        <path d="M-5 310C63 314 61 226 136 226S209 281 332 249 415 298 549 300M964 286C1045 282 1061 235 1164 251S1275 218 1343 210Q1413 202 1452 258" stroke="#fff" strokeWidth="1.8" strokeDasharray="4 6" strokeLinecap="round" />
        <use href="#waypoint" x="136" y="226" />
        <use href="#waypoint" x="1343" y="210" />
      </g>
    </svg>
  </div>
);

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

const PRESETS: Record<string, { title: string; caption: string; Icon: typeof MessageSquare }> = {
  'everyday-complete': { title: 'Everyday AI', caption: 'Write, talk and ask questions about your files.', Icon: MessagesSquare },
  'coding-studio': { title: 'Coding Studio', caption: 'Write code, track down bugs and search your projects.', Icon: Code2 },
  'private-research': { title: 'Private Research', caption: 'Find answers with sources in your notes and PDFs.', Icon: BookOpen },
  'creator-multimodal': { title: 'Creative Studio', caption: 'Create images, transcribe clips and narrate scripts.', Icon: ImageIcon },
  'build-your-own': { title: 'Custom Web App', caption: 'Design your own chat app with a local AI model.', Icon: PanelsTopLeft },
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
    return searchModels(ALL_MODELS, trimmedSearch);
  }, [trimmedSearch]);

  const activeCategoryMeta =
    CATALOG_CATEGORIES.find((c) => c.id === activeCategory) ?? CATALOG_CATEGORIES[0];

  const previewRef = useRef<HTMLDialogElement>(null);
  const [appName, setAppName] = useState('My Local AI');
  const [appColor, setAppColor] = useState('#1B5E4B');
  const starterHtml = useMemo(() => {
    const title = (appName.trim() || 'My Local AI')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
    return stackBundle.customUiStarterHtml
      .replaceAll('My Local AI', () => title)
      .replace('</style>', `body { background:#f5f3ee; color:#141311; overflow-wrap:anywhere; }
    h1 { font-size:1.55rem; }
    input { min-width:0; }
    button, .user { background:${appColor}; }
    </style>`);
  }, [stackBundle.customUiStarterHtml, appName, appColor]);

  const handleDownloadInstaller = () => {
    triggerTextDownload(
      stackBundle.scriptFilename,
      stackBundle.downloadScript,
      'text/plain;charset=utf-8'
    );
    if (cartInterface === 'openweights-studio') {
      navigator.clipboard?.writeText(stackBundle.oneLineCommand).catch(() => {});
    }
    setDownloadedKey('script');
    if (downloadTimerRef.current !== null) window.clearTimeout(downloadTimerRef.current);
    downloadTimerRef.current = window.setTimeout(() => setDownloadedKey(null), 2400);
  };

  const handleDownloadStarterHtml = () => {
    triggerTextDownload(
      'local-ai.html',
      starterHtml,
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
          {atlasPanorama}
          <div className="atlas-intro ow-animate-in">
            <CompassRose />
            <h1>The Open-Source <em>AI Atlas.</em></h1>
            <p>Find open models that fit your computer, build a stack and launch it with your interface in one command.</p>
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
        <div className="atlas-heading">
          <div>
            <p className="atlas-eyebrow">01 · Interactive Advisor</p>
            <h2>Mix what you want to do—get a verified setup for your machine</h2>
          </div>
          <a className="atlas-link" href="#/guides">Blueprints &amp; Glossary <ArrowRight size={15} /></a>
        </div>
        <ConciergeWidget variant="inline" />
      </section>

      <LiveHuggingFacePulse />

      <section className="atlas-wrap atlas-blueprint-cta" aria-label="Visual blueprints">
        <a href="#/guides">
          <span>
            <small>Blueprints</small>
            <strong>Explore Visual Blueprints &amp; $0 Subscription Switcher</strong>
          </span>
          <ArrowRight size={20} aria-hidden="true" />
        </a>
      </section>

      <section id="stack-builder" className="atlas-wrap" aria-label="Local stack builder">
        <div className="atlas-heading">
          <div>
            <h2>Recommended local stacks</h2>
            <p>Each stack pairs a set of models with an app. Pick one to customize it.</p>
          </div>
          <button type="button" className="atlas-link" onClick={() => document.getElementById('atlas-models')?.scrollIntoView()}>
            Build your own <ArrowDown size={16} />
          </button>
        </div>
        <div className="atlas-presets">
          {recommendedStacks.map(stack => {
            const active = isStackLoaded(stack, cartModelSlugs, cartInterface);
            const { title, caption, Icon } = PRESETS[stack.id] ?? {
              title: stack.name, caption: stack.tagline, Icon: Layers,
            };
            const total = stack.modelSlugs.reduce((sum, slug) => sum + (pairingMap[slug]?.bestQuant.diskGb ?? 0), 0);
            const iface = INTERFACE_CHOICES.find(i => i.id === stack.interfaceId);
            return (
              <article key={stack.id} className="atlas-preset" data-selected={active}>
                <Contours />
                <div className="atlas-preset-head">
                  <span><Icon size={23} strokeWidth={1.8} /></span>
                  <small><Download size={13} /> {formatDownloadShort(total)}</small>
                </div>
                <h3>{title}</h3>
                <p>{caption}</p>
                <details>
                  <summary>{stack.modelSlugs.length} models <ChevronDown size={13} /></summary>
                  {stack.modelSlugs.map(slug => (
                    <a key={slug} href={`#/model/${slug}`}>{MODEL_BY_SLUG[slug].name}</a>
                  ))}
                </details>
                <span className="atlas-app"><PanelsTopLeft size={14} /> {iface?.name}</span>
                <button
                  type="button"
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

        <div className="atlas-workbench">
          <div className="min-w-0" id="atlas-models">
            <div className="atlas-panel">
              <div className="atlas-heading">
                <h2>Choose models</h2>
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
                  placeholder={`Search ${ALL_MODELS.length} models by name or task`}
                />
              </label>
              <div role="group" aria-label="Model categories" className="atlas-categories">
                {CATALOG_CATEGORIES.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={!trimmedSearch && activeCategory === id}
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
              <div className="atlas-results" key={trimmedSearch}>
                {results.map(({ model, pairing }) => {
                  const inCart = cartSlugSet.has(model.slug);
                  const cartFull = !inCart && cartModelSlugs.length >= 8;
                  const fit = getFitIndicator(pairing.bestStatus);
                  const tps = pairing.bestQuant.estimatedTokPerSec;
                  if (pairing.bestStatus === 'runs-great') fit.label = tps >= 30 ? 'Feels instant' : tps >= 12 ? 'Smooth & fast' : 'Fits comfortably';
                  return (
                    <article key={model.slug} data-selected={inCart}>
                      <div className="atlas-meta">
                        <span>{model.publisher} · {ROLE_LABELS[model.modality]}</span>
                        <span>{formatDownloadShort(pairing.bestQuant.diskGb)}</span>
                      </div>
                      <h3><a href={`#/model/${model.slug}`}>{model.name}</a></h3>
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
                                <span>{label} {value}</span>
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
          <aside id="atlas-cart" aria-label="Your local AI stack cart" className="atlas-panel">
            <div className="atlas-heading">
              <h2><Layers size={22} /> Stack cart <small>{cartModels.length} / 8</small></h2>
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
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <a href={`#/model/${model.slug}`}>{model.name}</a>
                        <div style={{ fontSize: '0.72rem', color: role.wiredInUi ? 'var(--forest)' : 'var(--text-muted)' }}>
                          {role.label}
                        </div>
                      </div>
                      <small>{formatDownloadShort(pairing.bestQuant.diskGb)}</small>
                      <button type="button" onClick={() => removeFromCart(model.slug)} aria-label={`Remove ${model.name} from stack`}>
                        <X size={15} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="atlas-readiness" role="status" data-tone={cartModels.length ? stackBundle.verdictTone : 'empty'}>
              <strong>Total download <span>{cartModels.length ? formatDownloadShort(stackBundle.totalDownloadGb) : '0 GB'}</span></strong>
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
            <a href="#/interface" className="atlas-builder" onClick={event => {
              // This worktree doesn't register the standalone builder route yet.
              event.preventDefault();
              previewRef.current?.showModal();
            }}>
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
                    aria-pressed={hardware.os === opt.id}
                    onClick={() => setHardware({ ...hardware, os: opt.id })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {launchTab === 'setup' ? (
                <>
                  <div className="atlas-copy">
                    {hardware.os === 'windows' ? 'PowerShell' : 'Shell'}
                    <CopyButton text={stackBundle.oneLineCommand} label="Copy" size="xs" />
                  </div>
                  <code><span aria-hidden="true">{hardware.os === 'windows' ? 'PS> ' : '$ '}</span>{renderHighlightedCommand(stackBundle.oneLineCommand)}</code>
                  <button type="button" onClick={handleDownloadInstaller}>
                    {downloadedKey === 'script' ? <Check size={16} /> : <Download size={16} />}
                    {downloadedKey === 'script'
                      ? cartInterface === 'openweights-studio'
                        ? 'Downloaded + Copied! Paste in terminal'
                        : 'Downloaded'
                      : cartInterface === 'openweights-studio'
                      ? `Download ${stackBundle.scriptFilename} + Copy Run Command`
                      : 'Download Installer'}
                  </button>
                  <p>Then open <strong>{stackBundle.openTarget}{cartInterface === 'custom-web-ui' && '/local-ai.html'}</strong></p>
                </>
              ) : (
                <>
                  <div className="atlas-copy">
                    Local API
                    <CopyButton text={stackBundle.apiSnippet} label="Copy" size="xs" />
                  </div>
                  <code>{renderHighlightedCommand(stackBundle.apiSnippet)}</code>
                  <button type="button" onClick={handleDownloadStarterHtml}>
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
      <dialog ref={previewRef} className="atlas-preview" aria-labelledby="preview-title">
        <div className="atlas-heading">
          <h2 id="preview-title">Build your interface</h2>
          <button type="button" aria-label="Close preview" onClick={() => previewRef.current?.close()}><X size={20} /></button>
        </div>
        <label>App name <input maxLength={54} value={appName} onChange={event => setAppName(event.target.value)} /></label>
        <label>Button color <input type="color" value={appColor} onChange={event => setAppColor(event.target.value)} /></label>
        <iframe title="Local chat design preview" sandbox="" srcDoc={starterHtml.split('<script>')[0]} inert />
        <p>Design preview only. To chat, open the downloaded file with Ollama running locally.</p>
        <button type="button" onClick={handleDownloadStarterHtml}>
          <Download size={15} /> {downloadedKey === 'html' ? 'Downloaded' : 'Download'} local-ai.html
        </button>
      </dialog>
    </div>
  );
}
