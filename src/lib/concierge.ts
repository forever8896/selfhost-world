import type {
  HardwareProfile,
  ModelPairingResult,
  PairingPreferences,
} from '../types/hardware';
import type { ModelEntry } from '../types/model';
import type { GuideEntry } from '../types/guide';
import type { PlaybookEntry } from '../types/playbook';
import { GLOSSARY_ENTRIES, type GlossaryEntry } from '../data/glossary';
import { PLAYBOOKS } from '../data/playbooks';
import { ALL_MODELS, getModelBySlug } from '../data/models';
import { ALL_GUIDES, getGuideBySlug } from '../data/guides';
import { getPresetById } from './hardwarePresets';
import { evaluateModelPairing } from './pairing';
import { getOneLineRunCommand } from './plainEnglish';
import { searchModels } from './search';

export const LOCAL_WEBGPU_MODEL_ID = 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC';

export interface ConciergeRecommendation {
  answer: string;
  playbooks: PlaybookEntry[];
  models: Array<{ model: ModelEntry; pairing: ModelPairingResult }>;
  guides: GuideEntry[];
  glossaryTerms?: GlossaryEntry[];
  detectedHardware?: HardwareProfile;
  followUpChips: string[];
  mode?: 'instant' | 'webgpu-llm';
}

type IntentId =
  | 'transcribe'
  | 'dictation'
  | 'tts'
  | 'rag-pdf'
  | 'coding'
  | 'vision'
  | 'image-gen'
  | 'video'
  | 'chat'
  | 'beginner';

interface IntentRule {
  id: IntentId;
  keywords: string[];
  strongKeywords: string[];
  preferredPlaybookSlugs: string[];
  preferredModelSlugs: string[];
  preferredGuideSlugs: string[];
  followUps: string[];
}

const INTENT_RULES: IntentRule[] = [
  {
    id: 'dictation',
    keywords: ['dictate', 'dictation', 'voice typing', 'talk to type', 'hands free', 'hands-free', 'speech to text', 'speech-to-text'],
    strongKeywords: ['wispr', 'wispr flow', 'superwhisper', 'dictate', 'dictation', 'voice typing'],
    preferredPlaybookSlugs: ['offline-voice-dictation', 'offline-meeting-transcripts'],
    preferredModelSlugs: ['whisper-large-v3-turbo', 'whisper-large-v3'],
    preferredGuideSlugs: ['choosing-a-runtime'],
    followUps: [
      'Transcribe meetings offline',
      'Turn PDFs into an audiobook',
      'What runs on an 8 GB laptop?',
    ],
  },
  {
    id: 'transcribe',
    keywords: ['transcribe', 'transcription', 'transcript', 'meeting', 'meetings', 'lecture', 'lectures', 'podcast', 'podcasts', 'whisper', 'audio to text', 'audio-to-text', 'subtitle', 'subtitles', 'srt', 'voice memo', 'recording'],
    strongKeywords: ['otter', 'otter.ai', 'rev.com', 'descript', 'whisper', 'transcribe', 'transcription', 'transcript', 'subtitles'],
    preferredPlaybookSlugs: ['offline-meeting-transcripts', 'offline-voice-dictation'],
    preferredModelSlugs: ['whisper-large-v3-turbo', 'whisper-large-v3'],
    preferredGuideSlugs: ['choosing-a-runtime'],
    followUps: [
      'Dictate text anywhere with my voice',
      'Chat with my meeting transcripts offline',
      'Turn articles into audio for $0',
    ],
  },
  {
    id: 'tts',
    keywords: ['tts', 'text to speech', 'text-to-speech', 'audiobook', 'audiobooks', 'read aloud', 'narration', 'voiceover', 'voice over', 'epub', 'kokoro', 'chatterbox', 'orpheus', 'speech', 'aloud'],
    strongKeywords: ['elevenlabs', 'eleven labs', 'speechify', 'kokoro', 'audiobook', 'audiobooks', 'read aloud', 'tts', 'text to speech', 'text-to-speech'],
    preferredPlaybookSlugs: ['natural-local-audiobooks'],
    preferredModelSlugs: ['kokoro-82m', 'chatterbox-tts', 'orpheus-3b-tts'],
    preferredGuideSlugs: ['choosing-a-runtime'],
    followUps: [
      'Transcribe meetings offline',
      'Chat with my private PDFs',
      'What runs on an 8 GB laptop?',
    ],
  },
  {
    id: 'rag-pdf',
    keywords: ['pdf', 'pdfs', 'tax', 'taxes', 'document', 'documents', 'notes', 'rag', 'private files', 'knowledge base', 'obsidian', 'contracts', 'contract', 'research papers', 'papers', 'search my files'],
    strongKeywords: ['notebooklm', 'chatpdf', 'pdf', 'pdfs', 'taxes', 'tax', 'rag', 'private files'],
    preferredPlaybookSlugs: ['private-pdf-chat', 'private-everyday-chatgpt'],
    preferredModelSlugs: ['nomic-embed-text-v1-5', 'bge-m3', 'qwen3-8b', 'qwen3-4b', 'gemma-3-12b'],
    preferredGuideSlugs: ['local-rag-and-privacy', 'choosing-a-runtime'],
    followUps: [
      'Turn PDFs into an audiobook',
      'Scan screenshots and receipts offline',
      'Best private ChatGPT alternative for my device',
    ],
  },
  {
    id: 'coding',
    keywords: ['code', 'coding', 'programming', 'developer', 'python', 'typescript', 'javascript', 'rust', 'vs code', 'vscode', 'ide', 'autocomplete', 'refactor', 'debug', 'devstral', 'codestral', 'agentic'],
    strongKeywords: ['cursor', 'copilot', 'github copilot', 'code', 'coding', 'devstral', 'codestral', 'autocomplete', 'vscode'],
    preferredPlaybookSlugs: ['offline-coding-copilot', 'private-everyday-chatgpt'],
    preferredModelSlugs: ['qwen2-5-coder-32b', 'qwen3-coder-30b-a3b', 'devstral-small-24b', 'qwen2-5-coder-14b', 'qwen2-5-coder-7b', 'deepseek-coder-v2-lite'],
    preferredGuideSlugs: ['local-coding-agents', 'choosing-a-runtime'],
    followUps: [
      'What coding model fits an RTX 4090?',
      'Chat with my project docs offline',
      'Compare top coding models side by side',
    ],
  },
  {
    id: 'vision',
    keywords: ['screenshot', 'screenshots', 'receipt', 'receipts', 'ocr', 'photo', 'photos', 'chart', 'charts', 'diagram', 'diagrams', 'scan', 'invoice', 'invoices', 'vision', 'describe image', 'read image'],
    strongKeywords: ['ocr', 'screenshot', 'screenshots', 'receipt', 'receipts', 'invoice', 'invoices', 'vision'],
    preferredPlaybookSlugs: ['scan-screenshots-and-receipts', 'private-pdf-chat'],
    preferredModelSlugs: ['qwen2-5-vl-72b', 'internvl3-14b', 'pixtral-12b', 'llama-3-2-11b-vision', 'qwen2-5-vl-7b', 'gemma-3-4b'],
    preferredGuideSlugs: ['choosing-a-runtime', 'local-rag-and-privacy'],
    followUps: [
      'Chat with my private PDFs',
      'Generate images locally instead of Midjourney',
      'Transcribe my meetings offline',
    ],
  },
  {
    id: 'image-gen',
    keywords: ['generate image', 'make image', 'create image', 'image gen', 'text to image', 'art', 'draw', 'thumbnail', 'thumbnails', 'logo', 'poster', 'photorealistic', 'picture', 'pictures', 'flux', 'sdxl'],
    strongKeywords: ['midjourney', 'flux', 'stable diffusion', 'sdxl', 'generate image', 'make image', 'text to image', 'dall-e', 'dalle'],
    preferredPlaybookSlugs: ['unlimited-local-images'],
    preferredModelSlugs: ['flux-1-dev', 'flux-1-kontext-dev', 'flux-1-schnell', 'sd-3-5-large', 'sdxl-1-0'],
    preferredGuideSlugs: ['choosing-a-runtime', 'multi-gpu-and-offloading'],
    followUps: [
      'Scan screenshots and receipts offline',
      'Can I generate AI videos on my device?',
      'What runs on an RTX 4090?',
    ],
  },
  {
    id: 'video',
    keywords: ['video', 'videos', 'animate', 'animation', 'clip', 'clips', 'movie', 'text to video', 'image to video', 'wan', 'hunyuan', 'ltx'],
    strongKeywords: ['sora', 'runway', 'kling', 'video', 'text to video', 'image to video', 'hunyuan', 'wan 2.1'],
    preferredPlaybookSlugs: ['unlimited-local-images'],
    preferredModelSlugs: ['wan-2-1-14b', 'hunyuan-video-13b', 'wan-2-1-1-3b', 'ltx-video-2b'],
    preferredGuideSlugs: ['multi-gpu-and-offloading', 'choosing-a-runtime'],
    followUps: [
      'Generate images locally instead of Midjourney',
      'What runs on an RTX 4090?',
      'Transcribe audio from video files offline',
    ],
  },
  {
    id: 'chat',
    keywords: ['chatgpt', 'claude', 'assistant', 'writing', 'write', 'email', 'emails', 'summarize', 'summary', 'summarizing', 'essay', 'travel', 'airplane', 'chatbot', 'chat', 'brainstorm', 'daily'],
    strongKeywords: ['chatgpt', 'chat gpt', 'claude', 'assistant', 'airplane', 'offline chat'],
    preferredPlaybookSlugs: ['private-everyday-chatgpt', 'private-pdf-chat'],
    preferredModelSlugs: ['llama-3-3-70b', 'qwen3-32b', 'qwen3-30b-a3b', 'gemma-3-12b', 'qwen3-8b', 'qwen3-4b', 'qwen3-1-7b'],
    preferredGuideSlugs: ['choosing-a-runtime', 'quantization-explained'],
    followUps: [
      'Chat with my private PDFs',
      'Replace GitHub Copilot offline',
      'What runs on an 8 GB laptop?',
    ],
  },
  {
    id: 'beginner',
    keywords: ['beginner', 'noob', 'newbie', 'start', 'getting started', 'first time', 'cheap', 'old laptop', 'no gpu', 'cpu only', 'what can my', 'what runs', 'recommend', 'help', 'easy', '8gb', '8 gb', 'simple'],
    strongKeywords: ['what can my', 'what runs on', 'beginner', 'noob', 'newbie', 'where do i start', 'getting started'],
    preferredPlaybookSlugs: ['offline-meeting-transcripts', 'natural-local-audiobooks', 'private-pdf-chat', 'private-everyday-chatgpt'],
    preferredModelSlugs: ['whisper-large-v3-turbo', 'kokoro-82m', 'qwen3-4b', 'qwen3-8b', 'gemma-3-4b'],
    preferredGuideSlugs: ['choosing-a-runtime', 'quantization-explained'],
    followUps: [
      'Transcribe meetings offline',
      'Turn PDFs into an audiobook',
      'Replace ChatGPT on a 16 GB MacBook',
    ],
  },
];

const HARDWARE_PATTERNS: Array<{ presetId: string; patterns: RegExp[] }> = [
  { presetId: 'nvidia-2x-3090-48gb', patterns: [/\b(dual|2x|2×|two)\s*(rtx\s*)?3090\b/i, /\b48\s*gb\s*3090\b/i] },
  { presetId: 'nvidia-2x-4090-48gb', patterns: [/\b(dual|2x|2×|two)\s*(rtx\s*)?4090\b/i] },
  { presetId: 'nvidia-rtx-5090-32gb', patterns: [/\b5090\b/i] },
  { presetId: 'nvidia-rtx-4090-24gb', patterns: [/\b4090\b/i] },
  { presetId: 'nvidia-rtx-3090-24gb', patterns: [/\b3090\b/i] },
  { presetId: 'nvidia-rtx-4060ti-16gb', patterns: [/\b4060\s*ti\b/i, /\b4070\s*ti\b/i, /\b16\s*gb\s*(nvidia|rtx|gpu|vram)\b/i] },
  { presetId: 'nvidia-rtx-3060-12gb', patterns: [/\b3060\b/i, /\b12\s*gb\s*(nvidia|rtx|gpu|vram)\b/i] },
  { presetId: 'nvidia-h100-80gb', patterns: [/\bh100\b/i, /\ba100\b/i, /\b80\s*gb\s*(gpu|vram|hbm)\b/i] },
  { presetId: 'apple-m3-ultra-512gb', patterns: [/\b512\s*gb\b/i, /\bm3\s*ultra\b/i] },
  { presetId: 'apple-m2-ultra-192gb', patterns: [/\b192\s*gb\b/i, /\bm2\s*ultra\b/i] },
  { presetId: 'apple-m4-max-128gb', patterns: [/\b128\s*gb\s*(mac|studio|m4|apple|ram|unified)\b/i, /\bm4\s*max\b/i] },
  { presetId: 'apple-m3-max-64gb', patterns: [/\b64\s*gb\s*(mac|macbook|studio|m3|m4|apple)\b/i, /\bm3\s*max\b/i] },
  { presetId: 'apple-m4-pro-48gb', patterns: [/\b48\s*gb\s*(mac|macbook|m4|apple)\b/i] },
  { presetId: 'apple-m3-pro-36gb', patterns: [/\b36\s*gb\s*(mac|macbook|m3|m4|apple)\b/i, /\bm3\s*pro\b/i] },
  { presetId: 'apple-m4-pro-24gb', patterns: [/\b24\s*gb\s*(mac|macbook|m4|apple)\b/i, /\bm4\s*pro\b/i] },
  { presetId: 'apple-m1-8gb', patterns: [/\b8\s*gb\s*(mac|macbook|m1|m2|apple)\b/i, /\b(m1|m2)\s*air\b/i, /\bmacbook\s*air\b/i] },
  { presetId: 'apple-m2-16gb', patterns: [/\b16\s*gb\s*(mac|macbook|m2|m3|m4|apple)\b/i, /\bmacbook\s*pro\b/i, /\bmacbook\b/i, /\b(m2|m3|m4)\s*mac\b/i] },
  { presetId: 'amd-strix-halo-128gb', patterns: [/\bstrix\s*halo\b/i, /\bryzen\s*ai\s*max\b/i] },
  { presetId: 'amd-rx-7900-xtx-24gb', patterns: [/\b7900\s*xtx\b/i, /\brocm\b/i, /\bamd\s*(gpu|card|rx)\b/i] },
  { presetId: 'cpu-workstation-64gb', patterns: [/\b64\s*gb\s*(cpu|ddr5|ram\s*only)\b/i, /\bcpu\s*server\b/i] },
  { presetId: 'cpu-laptop-16gb', patterns: [/\bno\s*gpu\b/i, /\bwithout\s*(a\s*)?gpu\b/i, /\bcpu[\s-]*only\b/i, /\bold\s*laptop\b/i, /\bregular\s*laptop\b/i, /\bcheap\s*laptop\b/i, /\bintegrated\s*graphics\b/i, /\b8\s*gb\s*laptop\b/i] },
];

function extractHardwareFromQuery(query: string): HardwareProfile | undefined {
  for (const rule of HARDWARE_PATTERNS) {
    if (rule.patterns.some((rx) => rx.test(query))) {
      return getPresetById(rule.presetId);
    }
  }
  return undefined;
}

function detectIntent(query: string): { rule: IntentRule; score: number } {
  const lower = query.toLowerCase();
  let bestRule = INTENT_RULES[INTENT_RULES.length - 1]; // beginner fallback
  let bestScore = 0;

  for (const rule of INTENT_RULES) {
    let score = 0;
    for (const strong of rule.strongKeywords) {
      if (lower.includes(strong)) score += 6;
    }
    for (const kw of rule.keywords) {
      if (lower.includes(kw)) score += 2;
    }
    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  return { rule: bestRule, score: bestScore };
}

function selectPlaybooks(
  rule: IntentRule,
  query: string
): PlaybookEntry[] {
  const picked: PlaybookEntry[] = [];
  const seen = new Set<string>();
  const add = (pb?: PlaybookEntry) => {
    if (!pb || seen.has(pb.slug)) return;
    seen.add(pb.slug);
    picked.push(pb);
  };

  for (const slug of rule.preferredPlaybookSlugs) {
    add(PLAYBOOKS.find((p) => p.slug === slug));
  }

  // Also match any playbook whose tags, title, or replaced tools hit the query tokens
  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  if (tokens.length > 0) {
    const scored = PLAYBOOKS.map((pb) => {
      const hay = `${pb.title} ${pb.shortTitle} ${pb.hook} ${pb.replacesTools.join(' ')} ${pb.tags.join(' ')}`.toLowerCase();
      let hits = 0;
      for (const t of tokens) {
        if (hay.includes(t)) hits += 1;
      }
      return { pb, hits };
    })
      .filter((x) => x.hits > 0)
      .sort((a, b) => b.hits - a.hits);
    for (const x of scored) add(x.pb);
  }

  // Ensure beginner-friendly fallbacks are always available when fewer than 2 matched
  if (picked.length < 2) {
    for (const pb of PLAYBOOKS) {
      if (pb.runsOnAlmostAnything) add(pb);
      if (picked.length >= 2) break;
    }
  }
  if (picked.length === 0) {
    for (const pb of PLAYBOOKS.slice(0, 2)) add(pb);
  }

  return picked.slice(0, 2);
}

function selectModels(
  rule: IntentRule,
  query: string,
  hardware: HardwareProfile,
  prefs: PairingPreferences
): Array<{ model: ModelEntry; pairing: ModelPairingResult }> {
  const candidates: ModelEntry[] = [];
  const seen = new Set<string>();
  const add = (m?: ModelEntry) => {
    if (!m || seen.has(m.slug)) return;
    seen.add(m.slug);
    candidates.push(m);
  };

  for (const slug of rule.preferredModelSlugs) {
    add(getModelBySlug(slug));
  }

  // Add direct search hits if user named a specific model
  if (query.trim().length > 0) {
    for (const m of searchModels(ALL_MODELS, query).slice(0, 3)) {
      add(m);
    }
  }

  const evaluated = candidates.map((model) => ({
    model,
    pairing: evaluateModelPairing(model, hardware, prefs),
  }));

  // Prefer models that actually fit smoothly on this device while honoring intent priority order
  const rankStatus = (s: ModelPairingResult['bestStatus']): number => {
    if (s === 'runs-great') return 3;
    if (s === 'tight-fit') return 2;
    if (s === 'partial-offload') return 1;
    return 0;
  };

  const preferredOrder = new Map(rule.preferredModelSlugs.map((slug, idx) => [slug, idx]));
  evaluated.sort((a, b) => {
    const aGreat = rankStatus(a.pairing.bestStatus) >= 2 ? 1 : 0;
    const bGreat = rankStatus(b.pairing.bestStatus) >= 2 ? 1 : 0;
    if (aGreat !== bGreat) return bGreat - aGreat;

    const aOrder = preferredOrder.get(a.model.slug) ?? 99;
    const bOrder = preferredOrder.get(b.model.slug) ?? 99;
    if (aOrder !== bOrder) return aOrder - bOrder;

    return b.pairing.fitScore - a.pairing.fitScore;
  });

  // For video queries on modest hardware, still return top video pick honestly
  return evaluated.slice(0, 3);
}

function selectGuides(rule: IntentRule): GuideEntry[] {
  const picked: GuideEntry[] = [];
  const seen = new Set<string>();
  for (const slug of rule.preferredGuideSlugs) {
    const g = getGuideBySlug(slug);
    if (g && !seen.has(g.slug)) {
      seen.add(g.slug);
      picked.push(g);
    }
  }
  if (picked.length === 0 && ALL_GUIDES[0]) {
    picked.push(ALL_GUIDES[0]);
  }
  return picked.slice(0, 2);
}

function findMatchingGlossaryTerms(query: string): GlossaryEntry[] {
  const lower = query.toLowerCase();
  if (!lower.trim()) return [];
  const matches = GLOSSARY_ENTRIES.filter((entry) => {
    const key = entry.term.toLowerCase().split('(')[0].trim();
    return lower.includes(entry.slug.replace(/-/g, ' ')) || (key.length >= 3 && lower.includes(key));
  });
  return matches.slice(0, 3);
}

function buildFriendlyAnswer(
  intent: IntentId,
  hasStrongIntent: boolean,
  hardware: HardwareProfile,
  topModels: Array<{ model: ModelEntry; pairing: ModelPairingResult }>,
  detectedHardware?: HardwareProfile
): string {
  const deviceLabel = detectedHardware ? detectedHardware.shortName : hardware.shortName;
  const top = topModels[0];
  const topName = top?.model.name ?? 'a compact open-weights model';
  const fitsWell =
    top && (top.pairing.bestStatus === 'runs-great' || top.pairing.bestStatus === 'tight-fit');

  if (!hasStrongIntent) {
    return `Start with the easiest offline wins for your ${deviceLabel}: transcription, natural voice reading, and private chat all run smoothly without complicated setup. Pick a starter playbook below or tap a follow-up question to narrow it down.`;
  }

  switch (intent) {
    case 'transcribe':
      return `For private, offline meeting and lecture transcription on your ${deviceLabel}, ${topName} is the clear winner—it replaces Otter.ai and runs completely without internet. Start with the free drag-and-drop app below to get transcripts in minutes.`;
    case 'dictation':
      return `You can replace paid voice-typing apps on your ${deviceLabel} with ${topName} running locally for zero monthly cost. It handles fast, private dictation right on your device so your voice never touches the cloud.`;
    case 'tts':
      return `To turn articles, PDFs, or books into natural audio on your ${deviceLabel}, ${topName} sounds remarkably human and runs easily with a tiny download. Follow the playbook below to replace ElevenLabs or Speechify for free.`;
    case 'rag-pdf':
      return `You can chat with your PDFs, tax files, and private notes completely offline on your ${deviceLabel}—nothing gets uploaded to a cloud server. Start with the matched local assistant and lightweight search model below.`;
    case 'coding':
      return fitsWell
        ? `On your ${deviceLabel}, ${topName} is our top coding match for fast autocomplete, explanations, and refactoring without paying for cloud seats. Copy the one-line command below to try it locally right away.`
        : `Larger coding models need extra memory on a ${deviceLabel}, so ${topName} is your most practical local starting point. Follow the coding guide below for lightweight editor setup tips.`;
    case 'vision':
      return fitsWell
        ? `Your ${deviceLabel} can read receipts, charts, screenshots, and scanned pages offline using ${topName}. Click into the model card below for a single copy-paste launch command.`
        : `Reading screenshots and charts works best with a smaller vision pick on your ${deviceLabel}. Check ${topName} below for the cleanest local setup that avoids running out of memory.`;
    case 'image-gen':
      return fitsWell
        ? `You can generate unlimited images locally on your ${deviceLabel} with ${topName}—no monthly credits or waiting in queues. Open the playbook below for the easiest setup path.`
        : `High-end image generators are memory-hungry on a ${deviceLabel}, so consider ${topName} as your best local starting option or check our hardware guide for comfortable GPU tiers.`;
    case 'video': {
      const targetHw = detectedHardware ?? hardware;
      const strongVideoGpu =
        fitsWell &&
        targetHw.backend !== 'cpu' &&
        targetHw.memoryBandwidthGBs >= 500 &&
        top?.pairing.bestStatus === 'runs-great';
      return strongVideoGpu
        ? `Your ${deviceLabel} has enough muscle to try local AI video generation with ${topName}. Expect clips to take a couple of minutes per render, with zero cloud watermarks or credit caps.`
        : `AI video generation is very demanding and needs a high-memory desktop GPU—on a ${deviceLabel}, ${topName} will be slow or require heavy offloading. For snappy everyday creativity, local image generation is a smoother starting point.`;
    }
    case 'chat':
      return fitsWell
        ? `For a private everyday ChatGPT replacement on your ${deviceLabel}, ${topName} gives you fast, helpful writing, summaries, and Q&A completely offline. Copy the command below to launch it in seconds.`
        : `To keep chats snappy on your ${deviceLabel}, ${topName} is the lightest reliable assistant to start with. Check the playbook below for the simplest point-and-click setup.`;
    case 'beginner':
      return `On your ${deviceLabel}, the easiest wins are offline transcription, natural read-aloud audio, and a compact local assistant—no technical background needed. Pick any starter playbook below to replace paid subscriptions in a few minutes.`;
  }
}

export function routeUserQuery(
  query: string,
  hardware: HardwareProfile,
  prefs: PairingPreferences
): ConciergeRecommendation {
  const trimmed = query.trim();
  const detectedHardware = trimmed ? extractHardwareFromQuery(trimmed) : undefined;
  const evalHardware = detectedHardware ?? hardware;
  const { rule, score } = trimmed
    ? detectIntent(trimmed)
    : { rule: INTENT_RULES[INTENT_RULES.length - 1], score: 0 };

  const hasStrongIntent = trimmed.length > 0 && score >= 2;
  const effectiveRule = hasStrongIntent
    ? rule
    : INTENT_RULES[INTENT_RULES.length - 1];

  const playbooks = selectPlaybooks(effectiveRule, trimmed);
  const models = selectModels(effectiveRule, trimmed, evalHardware, prefs);
  const guides = selectGuides(effectiveRule);
  const glossaryTerms = findMatchingGlossaryTerms(trimmed);
  const answer = buildFriendlyAnswer(
    effectiveRule.id,
    hasStrongIntent,
    hardware,
    models,
    detectedHardware
  );

  return {
    answer,
    playbooks,
    models,
    guides,
    glossaryTerms: glossaryTerms.length > 0 ? glossaryTerms : undefined,
    detectedHardware,
    followUpChips: effectiveRule.followUps.slice(0, 3),
    mode: 'instant',
  };
}

export function isWebGpuAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

type WebLlmEngine = {
  chat: {
    completions: {
      create: (params: {
        messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
        stream: true;
        temperature?: number;
        max_tokens?: number;
      }) => Promise<AsyncIterable<{ choices: Array<{ delta?: { content?: string | null } }> }>>;
    };
  };
};

let engineSingleton: WebLlmEngine | null = null;
let enginePromise: Promise<WebLlmEngine> | null = null;

export function isInBrowserLlmReady(): boolean {
  return engineSingleton !== null;
}

export async function initInBrowserLlm(
  onProgress: (p: { progress: number; text: string }) => void
): Promise<void> {
  if (engineSingleton) {
    onProgress({ progress: 1, text: 'Ready on your GPU' });
    return;
  }

  if (!enginePromise) {
    enginePromise = (async () => {
      const webllm = await import('@mlc-ai/web-llm');
      const engine = await webllm.CreateMLCEngine(LOCAL_WEBGPU_MODEL_ID, {
        initProgressCallback: (report) => {
          onProgress({
            progress: typeof report.progress === 'number' ? report.progress : 0,
            text: report.text || 'Loading local model…',
          });
        },
      });
      engineSingleton = engine as unknown as WebLlmEngine;
      return engineSingleton;
    })().catch((err) => {
      enginePromise = null;
      throw err;
    });
  }

  await enginePromise;
}

export async function streamInBrowserLlmReply(
  query: string,
  route: ConciergeRecommendation,
  hw: HardwareProfile,
  onDelta: (fullText: string) => void
): Promise<string> {
  if (!engineSingleton) {
    throw new Error('In-browser LLM has not been initialized yet.');
  }

  const targetHw = route.detectedHardware ?? hw;
  const playbookLines = route.playbooks
    .map((p) => `- ${p.title} (replaces ${p.replacesTools.join(', ')})`)
    .join('\n');
  const modelLines = route.models
    .map(({ model, pairing }) => {
      const bestQuantObj =
        model.quants.find((q) => q.format === pairing.bestQuant.format) ?? model.quants[0];
      const cmd = getOneLineRunCommand(model, bestQuantObj, targetHw);
      return `- ${model.name} (fit: ${pairing.bestStatus}, run: ${cmd.command})`;
    })
    .join('\n');

  const systemPrompt = [
    'You are the friendly OpenWeights Wiki AI guide.',
    'Write a crisp, warm, plain-English answer in 2 to 3 short sentences.',
    'Do NOT use technical jargon like Q4_K_M or KV cache unless asked.',
    'ONLY recommend items listed below—never invent model names or commands.',
    `User device: ${targetHw.name}.`,
    playbookLines ? `Matched playbooks:\n${playbookLines}` : '',
    modelLines ? `Matched models:\n${modelLines}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const stream = await engineSingleton.chat.completions.create({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: query.trim() || 'What local AI tools should I start with?' },
    ],
    stream: true,
    temperature: 0.35,
    max_tokens: 160,
  });

  let fullText = '';
  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content ?? '';
    if (delta) {
      fullText += delta;
      onDelta(fullText);
    }
  }

  return fullText.trim() || route.answer;
}
