import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Brain,
  Check,
  ChevronDown,
  ClipboardPaste,
  Code2,
  Copy,
  Download,
  Eye,
  Film,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  MessagesSquare,
  Mic,
  Monitor,
  PanelsTopLeft,
  Plus,
  Search,
  Share2,
  SlidersHorizontal,
  Terminal,
  X,
} from 'lucide-react';
import type { Modality, ModelEntry } from '../types/model';
import type { FitStatus, HostOS } from '../types/hardware';
import { INTERFACE_CHOICES, type InterfaceChoiceId } from '../types/cart';
import { ALL_MODELS, MODEL_BY_SLUG, getModelsByModality } from '../data/models';
import { useWiki } from '../context/WikiContext';
import { getPresetById } from '../lib/hardwarePresets';
import {
  getExactProbeCommand,
  parseExactHardwareReceipt,
  type ExactProbeReceipt,
} from '../lib/detectHardware';
import {
  generateStackBundle,
  getRecommendedStacksForHardware,
  type StackPresetRecommendation,
} from '../lib/stackScript';
import { buildStackShareUrl } from '../lib/shareUrl';
import { getPlainModelPitch } from '../lib/plainEnglish';
import { searchModels } from '../lib/search';
import { HardwareIllustration, type HardwareIllustrationFamily } from '../components/VisualGraphics';
import { FitBadge } from '../components/FitBadge';
import { OS_LABELS } from '../components/formatters';

type CatalogCategoryId =
  | 'llm'
  | 'coding'
  | 'reasoning'
  | 'vision'
  | 'audio'
  | 'image'
  | 'embedding'
  | 'video';

type RitualStage = 1 | 2 | 3 | 4;

interface HomePageProps {
  initialTag?: string;
  initialModality?: Modality | 'all';
}

interface CatalogCategory {
  id: CatalogCategoryId;
  label: string;
  Icon: typeof MessageSquare;
}

const CATALOG_CATEGORIES: CatalogCategory[] = [
  { id: 'llm', label: 'Chat', Icon: MessageSquare },
  { id: 'coding', label: 'Code', Icon: Code2 },
  { id: 'reasoning', label: 'Reasoning', Icon: Brain },
  { id: 'vision', label: 'Vision', Icon: Eye },
  { id: 'audio', label: 'Audio', Icon: Mic },
  { id: 'image', label: 'Images', Icon: ImageIcon },
  { id: 'embedding', label: 'PDFs / RAG', Icon: Search },
  { id: 'video', label: 'Video', Icon: Film },
];

const VALID_CATALOG_CATEGORIES = new Set<string>(CATALOG_CATEGORIES.map((c) => c.id));

const OS_OPTIONS: { id: HostOS; label: string }[] = [
  { id: 'macos', label: 'macOS' },
  { id: 'linux', label: 'Linux' },
  { id: 'windows', label: 'Windows' },
];

const MANUAL_FAMILY_CARDS: {
  id: HardwareIllustrationFamily;
  title: string;
  subtitle: string;
  presetId?: string;
  subOptions?: { label: string; presetId: string }[];
}[] = [
  {
    id: 'cpu',
    title: 'Basic Laptop',
    subtitle: 'Everyday laptop (CPU)',
    presetId: 'cpu-laptop-16gb',
  },
  {
    id: 'apple',
    title: 'Modern Mac',
    subtitle: 'Apple Silicon M1–M4',
    subOptions: [
      { label: '8–16 GB (Air / Pro)', presetId: 'apple-m2-16gb' },
      { label: '24–36 GB (Pro)', presetId: 'apple-m4-pro-24gb' },
      { label: '64–128 GB (Max / Studio)', presetId: 'apple-m3-max-64gb' },
    ],
  },
  {
    id: 'nvidia',
    title: 'Gaming PC',
    subtitle: 'NVIDIA / AMD GPU',
    subOptions: [
      { label: '12 GB (RTX 3060 / 4060)', presetId: 'nvidia-rtx-3060-12gb' },
      { label: '16 GB (RTX 4060 Ti / 4080)', presetId: 'nvidia-rtx-4060ti-16gb' },
      { label: '24 GB+ (RTX 3090 / 4090 / 5090)', presetId: 'nvidia-rtx-4090-24gb' },
    ],
  },
  {
    id: 'amd',
    title: 'Workstation',
    subtitle: 'Multi-GPU or 64–512 GB',
    subOptions: [
      { label: 'Dual RTX 3090 (48 GB)', presetId: 'nvidia-2x-3090-48gb' },
      { label: 'Strix Halo (128 GB)', presetId: 'amd-strix-halo-128gb' },
      { label: 'Mac Studio Ultra (192 GB)', presetId: 'apple-m2-ultra-192gb' },
    ],
  },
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
  'mkdir',
  'chmod',
  'nohup',
  'lms',
  'get',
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
    if (!part || /^\s+$/.test(part)) return <span key={idx}>{part}</span>;
    if (part === '&&' || part === '||' || part === '|' || part === '&' || part === '>/dev/null') {
      return <span key={idx} className="text-stone-400">{part}</span>;
    }
    if (part.includes('http://') || part.includes('https://') || part.startsWith('OLLAMA_')) {
      return <span key={idx} className="text-[#76cfad]">{part}</span>;
    }
    if (TERMINAL_CMD_TOKENS.has(part)) {
      return <span key={idx} className="font-medium text-[#ff9879]">{part}</span>;
    }
    if (TERMINAL_MODEL_TOKENS.has(part) || (part.includes(':') && !part.startsWith('-'))) {
      return <span key={idx} className="text-[#efc07a]">{part}</span>;
    }
    if (part.startsWith('-')) {
      return <span key={idx} className="text-slate-400">{part}</span>;
    }
    return <span key={idx} className="text-slate-200">{part}</span>;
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
  audio: 'Audio',
  video: 'Video',
  embedding: 'PDFs / RAG',
  edge: 'Compact',
};

const RUNNER_PLAIN_DESC: Record<InterfaceChoiceId, string> = {
  'lm-studio': 'Clean native desktop chat app (uses fast Apple MLX builds on Mac) with zero 10K-token agent prompt overhead.',
  opencode: 'Terminal coding agent wired to Ollama (best on fast GPUs / Pro-Max Macs for repo edits; use LM Studio for casual chat).',
  anythingllm: 'Private desktop workspace built for dropping in PDFs, folders, and notes with citations.',
  'open-webui': 'Browser-based ChatGPT-style interface running locally on 127.0.0.1:8080.',
  'custom-web-ui': 'Zero-dependency single local-ai.html chat page talking directly to your local Ollama API.',
};

const PRESETS: Record<string, { title: string; caption: string; runnerNote: string; Icon: typeof MessageSquare; artSrc: string }> = {
  'everyday-complete': {
    title: 'Everyday AI',
    caption: 'Chat & read images',
    runnerNote: 'LM Studio',
    Icon: MessagesSquare,
    artSrc: '/art/stacks/everyday-complete.webp',
  },
  'coding-studio': {
    title: 'Coding Studio',
    caption: 'Code & refactor repos',
    runnerNote: 'OpenCode',
    Icon: Code2,
    artSrc: '/art/stacks/coding-studio.webp',
  },
  'private-research': {
    title: 'Private Research',
    caption: 'Chat with your PDFs',
    runnerNote: 'AnythingLLM',
    Icon: BookOpen,
    artSrc: '/art/stacks/private-research.webp',
  },
  'creator-multimodal': {
    title: 'Creative Studio',
    caption: 'Images, audio & voice',
    runnerNote: 'Open WebUI',
    Icon: ImageIcon,
    artSrc: '/art/stacks/creator-multimodal.webp',
  },
  'build-your-own': {
    title: 'Custom Web App',
    caption: 'Single-file HTML + API',
    runnerNote: 'Standalone HTML',
    Icon: PanelsTopLeft,
    artSrc: '/art/stacks/build-your-own.webp',
  },
};

function formatDownloadShort(gb: number): string {
  if (gb <= 0) return '0 GB';
  if (gb < 1) return `~${Math.round(gb * 1000)} MB`;
  if (gb < 10) return `~${gb.toFixed(1).replace(/\.0$/, '')} GB`;
  return `~${Math.round(gb)} GB`;
}

function fitRank(status: FitStatus): number {
  switch (status) {
    case 'runs-great': return 4;
    case 'tight-fit': return 3;
    case 'partial-offload': return 2;
    default: return 1;
  }
}

function isStackLoaded(
  stack: StackPresetRecommendation,
  cartSlugs: string[],
  cartInterface: InterfaceChoiceId
): boolean {
  if (stack.interfaceId !== cartInterface) return false;
  if (stack.modelSlugs.length !== cartSlugs.length) return false;
  const cartSet = new Set(cartSlugs);
  return stack.modelSlugs.every((s) => cartSet.has(s));
}

function triggerTextDownload(filename: string, content: string, mimeType: string): void {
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

function scrollToStage(el: HTMLElement | null): void {
  if (!el) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  requestAnimationFrame(() => {
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  });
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
    <div ref={panoramaRef} className="atlas-panorama atlas-panorama-full" aria-hidden="true">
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
      <svg viewBox="0 0 40 40" fill="none">
        <circle cx="20" cy="20" r="17.5" stroke="currentColor" strokeOpacity=".26" />
        <circle cx="20" cy="20" r="12.5" stroke="currentColor" strokeOpacity=".3" strokeDasharray="2 3" />
        <path d="M20 2v7M20 31v7M2 20h7M31 20h7" stroke="currentColor" strokeOpacity=".42" />
        <path d="M20 5l3.5 11.5L20 20l-3.5-3.5Z" fill="var(--signal)" />
        <path d="M20 35l3.5-11.5L20 20l-3.5 3.5Z" fill="currentColor" opacity=".52" />
        <path d="M35 20l-11.5 3.5L20 20l3.5-3.5Z" fill="currentColor" opacity=".32" />
        <path d="M5 20l11.5 3.5L20 20l-3.5-3.5Z" fill="currentColor" opacity=".32" />
        <circle cx="20" cy="20" r="2.2" fill="var(--bg-page)" stroke="currentColor" strokeWidth="1.3" />
      </svg>
    </div>
  );
}

function Contours() {
  return (
    <svg aria-hidden="true" className="atlas-contours" viewBox="0 0 220 88" preserveAspectRatio="none">
      {Array.from({ length: 18 }, (_, i) => (
        <path key={i} transform={`translate(${i * 5} ${i * 4})`} d="M-40 28C12 28 20 -13 65 -9S97 20 133 11 158 -40 189 -38 212 -14 270 -25" />
      ))}
    </svg>
  );
}

export function HomePage({ initialTag = '', initialModality = 'all' }: HomePageProps) {
  const {
    hardware,
    hardwareConfirmed,
    detectionResult,
    confirmHardware,
    prefs,
    pairingMap,
    cartModelSlugs,
    cartInterface,
    toggleCart,
    removeFromCart,
    setCartInterface,
    loadStackIntoCart,
  } = useWiki();

  const hasInitialFilter = Boolean(initialTag) || initialModality !== 'all';

  // Progressive zero-scroll ritual state:
  // Fresh visitors start with ONLY Stage 1 (zero vertical scroll).
  // Copy command -> Stage 2 (Paste) -> Stage 3 (Choose) -> Stage 4 (Install).
  const [maxStage, setMaxStage] = useState<RitualStage>(() => {
    if (hasInitialFilter) return 4;
    if (hardwareConfirmed) return 3;
    return 1;
  });
  const [activeStage, setActiveStage] = useState<RitualStage>(() => (hasInitialFilter ? 3 : 1));
  const [showManualPicker, setShowManualPicker] = useState(false);
  const [manualFamily, setManualFamily] = useState<HardwareIllustrationFamily | null>(null);

  const [probeOsOverride, setProbeOsOverride] = useState<HostOS | null>(null);
  const [probeCopied, setProbeCopied] = useState(false);
  const [showProbeCommand, setShowProbeCommand] = useState(false);
  const [probeInput, setProbeInput] = useState('');
  const [probeError, setProbeError] = useState('');
  const [receipt, setReceipt] = useState<ExactProbeReceipt | null>(null);

  const [customizeOpen, setCustomizeOpen] = useState(hasInitialFilter);
  const [activeCategory, setActiveCategory] = useState<CatalogCategoryId>(() => {
    if (initialModality !== 'all' && initialModality !== 'edge' && VALID_CATALOG_CATEGORIES.has(initialModality)) {
      return initialModality as CatalogCategoryId;
    }
    return 'llm';
  });
  const [searchQuery, setSearchQuery] = useState(initialTag);

  const [showAppOverride, setShowAppOverride] = useState(false);
  const [showInstallCommand, setShowInstallCommand] = useState(false);
  const [previewOs, setPreviewOs] = useState<HostOS>(hardware.os);
  const [installCopied, setInstallCopied] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [downloadedKey, setDownloadedKey] = useState<'script' | 'html' | null>(null);

  const stage1Ref = useRef<HTMLElement>(null);
  const stage2Ref = useRef<HTMLElement>(null);
  const stage3Ref = useRef<HTMLElement>(null);
  const stage4Ref = useRef<HTMLElement>(null);
  const pasteInputRef = useRef<HTMLTextAreaElement>(null);

  const detectedOs: HostOS = detectionResult?.signals.os ?? hardware.os;
  const activeProbeOs: HostOS = probeOsOverride ?? detectedOs;
  const probeInfo = useMemo(() => getExactProbeCommand(activeProbeOs), [activeProbeOs]);

  useEffect(() => setPreviewOs(hardware.os), [hardware.os]);

  // Keep the sticky step rail accurately synced to whichever unlocked stage is in view
  useEffect(() => {
    if (maxStage < 2 || typeof IntersectionObserver === 'undefined') return;
    const entries: Array<[RitualStage, HTMLElement | null]> = [
      [1, stage1Ref.current],
      [2, stage2Ref.current],
      [3, stage3Ref.current],
      [4, stage4Ref.current],
    ];
    const observer = new IntersectionObserver(
      (obsEntries) => {
        let best: { stage: RitualStage; ratio: number } | null = null;
        for (const entry of obsEntries) {
          if (!entry.isIntersecting) continue;
          const match = entries.find(([, el]) => el === entry.target);
          if (match && (!best || entry.intersectionRatio > best.ratio)) {
            best = { stage: match[0], ratio: entry.intersectionRatio };
          }
        }
        if (best) setActiveStage(best.stage);
      },
      { threshold: [0.35, 0.55, 0.75] }
    );
    for (const [, el] of entries) {
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [maxStage]);

  const recommendedStacks = useMemo(
    () => getRecommendedStacksForHardware(hardware, ALL_MODELS, prefs),
    [hardware, prefs]
  );

  const cartModels = useMemo(
    () => cartModelSlugs.map((slug) => MODEL_BY_SLUG[slug]).filter((m): m is ModelEntry => Boolean(m)),
    [cartModelSlugs]
  );

  const cartSlugSet = useMemo(() => new Set(cartModelSlugs), [cartModelSlugs]);

  const stackBundle = useMemo(
    () => generateStackBundle(cartModels, cartInterface, { ...hardware, os: previewOs }, prefs),
    [cartModels, cartInterface, hardware, previewOs, prefs]
  );

  const activePresetMeta = useMemo(() => {
    const match = recommendedStacks.find((s) => isStackLoaded(s, cartModelSlugs, cartInterface));
    return match ? PRESETS[match.id] : null;
  }, [recommendedStacks, cartModelSlugs, cartInterface]);

  const activeInterfaceMeta = INTERFACE_CHOICES.find((c) => c.id === cartInterface) ?? INTERFACE_CHOICES[0];

  const advanceTo = (nextStage: RitualStage) => {
    setMaxStage((prev) => (nextStage > prev ? nextStage : prev));
    setActiveStage(nextStage);
    window.setTimeout(() => {
      const target =
        nextStage === 1 ? stage1Ref.current
          : nextStage === 2 ? stage2Ref.current
            : nextStage === 3 ? stage3Ref.current
              : stage4Ref.current;
      scrollToStage(target);
      if (nextStage === 2) {
        window.setTimeout(() => pasteInputRef.current?.focus({ preventScroll: true }), 420);
      }
    }, 60);
  };

  const handleCopyHardwareCheck = () => {
    void navigator.clipboard?.writeText(probeInfo.command).catch(() => {});
    setProbeCopied(true);
    window.setTimeout(() => setProbeCopied(false), 2400);
    advanceTo(2);
  };

  const applyProbeText = (raw: string) => {
    const parsed = parseExactHardwareReceipt(raw, activeProbeOs);
    if (!parsed) {
      setProbeError('Paste the output from the command above — or type something like "RTX 4090 24GB" or "M4 Pro 48GB".');
      return;
    }
    setProbeError('');
    setReceipt(parsed);
    confirmHardware(parsed.profile);
    window.setTimeout(() => advanceTo(3), 420);
  };

  const handlePasteFromClipboard = () => {
    if (!navigator.clipboard?.readText) {
      pasteInputRef.current?.focus();
      setProbeError('Press Ctrl+V (or Cmd+V) in the box below.');
      return;
    }
    navigator.clipboard
      .readText()
      .then((text) => {
        setProbeInput(text);
        applyProbeText(text);
      })
      .catch(() => {
        pasteInputRef.current?.focus();
        setProbeError('Browser blocked clipboard read. Click the box below and press Ctrl+V (or Cmd+V).');
      });
  };

  // Global paste magic while on Stage 2
  useEffect(() => {
    if (activeStage !== 2) return;
    const onPaste = (e: ClipboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'textarea' || tag === 'input') return;
      const text = e.clipboardData?.getData('text') ?? '';
      if (!text.trim()) return;
      setProbeInput(text);
      applyProbeText(text);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStage, activeProbeOs]);

  const handleManualPreset = (presetId: string) => {
    const preset = getPresetById(presetId);
    if (!preset) return;
    const realOs = detectionResult?.signals.os;
    const nextProfile = realOs && preset.category !== 'apple-silicon' ? { ...preset, os: realOs } : preset;
    setReceipt(null);
    setShowManualPicker(false);
    setManualFamily(null);
    confirmHardware(nextProfile);
    advanceTo(3);
  };

  const handleSelectStack = (stack: StackPresetRecommendation) => {
    loadStackIntoCart(stack.modelSlugs, stack.interfaceId);
    setShowAppOverride(false);
    advanceTo(4);
  };

  const handleCopyInstall = () => {
    void navigator.clipboard?.writeText(stackBundle.oneLineCommand).catch(() => {});
    setInstallCopied(true);
    window.setTimeout(() => setInstallCopied(false), 2200);
  };

  const handleShareSetup = () => {
    const url = buildStackShareUrl(cartModelSlugs, cartInterface, hardware.id);
    void navigator.clipboard?.writeText(url).catch(() => {});
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 2200);
  };

  const handleDownloadInstaller = () => {
    triggerTextDownload(stackBundle.scriptFilename, stackBundle.downloadScript, 'text/plain;charset=utf-8');
    setDownloadedKey('script');
    window.setTimeout(() => setDownloadedKey(null), 2200);
  };

  const handleDownloadStarterHtml = () => {
    triggerTextDownload('local-ai.html', stackBundle.customUiStarterHtml, 'text/html;charset=utf-8');
    setDownloadedKey('html');
    window.setTimeout(() => setDownloadedKey(null), 1800);
  };

  const categoryModels = useMemo(() => {
    const rawPool =
      activeCategory === 'llm'
        ? ALL_MODELS.filter((m) => m.modality === 'llm' || m.modality === 'edge')
        : getModelsByModality(activeCategory);
    const unique = new Map<string, ModelEntry>();
    for (const m of rawPool) unique.set(m.slug, m);
    return Array.from(unique.values())
      .map((model) => ({ model, pairing: pairingMap[model.slug] }))
      .filter((x) => Boolean(x.pairing))
      .sort((a, b) => fitRank(b.pairing.bestStatus) - fitRank(a.pairing.bestStatus) || b.pairing.fitScore - a.pairing.fitScore)
      .slice(0, 4);
  }, [activeCategory, pairingMap]);

  const trimmedSearch = searchQuery.trim();
  const searchResults = useMemo(() => (trimmedSearch ? searchModels(ALL_MODELS, trimmedSearch) : []), [trimmedSearch]);
  const customizerResults = trimmedSearch
    ? searchResults.map((model) => ({ model, pairing: pairingMap[model.slug] }))
    : categoryModels;

  const activeManualCard = MANUAL_FAMILY_CARDS.find((c) => c.id === manualFamily);

  return (
    <div className="atlas atlas-ritual">
      {/* ── STAGE 1: LAND & COPY HARDWARE CHECK (ZERO SCROLL) ── */}
      <section ref={stage1Ref} id="stage-check" className="atlas-stage atlas-stage-hero" aria-label="Check your hardware">
        <AtlasHeroPanorama />
        <div className="atlas-stage-inner atlas-stage-hero-inner ow-animate-in">
          <div className="atlas-intro">
            <CompassRose />
            <h1 className="font-display">The Open-Source <em>AI Atlas.</em></h1>
            <p>Match open-source AI to your machine and install in one command.</p>
          </div>

          <div className="atlas-check-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5" role="group" aria-label="Your operating system">
                {OS_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={activeProbeOs === opt.id}
                    onClick={() => setProbeOsOverride(opt.id)}
                    className={`min-h-[32px] rounded-full px-3 text-xs font-medium transition-colors cursor-pointer ${
                      activeProbeOs === opt.id
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  Read-only · Zero install
                </span>
                <button
                  type="button"
                  onClick={() => setShowProbeCommand((v) => !v)}
                  aria-expanded={showProbeCommand}
                  className="inline-flex items-center gap-1 border-0 bg-transparent p-0 font-mono text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <span>{showProbeCommand ? 'Hide command' : 'Inspect'}</span>
                  <ChevronDown
                    size={12}
                    className={`transition-transform duration-150 ${showProbeCommand ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)]">
              Reads your GPU, memory, and OS so we only suggest models that actually fit your machine. Installs nothing.
            </p>

            {showProbeCommand ? (
              <div className="atlas-probe-preview ow-animate-in">
                <span className="select-none shrink-0 text-[var(--ochre)]" aria-hidden="true">
                  {activeProbeOs === 'windows' ? 'PS>' : '$'}
                </span>
                <code className="min-w-0 flex-1 whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed text-[#ece8df]">
                  {probeInfo.command}
                </code>
              </div>
            ) : null}

            <button
              type="button"
              onClick={handleCopyHardwareCheck}
              className="ow-btn-primary flex min-h-[48px] w-full items-center justify-center gap-2 px-5 text-sm font-semibold cursor-pointer"
            >
              {probeCopied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              <span>{probeCopied ? 'Copied. Scrolling to paste' : 'Copy hardware check'}</span>
              {!probeCopied ? <ArrowRight size={16} aria-hidden="true" /> : null}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setShowManualPicker((v) => !v);
                  setManualFamily(null);
                }}
                className="font-medium text-[var(--text-secondary)] underline decoration-[var(--border-strong)] underline-offset-4 transition-colors hover:text-[var(--text-primary)] cursor-pointer"
              >
                {showManualPicker ? 'Hide manual picker' : 'No terminal? Pick my computer'}
              </button>
              {hardwareConfirmed ? (
                <button
                  type="button"
                  onClick={() => advanceTo(3)}
                  className="inline-flex items-center gap-1 font-medium text-[var(--forest)] hover:underline cursor-pointer"
                >
                  <span>Continue with {hardware.shortName}</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </button>
              ) : (
                <a href="#/library" className="inline-flex items-center gap-1 font-medium text-[var(--text-muted)] no-underline hover:text-[var(--text-primary)]">
                  <span>Browse {ALL_MODELS.length} models</span>
                  <ArrowRight size={12} aria-hidden="true" />
                </a>
              )}
            </div>

            {showManualPicker ? (
              <div className="ow-animate-in space-y-3 border-t border-[var(--border-hairline)] pt-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {MANUAL_FAMILY_CARDS.map((card) => {
                    const selected = manualFamily === card.id;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => {
                          if (card.presetId) {
                            handleManualPreset(card.presetId);
                          } else {
                            setManualFamily(selected ? null : card.id);
                          }
                        }}
                        className={`ow-card-hover flex min-h-[44px] flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition-colors cursor-pointer ${
                          selected
                            ? 'border-[var(--signal)] bg-[color-mix(in_srgb,var(--signal)_8%,var(--bg-surface))]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <HardwareIllustration family={card.id} className="h-11 w-16" />
                        <span className="text-xs font-semibold text-[var(--text-primary)]">{card.title}</span>
                        <span className="text-[11px] text-[var(--text-muted)]">{card.subtitle}</span>
                      </button>
                    );
                  })}
                </div>

                {activeManualCard?.subOptions ? (
                  <div className="flex flex-wrap gap-2">
                    {activeManualCard.subOptions.map((opt) => (
                      <button
                        key={opt.presetId}
                        type="button"
                        onClick={() => handleManualPreset(opt.presetId)}
                        className="min-h-[40px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--signal)] hover:text-[var(--signal)] cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* ── STAGE 2: PASTE TERMINAL RESULT ── */}
      {maxStage >= 2 ? (
        <section ref={stage2Ref} id="stage-paste" className="atlas-stage" aria-label="Paste your hardware output">
          <div className="atlas-stage-inner max-w-[620px]">
            <div className="atlas-panel !rounded-2xl !p-6 sm:!p-8 space-y-5">
              <div>
                <span className="atlas-step-num font-mono">02 · Paste</span>
                <h2 className="font-display m-0 mt-1 text-2xl font-bold tracking-[-0.03em] text-[var(--text-primary)] sm:text-3xl">
                  Run it in your terminal, then paste here
                </h2>
                <p className="m-0 mt-2 text-sm text-[var(--text-secondary)]">
                  Press <kbd className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-xs">{activeProbeOs === 'macos' ? 'Cmd+V' : 'Ctrl+V'}</kbd> anywhere to match your exact GPU and RAM.
                </p>
              </div>

              <button
                type="button"
                onClick={handlePasteFromClipboard}
                className="ow-btn-primary flex min-h-[48px] w-full items-center justify-center gap-2 px-5 text-sm font-semibold cursor-pointer"
              >
                <ClipboardPaste size={16} aria-hidden="true" />
                <span>Paste from clipboard</span>
              </button>

              <div className="space-y-2">
                <textarea
                  ref={pasteInputRef}
                  id="exact-probe-input"
                  rows={3}
                  value={probeInput}
                  onChange={(e) => {
                    setProbeInput(e.target.value);
                    if (probeError) setProbeError('');
                  }}
                  onPaste={(e) => {
                    const pasted = e.clipboardData?.getData('text') ?? '';
                    if (pasted.trim()) {
                      e.preventDefault();
                      setProbeInput(pasted);
                      applyProbeText(pasted);
                    }
                  }}
                  placeholder={`Or paste terminal output here (e.g. "RTX 4090 24GB" or "M4 Pro 48GB")`}
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-3 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--signal)] focus:outline-none"
                />

                {probeInput.trim() ? (
                  <button
                    type="button"
                    onClick={() => applyProbeText(probeInput)}
                    className="ow-btn-secondary flex min-h-[40px] w-full items-center justify-center gap-2 px-4 text-xs font-semibold cursor-pointer"
                  >
                    <Check size={14} aria-hidden="true" />
                    <span>Apply typed text</span>
                  </button>
                ) : null}

                {probeError ? (
                  <p role="alert" className="m-0 text-xs font-medium text-[var(--signal)]">
                    {probeError}
                  </p>
                ) : null}
              </div>

              {receipt ? (
                <div role="status" className="ow-animate-in rounded-xl border-2 border-[var(--forest)] bg-[color-mix(in_srgb,var(--forest)_8%,var(--bg-surface))] p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--forest)]">
                    <Check size={15} aria-hidden="true" />
                    <span>Verified Exact Hardware Receipt</span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-xs text-[var(--text-primary)]">
                    <div><span className="text-[var(--text-muted)]">OS:</span> {receipt.summary.osLabel}</div>
                    <div><span className="text-[var(--text-muted)]">GPU:</span> {receipt.summary.gpuLabel}</div>
                    <div><span className="text-[var(--text-muted)]">RAM:</span> {receipt.summary.ramLabel}</div>
                    <div><span className="text-[var(--text-muted)]">Engine:</span> {receipt.summary.backendLabel}</div>
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4 text-xs">
                <button
                  type="button"
                  onClick={() => advanceTo(1)}
                  className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <ArrowLeft size={13} aria-hidden="true" />
                  <span>Copy command again</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowManualPicker(true);
                    advanceTo(1);
                  }}
                  className="font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Pick my computer manually
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* ── STAGE 3: CHOOSE WHAT YOU WANT TO RUN ── */}
      {maxStage >= 3 ? (
        <section ref={stage3Ref} id="stage-choose" className="atlas-stage" aria-label="Choose what you want to run">
          <div className="atlas-stage-inner max-w-[1040px]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--forest)]/35 bg-[color-mix(in_srgb,var(--forest)_8%,var(--bg-surface))] px-3 py-1.5 text-xs font-semibold text-[var(--forest)]">
                <Check size={13} aria-hidden="true" />
                <span>{hardware.shortName}</span>
                <span className="text-[var(--text-muted)]">·</span>
                <span className="font-mono text-[11px] text-[var(--text-secondary)]">{OS_LABELS[hardware.os]}</span>
                <button
                  type="button"
                  onClick={() => advanceTo(1)}
                  className="ml-1 underline decoration-[var(--forest)]/40 underline-offset-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Change
                </button>
              </div>
              <a href="#/library" className="atlas-link text-xs">
                Explore all {ALL_MODELS.length} models <ArrowRight size={14} />
              </a>
            </div>

            <div className="mb-6">
              <span className="atlas-step-num font-mono">03 · Choose</span>
              <h2 className="font-display m-0 mt-1 text-2xl font-bold tracking-[-0.03em] text-[var(--text-primary)] sm:text-3xl">
                What do you want to run?
              </h2>
            </div>

            <div className="atlas-presets !gap-4">
              {recommendedStacks.map((stack) => {
                const active = isStackLoaded(stack, cartModelSlugs, cartInterface);
                const preset = PRESETS[stack.id];
                const title = preset?.title ?? stack.name;
                const caption =
                  stack.id === 'coding-studio' && stack.interfaceId === 'lm-studio'
                    ? 'Fast local coding chat'
                    : preset?.caption ?? stack.tagline;
                const runnerNote =
                  INTERFACE_CHOICES.find((i) => i.id === stack.interfaceId)?.name ?? preset?.runnerNote;
                const Icon = preset?.Icon ?? Layers;
                const artSrc = preset?.artSrc;
                const total = stack.modelSlugs.reduce((sum, slug) => sum + (pairingMap[slug]?.bestQuant.diskGb ?? 0), 0);
                const modelNames = stack.modelSlugs
                  .map((slug) => MODEL_BY_SLUG[slug]?.name)
                  .filter((n): n is string => Boolean(n));
                return (
                  <button
                    key={stack.id}
                    type="button"
                    className="atlas-preset atlas-preset-card !rounded-2xl !p-4 sm:!p-5 text-left"
                    data-selected={active}
                    aria-pressed={active}
                    onClick={() => handleSelectStack(stack)}
                  >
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
                        <span><Icon size={22} strokeWidth={1.8} /></span>
                      )}
                      <small className="!text-xs font-mono tabular-nums">
                        <Download size={12} /> {formatDownloadShort(total)}
                      </small>
                    </div>
                    <h3 className="font-display">{title}</h3>
                    <p>{caption}</p>
                    <div className="atlas-preset-models">
                      <div>{modelNames.slice(0, 2).join(' · ')}{modelNames.length > 2 ? ` +${modelNames.length - 2}` : ''}</div>
                      <div className="mt-1 font-mono text-[11px] text-[var(--text-secondary)]">via {runnerNote}</div>
                    </div>
                    <span className="atlas-preset-state" data-active={active}>
                      {active ? <><Check size={14} /> Selected</> : <>Install this <ArrowRight size={13} /></>}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quiet optional model customizer */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                aria-expanded={customizeOpen}
                onClick={() => setCustomizeOpen((v) => !v)}
                className="ow-btn-secondary inline-flex min-h-[38px] items-center gap-2 px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                <SlidersHorizontal size={14} aria-hidden="true" />
                <span>Customize models ({cartModels.length})</span>
                <ChevronDown size={14} aria-hidden="true" className={`transition-transform duration-150 ${customizeOpen ? 'rotate-180' : ''}`} />
              </button>

              {maxStage >= 4 ? (
                <button
                  type="button"
                  onClick={() => advanceTo(4)}
                  className="atlas-link text-xs cursor-pointer"
                >
                  Jump to install command <ArrowRight size={14} />
                </button>
              ) : null}
            </div>

            {customizeOpen ? (
              <div className="atlas-panel mt-4 !rounded-2xl !p-4 sm:!p-6" id="atlas-models">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <label className="atlas-search !mb-0 min-w-[220px] flex-1">
                    <Search size={16} />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      aria-label="Search all models in the Atlas"
                      className="!min-h-[40px]"
                      placeholder={`Search ${ALL_MODELS.length} models by name or task`}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => advanceTo(4)}
                    className="ow-btn-primary inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 text-xs font-semibold cursor-pointer"
                  >
                    <span>Get install command</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
                <div role="group" aria-label="Model categories" className="atlas-categories">
                  {CATALOG_CATEGORIES.map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={!trimmedSearch && activeCategory === id}
                      className="!min-h-[36px] !text-xs"
                      onClick={() => { setActiveCategory(id); setSearchQuery(''); }}
                    >
                      <Icon size={15} />
                      {label}
                    </button>
                  ))}
                </div>
                <div className="atlas-results mt-4 !gap-4" key={trimmedSearch}>
                  {customizerResults.map(({ model, pairing }) => {
                    const inCart = cartSlugSet.has(model.slug);
                    const cartFull = !inCart && cartModelSlugs.length >= 8;
                    return (
                      <article key={model.slug} className="!rounded-xl" data-selected={inCart}>
                        <div className="atlas-meta">
                          <span>{model.publisher} · {ROLE_LABELS[model.modality]}</span>
                          <span className="font-mono tabular-nums">{formatDownloadShort(pairing.bestQuant.diskGb)}</span>
                        </div>
                        <h3 className="font-display"><a href={`#/model/${model.slug}`}>{model.name}</a></h3>
                        <p>{getPlainModelPitch(model)}</p>
                        <div className="atlas-fit">
                          <FitBadge status={pairing.bestStatus} size="xs" inline />
                          <button
                            type="button"
                            className={`!min-h-[36px] ${inCart ? 'ow-btn-selected' : 'ow-btn-secondary'}`}
                            disabled={cartFull}
                            onClick={() => toggleCart(model.slug)}
                            aria-pressed={inCart}
                          >
                            {inCart ? <Check size={13} /> : !cartFull && <Plus size={13} />}
                            {inCart ? 'Selected' : cartFull ? 'Full' : 'Add'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* ── STAGE 4: ONE-COMMAND INSTALL & VIRAL SHARE ── */}
      {maxStage >= 4 ? (
        <section ref={stage4Ref} id="stage-install" className="atlas-stage" aria-label="Install your local AI setup">
          <div className="atlas-stage-inner max-w-[780px]">
            <div className="atlas-panel atlas-install-card !rounded-2xl !p-6 sm:!p-8 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="atlas-step-num font-mono">04 · Install</span>
                  <h2 className="font-display m-0 mt-1 text-2xl font-bold tracking-[-0.03em] text-[var(--text-primary)] sm:text-3xl">
                    {activePresetMeta ? `Install ${activePresetMeta.title}` : 'Run one command'}
                  </h2>
                  <p className="m-0 mt-1.5 text-sm text-[var(--text-secondary)]">
                    {formatDownloadShort(stackBundle.totalDownloadGb)} · {stackBundle.verdictLabel} on <strong className="font-semibold text-[var(--text-primary)]">{hardware.shortName}</strong>
                  </p>
                </div>

                {/* OS quick-switch */}
                <div className="inline-flex items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5" role="group" aria-label="Target operating system">
                  {OS_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={previewOs === opt.id}
                      onClick={() => setPreviewOs(opt.id)}
                      className={`min-h-[32px] rounded-full px-3 text-xs font-medium transition-colors cursor-pointer ${
                        previewOs === opt.id
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Clear "What gets installed" breakdown: runner + each model's plain-English capability */}
              <div className="space-y-3 border-y border-[var(--border-hairline)] py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    What gets installed
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAppOverride((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <span>App: <strong className="text-[var(--text-primary)]">{activeInterfaceMeta.name}</strong></span>
                    <ChevronDown size={13} className={`transition-transform ${showAppOverride ? 'rotate-180' : ''}`} />
                  </button>
                </div>

                {showAppOverride ? (
                  <div className="ow-animate-in flex flex-wrap gap-2 pb-1" role="radiogroup" aria-label="Switch app runner">
                    {INTERFACE_CHOICES.map((choice) => {
                      const Icon = INTERFACE_ICON_MAP[choice.id];
                      const selected = cartInterface === choice.id;
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => {
                            setCartInterface(choice.id);
                            setShowAppOverride(false);
                          }}
                          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                            selected
                              ? 'border-[var(--signal)] bg-[color-mix(in_srgb,var(--signal)_10%,var(--bg-surface))] text-[var(--signal)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <Icon size={13} aria-hidden="true" />
                          <span>{choice.name}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                <ul className="m-0 list-none space-y-2 p-0">
                  <li className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-xs font-semibold text-[var(--text-primary)]">{activeInterfaceMeta.name}</strong>
                        <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                          App
                        </span>
                      </div>
                      <p className="m-0 mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {RUNNER_PLAIN_DESC[cartInterface]}
                      </p>
                    </div>
                  </li>

                  {cartModels.map((model) => {
                    const pairing = pairingMap[model.slug];
                    return (
                      <li
                        key={model.slug}
                        className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <a
                              href={`#/model/${model.slug}`}
                              className="text-xs font-semibold text-[var(--text-primary)] no-underline hover:text-[var(--signal)] hover:underline"
                            >
                              {model.name}
                            </a>
                            <span className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                              {ROLE_LABELS[model.modality]}
                            </span>
                            <FitBadge
                              status={pairing.bestStatus}
                              size="xs"
                              detail={formatDownloadShort(pairing.bestQuant.diskGb)}
                              inline
                            />
                          </div>
                          <p className="m-0 mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                            {getPlainModelPitch(model)}
                          </p>
                        </div>
                        {cartModels.length > 1 ? (
                          <button
                            type="button"
                            onClick={() => removeFromCart(model.slug)}
                            aria-label={`Remove ${model.name}`}
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Clean, calm install block — human-readable summary by default, full formatted script on demand */}
              <div className="atlas-terminal !mt-0 space-y-4">
                <div className="atlas-copy flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[#b4aea3]">
                    <Terminal size={13} className="text-[var(--forest)]" aria-hidden="true" />
                    <span>{previewOs === 'windows' ? 'PowerShell' : 'Terminal'} · {activeInterfaceMeta.name}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowInstallCommand((v) => !v)}
                    aria-expanded={showInstallCommand}
                    className="!m-0 !inline-flex !min-h-[28px] !w-auto !items-center !gap-1.5 !rounded-lg !border !border-white/10 !bg-white/[0.05] !px-2.5 !py-1 !font-mono !text-[11px] !font-medium !text-[#d8d3c9] hover:!border-white/20 hover:!bg-white/[0.1] hover:!text-white cursor-pointer"
                  >
                    <span>{showInstallCommand ? 'Hide full command' : 'Inspect command'}</span>
                    <ChevronDown
                      size={12}
                      className={`transition-transform duration-150 ${showInstallCommand ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                <ol className="m-0 list-none space-y-2 rounded-xl border border-white/[0.07] bg-black/30 p-3.5 text-xs text-[#e2ddd2]">
                  <li className="flex items-baseline gap-3">
                    <span className="font-mono text-[11px] text-[#3db893]">01</span>
                    <span>Install <strong className="font-semibold text-white">{activeInterfaceMeta.name}</strong> and local model runner if not already present</span>
                  </li>
                  <li className="flex items-baseline gap-3">
                    <span className="font-mono text-[11px] text-[#3db893]">02</span>
                    <span>
                      Download <strong className="font-semibold text-white">{cartModels.map((m) => m.name).join(', ')}</strong>{' '}
                      <span className="font-mono text-[11px] text-[#a8a196]">({formatDownloadShort(stackBundle.totalDownloadGb)})</span>
                    </span>
                  </li>
                  <li className="flex items-baseline gap-3">
                    <span className="font-mono text-[11px] text-[#3db893]">03</span>
                    <span>Configure local settings so it is ready to run offline</span>
                  </li>
                </ol>

                {showInstallCommand ? (
                  <code tabIndex={0} aria-label="Install command" className="thin-scrollbar ow-animate-in">
                    <span aria-hidden="true">{previewOs === 'windows' ? 'PS> ' : '$ '}</span>
                    {renderHighlightedCommand(stackBundle.oneLineCommand.replace(/ && /g, ' &&\n  '))}
                  </code>
                ) : null}

                <button
                  type="button"
                  onClick={handleCopyInstall}
                  className="ow-btn-terminal-primary !mt-0 !inline-flex !min-h-[48px] !w-full !flex-row !items-center !justify-center !gap-2 !text-sm !font-semibold"
                >
                  {installCopied ? <Check size={16} /> : <Copy size={16} />}
                  <span>{installCopied ? 'Copied! Paste into your terminal' : 'Copy install command'}</span>
                </button>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="!m-0 text-xs text-[#d8d3c9]">
                    When done: <strong className="text-white">{stackBundle.openTarget}{cartInterface === 'custom-web-ui' && '/local-ai.html'}</strong>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadInstaller}
                      className="!mt-0 !inline-flex !w-auto !flex-row !items-center !gap-1.5 !whitespace-nowrap !rounded-lg !border !border-white/10 !bg-white/[0.06] !px-3 !py-1.5 !text-xs !font-medium !text-[#ece8df] hover:!bg-white/[0.14]"
                    >
                      {downloadedKey === 'script' ? <Check size={13} /> : <Download size={13} />}
                      <span>{downloadedKey === 'script' ? 'Saved' : 'Download script'}</span>
                    </button>
                    {cartInterface === 'custom-web-ui' ? (
                      <button
                        type="button"
                        onClick={handleDownloadStarterHtml}
                        className="!mt-0 !inline-flex !w-auto !flex-row !items-center !gap-1.5 !whitespace-nowrap !rounded-lg !border !border-white/10 !bg-white/[0.06] !px-3 !py-1.5 !text-xs !font-medium !text-[#ece8df] hover:!bg-white/[0.14]"
                      >
                        {downloadedKey === 'html' ? <Check size={13} /> : <Download size={13} />}
                        <span>{downloadedKey === 'html' ? 'Saved' : 'local-ai.html'}</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Viral share + explore loop */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4 text-xs">
                <button
                  type="button"
                  onClick={handleShareSetup}
                  className="ow-btn-secondary inline-flex min-h-[36px] items-center gap-1.5 px-3.5 py-1.5 font-semibold cursor-pointer"
                >
                  {shareCopied ? <Check size={13} className="text-[var(--forest)]" /> : <Share2 size={13} />}
                  <span>{shareCopied ? 'Setup link copied!' : `Share my ${hardware.shortName} setup`}</span>
                </button>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => advanceTo(3)}
                    className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <ArrowUp size={13} />
                    <span>Other setups</span>
                  </button>
                  <a href="#/library" className="inline-flex items-center gap-1 font-semibold text-[var(--signal)] no-underline hover:underline">
                    <span>Explore {ALL_MODELS.length} models</span>
                    <ArrowRight size={13} />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
