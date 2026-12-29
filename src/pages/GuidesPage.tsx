import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  BookA,
  BookOpen,
  Check,
  ChevronDown,
  Code2,
  FileText,
  Gauge,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Mic,
  Monitor,
  Plus,
  ScanLine,
  Terminal,
  TriangleAlert,
  Volume2,
  WalletCards,
} from 'lucide-react';
import type { HardwareProfile } from '../types/hardware';
import type { InterfaceChoiceId } from '../types/cart';
import { ALL_GUIDES } from '../data/guides';
import { GLOSSARY_ENTRIES } from '../data/glossary';
import { useWiki } from '../context/WikiContext';
import { AtlasHeroPlate } from '../components/AtlasHeroPlate';
import { GUIDE_COVER_PLATES } from '../components/GuideDiagrams';

type TierId = 'laptop' | 'mid' | 'creator' | 'workstation';
type JobId = 'chat' | 'coding' | 'voice' | 'transcribe' | 'documents' | 'creative';
type InterfaceTrackId = 'chat' | 'code' | 'audio' | 'creative';
type SubscriptionId = 'chatgpt' | 'cursor' | 'otter' | 'elevenlabs' | 'notebook' | 'midjourney';

interface BlueprintCell {
  model: string;
  speed: string;
  stack: string[];
  interfaceId: InterfaceChoiceId;
}

interface InterfaceTool {
  name: string;
  license: string;
  bestFor: string;
  os: string[];
  connects: string;
  href?: string;
  cartInterface?: InterfaceChoiceId;
}

const INTERFACE_LABELS: Record<InterfaceChoiceId, string> = {
  'lm-studio': 'LM Studio',
  anythingllm: 'AnythingLLM',
  'open-webui': 'Open WebUI',
  opencode: 'OpenCode',
  'custom-web-ui': 'Custom Web UI',
};

const HARDWARE_TIERS: Array<{ id: TierId; name: string; shortName: string; note: string }> = [
  { id: 'laptop', name: '8–16 GB Laptop / CPU', shortName: 'Laptop / CPU', note: 'Compact models, honest limits' },
  { id: 'mid', name: '16–24 GB Mac / Mid GPU', shortName: 'Mac / Mid GPU', note: 'The daily-driver sweet spot' },
  { id: 'creator', name: '24–32 GB RTX / Pro Mac', shortName: 'RTX / Pro Mac', note: 'Serious coding and creation' },
  { id: 'workstation', name: '64 GB+ Workstation', shortName: 'Workstation', note: 'Flagship local capability' },
];

const MATRIX_JOBS: Array<{ id: JobId; label: string; Icon: typeof MessageSquare }> = [
  { id: 'chat', label: 'Everyday Chat', Icon: MessageSquare },
  { id: 'coding', label: 'Coding Agent', Icon: Code2 },
  { id: 'voice', label: 'Voice & TTS', Icon: Volume2 },
  { id: 'transcribe', label: 'Transcribe & Mic', Icon: Mic },
  { id: 'documents', label: 'Private PDFs & OCR', Icon: FileText },
  { id: 'creative', label: 'Images & Video', Icon: ImageIcon },
];

const CAPABILITY_MATRIX: Record<JobId, Record<TierId, BlueprintCell>> = {
  chat: {
    laptop: {
      model: 'Llama 3.2 3B',
      speed: '2–4s first reply · CPU friendly',
      stack: ['llama-3-2-3b'],
      interfaceId: 'lm-studio',
    },
    mid: {
      model: 'Qwen3 8B',
      speed: '2–4s reply · smooth daily chat',
      stack: ['qwen3-8b'],
      interfaceId: 'lm-studio',
    },
    creator: {
      model: 'Qwen3 32B',
      speed: '20–45 tok/s · high-quality Q4',
      stack: ['qwen3-32b'],
      interfaceId: 'lm-studio',
    },
    workstation: {
      model: 'Llama 3.3 70B',
      speed: '10–25 tok/s · 70B class',
      stack: ['llama-3-3-70b'],
      interfaceId: 'lm-studio',
    },
  },
  coding: {
    laptop: {
      model: 'Qwen2.5 Coder 7B',
      speed: 'Focused fixes · keep context tight',
      stack: ['qwen2-5-coder-7b'],
      interfaceId: 'opencode',
    },
    mid: {
      model: 'Qwen2.5 Coder 14B',
      speed: 'Multi-file edits · 10–25 tok/s',
      stack: ['qwen2-5-coder-14b'],
      interfaceId: 'opencode',
    },
    creator: {
      model: 'Qwen3 Coder 30B A3B',
      speed: 'Fast agent loops · 35–70 tok/s',
      stack: ['qwen3-coder-30b-a3b'],
      interfaceId: 'opencode',
    },
    workstation: {
      model: 'Qwen3 Coder 30B A3B · Q8',
      speed: '40–80 tok/s · high precision',
      stack: ['qwen3-coder-30b-a3b'],
      interfaceId: 'opencode',
    },
  },
  voice: {
    laptop: {
      model: 'Kokoro 82M',
      speed: 'Faster than realtime · runs on CPU',
      stack: ['kokoro-82m'],
      interfaceId: 'open-webui',
    },
    mid: {
      model: 'Kokoro 82M',
      speed: 'Realtime narration · tiny footprint',
      stack: ['kokoro-82m'],
      interfaceId: 'open-webui',
    },
    creator: {
      model: 'Qwen3-TTS',
      speed: 'Near-realtime · expressive GPU voice',
      stack: ['qwen3-tts'],
      interfaceId: 'open-webui',
    },
    workstation: {
      model: 'Qwen3-TTS',
      speed: 'Realtime · voice cloning capable',
      stack: ['qwen3-tts'],
      interfaceId: 'open-webui',
    },
  },
  transcribe: {
    laptop: {
      model: 'Whisper Large V3 Turbo',
      speed: '1–3× realtime · quantized CPU',
      stack: ['whisper-large-v3-turbo'],
      interfaceId: 'anythingllm',
    },
    mid: {
      model: 'Whisper Large V3 Turbo',
      speed: '8–15× realtime · GPU or Metal',
      stack: ['whisper-large-v3-turbo'],
      interfaceId: 'anythingllm',
    },
    creator: {
      model: 'Whisper Large V3',
      speed: 'Up to 10× realtime · maximum accuracy',
      stack: ['whisper-large-v3'],
      interfaceId: 'anythingllm',
    },
    workstation: {
      model: 'Whisper Large V3',
      speed: '15× realtime · batch archives fast',
      stack: ['whisper-large-v3'],
      interfaceId: 'anythingllm',
    },
  },
  documents: {
    laptop: {
      model: 'Gemma 3 4B + Qwen3 Embedding 0.6B',
      speed: 'Short PDFs · allow 4–10s per answer',
      stack: ['gemma-3-4b', 'qwen3-embedding-0-6b'],
      interfaceId: 'anythingllm',
    },
    mid: {
      model: 'Qwen2.5 VL 7B + Nomic Embed',
      speed: 'Cited PDF chat · 3–8s per page',
      stack: ['qwen2-5-vl-7b', 'nomic-embed-text-v1-5', 'qwen3-8b'],
      interfaceId: 'anythingllm',
    },
    creator: {
      model: 'InternVL3 14B + BGE-M3',
      speed: 'Dense OCR · roughly 2–6s per page',
      stack: ['internvl3-14b', 'bge-m3', 'qwen3-32b'],
      interfaceId: 'anythingllm',
    },
    workstation: {
      model: 'Qwen2.5 VL 72B + Qwen3 Embedding 8B',
      speed: 'Flagship OCR · 2–5s per page',
      stack: ['qwen2-5-vl-72b', 'qwen3-embedding-8b', 'qwen3-32b'],
      interfaceId: 'anythingllm',
    },
  },
  creative: {
    laptop: {
      model: 'SDXL 1.0',
      speed: 'Images only · expect 20–60s each',
      stack: ['sdxl-1-0'],
      interfaceId: 'open-webui',
    },
    mid: {
      model: 'SDXL 1.0 + LTX Video 2B',
      speed: 'Quick images · short clips take minutes',
      stack: ['sdxl-1-0', 'ltx-video-2b'],
      interfaceId: 'open-webui',
    },
    creator: {
      model: 'FLUX.1 Dev + Wan 2.1 14B',
      speed: 'Images 8–20s · video takes minutes',
      stack: ['flux-1-dev', 'wan-2-1-14b'],
      interfaceId: 'open-webui',
    },
    workstation: {
      model: 'FLUX.1 Dev + Hunyuan Video 13B',
      speed: 'Studio quality · minutes per clip',
      stack: ['flux-1-dev', 'hunyuan-video-13b'],
      interfaceId: 'open-webui',
    },
  },
};

const SUBSCRIPTIONS: Array<{
  id: SubscriptionId;
  name: string;
  monthly: number;
  job: JobId;
  Icon: typeof MessageSquare;
}> = [
  { id: 'chatgpt', name: 'ChatGPT Plus', monthly: 20, job: 'chat', Icon: MessageSquare },
  { id: 'cursor', name: 'Cursor / Copilot', monthly: 20, job: 'coding', Icon: Code2 },
  { id: 'otter', name: 'Otter.ai', monthly: 17, job: 'transcribe', Icon: Mic },
  { id: 'elevenlabs', name: 'ElevenLabs', monthly: 22, job: 'voice', Icon: AudioLines },
  { id: 'notebook', name: 'NotebookLM / ChatPDF', monthly: 15, job: 'documents', Icon: FileText },
  { id: 'midjourney', name: 'Midjourney', monthly: 30, job: 'creative', Icon: ImageIcon },
];

const INTERFACE_TRACKS: Array<{
  id: InterfaceTrackId;
  label: string;
  Icon: typeof Monitor;
  tools: InterfaceTool[];
}> = [
  {
    id: 'chat',
    label: 'All-in-One & Chat',
    Icon: Monitor,
    tools: [
      {
        name: 'LM Studio',
        license: 'Freeware',
        bestFor: 'Polished point-and-click model downloads and desktop chat.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'GGUF · MLX · OpenAI-compatible API',
        cartInterface: 'lm-studio',
      },
      {
        name: 'Ollama Desktop',
        license: 'Freeware (CLI: MIT)',
        bestFor: 'Official lightweight runner and clean local chat window.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'Ollama models · OpenAI-compatible API',
        href: 'https://ollama.com',
      },
      {
        name: 'Jan (FOSS Tauri)',
        license: 'Apache-2.0',
        bestFor: 'A lightweight, fully open-source desktop assistant.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'llama.cpp · local and remote APIs',
        href: 'https://jan.ai',
      },
      {
        name: 'Msty (Split Chat + RAG)',
        license: 'Freeware',
        bestFor: 'Comparing model answers beside a private knowledge stack.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'Ollama · local embeddings · OpenAI APIs',
        href: 'https://msty.app',
      },
      {
        name: 'Cherry Studio',
        license: 'AGPL-3.0',
        bestFor: 'A multi-provider desktop hub with assistants and knowledge bases.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'Ollama · LM Studio · MCP tools',
        href: 'https://www.cherry-ai.com',
      },
      {
        name: 'Open WebUI (Power)',
        license: 'Open WebUI (BSD-3 + brand)',
        bestFor: 'Multi-user servers, extensions, and a deep admin surface.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'Ollama · OpenAI-compatible APIs · RAG',
        cartInterface: 'open-webui',
      },
    ],
  },
  {
    id: 'code',
    label: 'Code & Repo Agents',
    Icon: Terminal,
    tools: [
      {
        name: 'OpenCode (Terminal TUI)',
        license: 'MIT',
        bestFor: 'Fast repository edits and agent sessions from your terminal.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'Ollama · LM Studio · local OpenAI APIs',
        cartInterface: 'opencode',
      },
      {
        name: 'Cline (VS Code / JetBrains)',
        license: 'Apache-2.0',
        bestFor: 'A visual coding agent with explicit file and command approvals.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'Ollama · LM Studio · MCP tools',
        href: 'https://cline.bot',
      },
      {
        name: 'Aider (Git CLI)',
        license: 'Apache-2.0',
        bestFor: 'Git-native pair programming with clean, reviewable commits.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'Ollama · local Git repositories',
        href: 'https://aider.chat',
      },
      {
        name: 'Continue 2.0 (Inline IDE)',
        license: 'Apache-2.0',
        bestFor: 'Inline completion, edit, chat, and codebase context in your IDE.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'Ollama · LM Studio · codebase indexes',
        href: 'https://www.continue.dev',
      },
      {
        name: 'Zed (Native Rust)',
        license: 'GPL-3.0 / Apache-2.0',
        bestFor: 'A fast native editor with integrated agentic coding panels.',
        os: ['macOS', 'Linux'],
        connects: 'Ollama · LM Studio · OpenAI-compatible APIs',
        href: 'https://zed.dev',
      },
    ],
  },
  {
    id: 'audio',
    label: 'Voice, Dictation & Audio',
    Icon: AudioLines,
    tools: [
      {
        name: 'Vibe (Offline Transcripts)',
        license: 'MIT',
        bestFor: 'Simple offline file transcription with speaker-friendly exports.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'Whisper · local audio and video files',
        href: 'https://github.com/thewh1teagle/vibe',
      },
      {
        name: 'Handy (Global Dictation)',
        license: 'MIT',
        bestFor: 'Push-to-talk offline dictation into any application.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'Whisper · system microphone',
        href: 'https://handy.computer',
      },
      {
        name: 'MacWhisper',
        license: 'Freeware / Paid Pro',
        bestFor: 'Polished Mac transcription, recording, and batch exports.',
        os: ['macOS'],
        connects: 'Whisper · Core ML · local media',
        href: 'https://macwhisper.com',
      },
      {
        name: 'Audiblez (EPUB -> Audio)',
        license: 'MIT',
        bestFor: 'Turning ebooks into natural-sounding local audiobooks.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'Kokoro · EPUB files',
        href: 'https://github.com/santinic/audiblez',
      },
      {
        name: 'Speaches (Local Audio API)',
        license: 'MIT',
        bestFor: 'Serving local speech-to-text and text-to-speech to other apps.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'Whisper · Kokoro · OpenAI-compatible audio API',
        href: 'https://github.com/speaches-ai/speaches',
      },
    ],
  },
  {
    id: 'creative',
    label: 'Creative & Docs',
    Icon: ScanLine,
    tools: [
      {
        name: 'AnythingLLM',
        license: 'MIT',
        bestFor: 'Private PDF and folder workspaces with cited local answers.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'Ollama · local embeddings · document stores',
        cartInterface: 'anythingllm',
      },
      {
        name: 'Draw Things',
        license: 'Freeware',
        bestFor: 'Friendly on-device image generation and editing on Apple hardware.',
        os: ['macOS'],
        connects: 'FLUX · SDXL · local image checkpoints',
        href: 'https://drawthings.ai',
      },
      {
        name: 'ComfyUI',
        license: 'GPL-3.0',
        bestFor: 'Node-based image, video, and audio pipelines with full control.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'FLUX · Wan · SDXL · local checkpoints',
        href: 'https://www.comfy.org',
      },
      {
        name: 'Krita AI Diffusion',
        license: 'GPL-3.0',
        bestFor: 'Generative image work directly inside a real painting canvas.',
        os: ['Windows', 'Linux'],
        connects: 'ComfyUI · Krita · local diffusion models',
        href: 'https://github.com/Acly/krita-ai-diffusion',
      },
      {
        name: 'Obsidian Copilot',
        license: 'AGPL-3.0',
        bestFor: 'Chatting with a private Markdown vault inside Obsidian.',
        os: ['macOS', 'Windows', 'Linux'],
        connects: 'Ollama · local embeddings · Obsidian vaults',
        href: 'https://github.com/logancyang/obsidian-copilot',
      },
    ],
  },
];

function getHardwareTier(hardware: HardwareProfile): TierId {
  if (hardware.backend === 'cpu') return 'laptop';
  const memoryGb = hardware.unifiedMemory
    ? hardware.systemRamGb
    : hardware.gpuCount * hardware.vramPerGpuGb;
  if (memoryGb >= 48) return 'workstation';
  if (memoryGb >= 20) return 'creator';
  if (memoryGb >= 12) return 'mid';
  return 'laptop';
}

function SectionHeading({
  index,
  eyebrow,
  title,
  description,
  Icon,
}: {
  index: string;
  eyebrow: string;
  title: string;
  description: string;
  Icon: typeof Gauge;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-2">
        <p className="m-0 flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--signal)]">
          <span>{index}</span>
          <span className="h-px w-5 bg-[var(--border-strong)]" aria-hidden="true" />
          <span>{eyebrow}</span>
        </p>
        <h2 className="m-0 max-w-3xl font-display text-2xl font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-3xl">
          {title}
        </h2>
        {description ? (
          <p className="m-0 max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            {description}
          </p>
        ) : null}
      </div>
      <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
        <Icon size={13} className="text-[var(--forest)]" aria-hidden="true" />
        Live hardware
      </span>
    </div>
  );
}

export function GuidesPage() {
  const {
    hardware,
    cartInterface,
    setCartInterface,
    loadStackIntoCart,
    cartModelSlugs,
    setCartDrawerOpen,
    setHardwareModalOpen,
  } = useWiki();
  const [activeTierOverride, setActiveTierOverride] = useState<TierId | null>(null);
  const [selectedSubscriptions, setSelectedSubscriptions] = useState<SubscriptionId[]>([
    'chatgpt',
    'cursor',
  ]);
  const [activeTrack, setActiveTrack] = useState<InterfaceTrackId>('chat');

  const detectedTier = getHardwareTier(hardware);
  const activeTier = activeTierOverride ?? detectedTier;
  const detectedTierMeta = HARDWARE_TIERS.find((tier) => tier.id === detectedTier) ?? HARDWARE_TIERS[0];
  const activeTierMeta = HARDWARE_TIERS.find((tier) => tier.id === activeTier) ?? HARDWARE_TIERS[0];
  const activeTools = INTERFACE_TRACKS.find((track) => track.id === activeTrack) ?? INTERFACE_TRACKS[0];

  const monthlySavings = useMemo(
    () =>
      SUBSCRIPTIONS.filter((item) => selectedSubscriptions.includes(item.id)).reduce(
        (total, item) => total + item.monthly,
        0
      ),
    [selectedSubscriptions]
  );

  const selectedStack = useMemo(() => {
    const slugs = SUBSCRIPTIONS.filter((item) => selectedSubscriptions.includes(item.id)).flatMap(
      (item) => CAPABILITY_MATRIX[item.job][activeTier].stack
    );
    return Array.from(new Set(slugs)).slice(0, 8);
  }, [activeTier, selectedSubscriptions]);

  const loadCell = (job: JobId, tier: TierId) => {
    const cell = CAPABILITY_MATRIX[job][tier];
    loadStackIntoCart(cell.stack, cell.interfaceId);
    setCartDrawerOpen(true);
  };

  const toggleSubscription = (id: SubscriptionId) => {
    setSelectedSubscriptions((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  };

  const loadSubscriptionStack = () => {
    if (selectedStack.length === 0) return;
    const onlySelection = SUBSCRIPTIONS.find(
      (item) => selectedSubscriptions.length === 1 && selectedSubscriptions[0] === item.id
    );
    const interfaceId: InterfaceChoiceId = onlySelection
      ? CAPABILITY_MATRIX[onlySelection.job][activeTier].interfaceId
      : selectedSubscriptions.includes('notebook')
      ? 'anythingllm'
      : selectedSubscriptions.includes('cursor') && !selectedSubscriptions.includes('chatgpt')
      ? 'opencode'
      : 'lm-studio';
    loadStackIntoCart(selectedStack, interfaceId);
    setCartDrawerOpen(true);
  };

  return (
    <div className="editorial-hero-wash min-w-0">
      <div className="mx-auto w-full max-w-[1200px] min-w-0 space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:space-y-12 lg:px-8 lg:py-12">
        <AtlasHeroPlate
          patternId="blueprint-grid"
          variant="guides"
          eyebrow={
            <span className="inline-flex items-center gap-2">
              <ScanLine size={14} aria-hidden="true" />
              Blueprints
            </span>
          }
          title="What runs on your machine."
          rightSlot={
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="m-0 truncate text-sm font-semibold text-[var(--text-primary)]" title={hardware.name}>
                  {hardware.shortName}
                </p>
                <p className="m-0 mt-1 text-[11px] text-[var(--forest)]">
                  {detectedTierMeta.shortName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHardwareModalOpen(true)}
                className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-strong)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--ochre)] hover:text-[var(--ochre)]"
              >
                Switch
                <ArrowRight size={12} aria-hidden="true" />
              </button>
            </div>
          }
          stats={[
            { value: '24', label: 'Capability cells' },
            { value: '6', label: 'Subscription switches' },
            { value: '21', label: 'Interface routes' },
          ]}
        />

        <section aria-labelledby="capability-matrix-title" className="min-w-0 space-y-6">
          <div id="capability-matrix-title">
            <SectionHeading
              index="01"
              eyebrow="Capability matrix"
              title="Hardware × Capability"
              description=""
              Icon={Gauge}
            />
          </div>

          <div className="thin-scrollbar -mx-1 flex min-w-0 gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Preview hardware tier">
            {HARDWARE_TIERS.map((tier) => {
              const selected = activeTier === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    setActiveTierOverride((current) =>
                      current === tier.id || tier.id === detectedTier ? null : tier.id
                    )
                  }
                  className={`inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer sm:min-h-[32px] ${
                    selected
                      ? 'border-[var(--signal)] bg-[var(--signal)]/10 text-[var(--signal)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {tier.name}
                  {tier.id === detectedTier ? (
                    <span className="rounded-full bg-[var(--forest)]/10 px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--forest)]">
                      Your tier
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="editorial-card min-w-0 overflow-hidden rounded-2xl">
            <div
              className="thin-scrollbar min-w-0 overflow-x-auto focus-visible:outline-2 focus-visible:outline-[var(--link-wiki)]"
              tabIndex={0}
              aria-label="Hardware capability matrix table"
            >
              <table className="w-full min-w-[920px] table-fixed border-collapse text-left">
                <caption className="sr-only">
                  Hardware capability matrix. Select a model cell to load its stack into your cart.
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="w-[164px] border-b border-r border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 align-bottom">
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                        Practical job
                      </span>
                    </th>
                    {HARDWARE_TIERS.map((tier) => {
                      const active = tier.id === detectedTier;
                      return (
                        <th
                          key={tier.id}
                          scope="col"
                          className={`border-b border-r border-[var(--border-hairline)] p-4 align-top last:border-r-0 ${active ? 'bg-[var(--signal)]/[0.08]' : 'bg-[var(--bg-subtle)]'}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="block text-xs font-semibold leading-snug text-[var(--text-primary)]">
                                {tier.name}
                              </span>
                            </div>
                            {tier.id === detectedTier ? (
                              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--signal)] shadow-[0_0_0_4px_var(--signal)]/10" title="Your detected tier" />
                            ) : null}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {MATRIX_JOBS.map(({ id: jobId, label, Icon }) => (
                    <tr key={jobId}>
                      <th scope="row" className="border-b border-r border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 align-middle last:border-b-0">
                        <span className="flex items-center gap-3 text-xs font-semibold text-[var(--text-primary)]">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--forest)]">
                            <Icon size={14} aria-hidden="true" />
                          </span>
                          {label}
                        </span>
                      </th>
                      {HARDWARE_TIERS.map((tier) => {
                        const cell = CAPABILITY_MATRIX[jobId][tier.id];
                        const active = tier.id === detectedTier;
                        const loaded =
                          cell.stack.length > 0 && cell.stack.every((slug) => cartModelSlugs.includes(slug));
                        return (
                          <td
                            key={tier.id}
                            className={`border-b border-r border-[var(--border-hairline)] p-2 last:border-r-0 ${active ? 'bg-[var(--signal)]/[0.035]' : 'bg-[var(--bg-surface)]'}`}
                          >
                            <button
                              type="button"
                              onClick={() => loadCell(jobId, tier.id)}
                              className="group flex min-h-[116px] w-full flex-col items-start justify-between rounded-lg border border-transparent p-3 text-left transition-colors hover:border-[var(--signal)]/40 hover:bg-[var(--signal)]/[0.055] cursor-pointer"
                              aria-label={`Load ${cell.model} for ${label} on ${tier.name}`}
                            >
                              <span className="block text-xs font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--signal)]">
                                {cell.model}
                              </span>
                              <span className="mt-2 block text-[11px] leading-snug tabular-nums text-[var(--text-muted)]">
                                {cell.speed}
                              </span>
                              <span
                                className={`mt-2 inline-flex items-center gap-1 rounded-full border px-2 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors ${
                                  loaded
                                    ? 'border-[var(--forest)]/40 bg-[var(--forest)]/10 text-[var(--forest)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] group-hover:border-[var(--signal)]/50 group-hover:text-[var(--signal)]'
                                }`}
                              >
                                {loaded ? <Check size={10} aria-hidden="true" /> : <Plus size={10} aria-hidden="true" />}
                                {loaded ? 'In Stack' : 'Load'}
                              </span>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section aria-labelledby="subscription-switcher-title" className="min-w-0 space-y-6">
          <div id="subscription-switcher-title">
            <SectionHeading
              index="02"
              eyebrow="Subscriptions"
              title="Replace Paid Tools"
              description=""
              Icon={WalletCards}
            />
          </div>

          <div className="dark relative overflow-hidden rounded-2xl border border-[#35322c] bg-[#161512] p-4 sm:p-6">
            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="grid min-w-0 flex-1 grid-cols-3 gap-3">
                <div className="min-w-0 border-r border-[var(--border-hairline)] pr-3">
                  <p className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">Monthly saved</p>
                  <p className="m-0 mt-1 font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)] sm:text-3xl" aria-live="polite">
                    ${monthlySavings}
                  </p>
                </div>
                <div className="min-w-0 border-r border-[var(--border-hairline)] px-1 sm:px-3">
                  <p className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">Yearly saved</p>
                  <p className="m-0 mt-1 font-mono text-2xl font-semibold tabular-nums text-[var(--ochre)] sm:text-3xl">
                    ${monthlySavings * 12}
                  </p>
                </div>
                <div className="min-w-0 pl-1 sm:pl-3">
                  <p className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">Local stack</p>
                  <p className="m-0 mt-1 font-mono text-2xl font-semibold tabular-nums text-[var(--forest)] sm:text-3xl">$0</p>
                </div>
              </div>
              <button
                type="button"
                disabled={selectedStack.length === 0}
                onClick={loadSubscriptionStack}
                className="ow-btn-primary inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-full px-6 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer lg:w-auto sm:min-h-[40px]"
              >
                <Layers size={14} aria-hidden="true" />
                Load My $0 Local Stack
                {selectedStack.length > 0 ? (
                  <span className="rounded-full bg-white/15 px-2 py-0.5 font-mono text-[11px] tabular-nums">
                    {selectedStack.length}
                  </span>
                ) : null}
              </button>
            </div>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 lg:gap-6">
            {SUBSCRIPTIONS.map(({ id, name, monthly, job, Icon }) => {
              const selected = selectedSubscriptions.includes(id);
              const replacement = CAPABILITY_MATRIX[job][activeTier];
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleSubscription(id)}
                  className={`group flex min-w-0 flex-col rounded-2xl border p-4 text-left transition-all cursor-pointer sm:p-6 ${
                    selected
                      ? 'border-[var(--signal)] bg-[var(--signal)]/[0.045] shadow-[inset_0_0_0_1px_var(--signal)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span className="flex w-full items-start justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-3">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${selected ? 'border-[var(--signal)]/30 bg-[var(--signal)]/10 text-[var(--signal)]' : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]'}`}>
                        <Icon size={16} aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-[var(--text-primary)]">{name}</span>
                        <span className="mt-1 block font-mono text-[11px] tabular-nums text-[var(--text-muted)]">${monthly}/mo</span>
                      </span>
                    </span>
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${selected ? 'ow-btn-primary border-transparent' : 'border-[var(--border-strong)] text-transparent'}`}>
                      <Check size={12} strokeWidth={3} aria-hidden="true" />
                    </span>
                  </span>
                  <span className="my-4 block h-px w-full bg-[var(--border-hairline)]" />
                  <span className="block font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--forest)]">
                    $0 local replacement
                  </span>
                  <span className="mt-1 block text-xs font-semibold leading-relaxed text-[var(--text-primary)]">
                    {replacement.model}
                  </span>
                  <span className="mt-2 block text-xs leading-relaxed tabular-nums text-[var(--text-secondary)]">
                    {INTERFACE_LABELS[replacement.interfaceId]} · {replacement.speed}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="m-0 text-center font-mono text-[11px] uppercase tracking-[0.08em] tabular-nums text-[var(--text-muted)]" role="status">
            {selectedSubscriptions.length === 0
              ? 'Select a subscription to build your replacement stack'
              : `${selectedSubscriptions.length} replacements · ${selectedStack.length} unique models · ${activeTierMeta.shortName}`}
          </p>
        </section>

        <section aria-labelledby="interface-picker-title" className="min-w-0 space-y-6">
          <div id="interface-picker-title">
            <SectionHeading
              index="03"
              eyebrow="Local interfaces and agents"
              title="Choose the Tool Around the Model"
              description="Four focused tracks. Compare fit, operating systems, license, and local connections without reading a manual first."
              Icon={Monitor}
            />
          </div>

          <div className="thin-scrollbar -mx-1 flex min-w-0 gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Interface tracks">
            {INTERFACE_TRACKS.map(({ id, label, Icon, tools }) => {
              const active = activeTrack === id;
              return (
                <button
                  key={id}
                  id={`interface-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`interface-panel-${id}`}
                  onClick={() => setActiveTrack(id)}
                  className={`inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-full border px-4 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon size={13} aria-hidden="true" />
                  {label}
                  <span className={`font-mono text-[11px] tabular-nums ${active ? 'opacity-70' : 'text-[var(--text-muted)]'}`}>{tools.length}</span>
                </button>
              );
            })}
          </div>

          <div
            id={`interface-panel-${activeTrack}`}
            role="tabpanel"
            aria-labelledby={`interface-tab-${activeTrack}`}
            className="min-w-0 space-y-4"
          >
            {activeTrack === 'code' ? (
              <div className="flex items-start gap-3 rounded-xl border border-[var(--ochre)]/30 bg-[var(--ochre)]/[0.07] px-4 py-3 text-xs leading-relaxed text-[var(--text-secondary)]" role="note">
                <TriangleAlert size={15} className="mt-0.5 shrink-0 text-[var(--ochre)]" aria-hidden="true" />
                <span><strong className="font-semibold text-[var(--text-primary)]">Roo Code</strong> shut down mid-2026. Choose a maintained agent below.</span>
              </div>
            ) : null}

            <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 lg:gap-6">
              {activeTools.tools.map((tool) => {
                const selected = tool.cartInterface !== undefined && cartInterface === tool.cartInterface;
                return (
                  <article key={tool.name} className="editorial-card editorial-card-interactive flex min-w-0 flex-col rounded-2xl p-4 sm:p-6">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="m-0 font-display text-base font-semibold leading-snug tracking-[-0.015em] text-[var(--text-primary)]">
                          {tool.name}
                        </h3>
                        {selected ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--forest)]/10 px-2 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--forest)]">
                            <Check size={10} aria-hidden="true" /> Active
                          </span>
                        ) : null}
                      </div>
                      <p className="m-0 mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                        <strong className="font-semibold text-[var(--text-primary)]">Best for:</strong> {tool.bestFor}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2" aria-label="License and supported operating systems">
                        <span
                          className={`rounded-lg border px-2 py-1 font-mono text-[11px] font-medium ${
                            tool.license.startsWith('Freeware')
                              ? 'border-[var(--ochre)]/30 bg-[var(--ochre)]/10 text-[var(--ochre)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {tool.license}
                        </span>
                        {tool.os.map((os) => (
                          <span
                            key={os}
                            className={`rounded-lg border px-2 py-1 font-mono text-[11px] ${hardware.os === os ? 'border-[var(--forest)]/30 bg-[var(--forest)]/10 text-[var(--forest)]' : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]'}`}
                          >
                            {os}
                          </span>
                        ))}
                      </div>
                      <div className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 px-3 py-3">
                        <span className="block font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">Connects to</span>
                        <span className="mt-1 block text-xs leading-relaxed text-[var(--text-primary)]">{tool.connects}</span>
                      </div>
                    </div>
                    <div className="mt-4 border-t border-[var(--border-hairline)] pt-3">
                      {tool.cartInterface ? (
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            setCartInterface(tool.cartInterface as InterfaceChoiceId);
                            setCartDrawerOpen(true);
                          }}
                          className={`inline-flex min-h-[36px] w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            selected
                              ? 'border-[var(--forest)]/35 bg-[var(--forest)]/10 text-[var(--forest)]'
                              : 'border-[var(--border-strong)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--signal)] hover:text-[var(--signal)]'
                          }`}
                        >
                          {selected ? <Check size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
                          {selected ? 'Selected in Cart' : 'Select in Cart'}
                        </button>
                      ) : (
                        <a
                          href={tool.href}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[36px] w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] no-underline transition-colors hover:border-[var(--signal)] hover:text-[var(--signal)]"
                        >
                          Official site
                          <ArrowUpRight size={13} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <details className="group editorial-card overflow-hidden rounded-2xl">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 text-left [&::-webkit-details-marker]:hidden sm:px-6">
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--forest)]">
                <BookOpen size={16} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[var(--text-primary)]">Deep Technical Handbooks &amp; Glossary</span>
                <span className="mt-1 block text-xs tabular-nums text-[var(--text-muted)]">{ALL_GUIDES.length} technical references · {GLOSSARY_ENTRIES.length} glossary terms</span>
              </span>
            </span>
            <ChevronDown size={16} className="shrink-0 text-[var(--text-muted)] transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 p-4 sm:p-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {ALL_GUIDES.map((guide) => {
                const plate = GUIDE_COVER_PLATES[guide.slug];
                return (
                  <a
                    key={guide.slug}
                    href={`#/guide/${guide.slug}`}
                    className="group/link flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] no-underline transition-colors hover:border-[var(--signal)]/45"
                  >
                    {plate ? (
                      <img
                        src={plate.src}
                        alt={plate.alt}
                        width={1440}
                        height={810}
                        loading="lazy"
                        decoding="async"
                        className="block aspect-video w-full object-cover border-b border-[var(--border-hairline)]"
                      />
                    ) : null}
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4 py-3">
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-[var(--text-primary)] group-hover/link:text-[var(--signal)]">{guide.title}</span>
                        <span className="mt-1 block truncate font-mono text-[11px] uppercase tracking-[0.08em] tabular-nums text-[var(--text-muted)]">{guide.category} · {guide.readingTimeMin} min</span>
                      </span>
                      <ArrowRight size={13} className="shrink-0 text-[var(--text-muted)] group-hover/link:text-[var(--signal)]" aria-hidden="true" />
                    </div>
                  </a>
                );
              })}
            </div>
            <a href="#/glossary" className="mt-3 flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-xs font-semibold text-[var(--text-primary)] no-underline transition-colors hover:border-[var(--forest)]/45 hover:text-[var(--forest)]">
              <span className="inline-flex items-center gap-2"><BookA size={14} aria-hidden="true" />Open the Glossary</span>
              <span className="font-mono text-[11px] font-normal tabular-nums text-[var(--text-muted)]">{GLOSSARY_ENTRIES.length} terms</span>
            </a>
          </div>
        </details>
      </div>
    </div>
  );
}
