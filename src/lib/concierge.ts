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
import { getFriendlySpeedText, getOneLineRunCommand } from './plainEnglish';
import type { InterfaceChoiceId } from '../types/cart';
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
  /** Interface that best fits the resolved mix (Studio for multi-modal, OpenCode for coding, AnythingLLM for PDF vaults) */
  recommendedInterfaceId: InterfaceChoiceId;
  /** Plain-English app recommendation for the resolved mix */
  recommendedAppTip: AppTip;
  /** Extra companion apps per goal (e.g. Vibe for transcription, Cline for coding) */
  companionAppTips: AppTip[];
  /** Verified catalog slugs ready for loadStackIntoCart(stackModelSlugs, recommendedInterfaceId) */
  stackModelSlugs: string[];
  /** Which goal / Studio tab each stack model serves */
  stackRoles: StackModelRole[];
  /** Goals the router resolved from chips + free text */
  resolvedGoals: HybridGoalId[];
  /** Goals that were inferred from the free-text input (subset of resolvedGoals) */
  goalsFromText: HybridGoalId[];
  /** Honest plain-English speed feel on the evaluated computer */
  estimatedTimeFeel: string;
}

/* ------------------------------------------------------------------ */
/* Hybrid visual chips + free-text routing types                       */
/* ------------------------------------------------------------------ */

export type HybridGoalId = 'chat' | 'coding' | 'transcribe' | 'voice' | 'documents' | 'creative';

export type HybridInterfacePref =
  | 'auto'
  | 'lm-studio'
  | 'anythingllm'
  | 'open-webui'
  | 'opencode';

export interface AppTip {
  name: string;
  why: string;
  url?: string;
}

export interface StackModelRole {
  slug: string;
  goal: HybridGoalId;
  /** Plain-English role, e.g. "Chat tab", "Transcribe tab" */
  roleLabel: string;
}

export interface HybridGoalChip {
  id: HybridGoalId;
  label: string;
  description: string;
}

export interface HybridInterfaceChip {
  id: HybridInterfacePref;
  label: string;
  description: string;
}

export const HYBRID_GOAL_CHIPS: HybridGoalChip[] = [
  { id: 'chat', label: 'Private Chat', description: 'Private Chat & Writing' },
  { id: 'coding', label: 'Code in IDE/Terminal', description: 'Code & Repo Agent' },
  { id: 'transcribe', label: 'Transcribe Audio', description: 'Transcribe Meetings / Mic' },
  { id: 'voice', label: 'Natural Voice', description: 'Natural Voice / Read Aloud' },
  { id: 'documents', label: 'PDF & Docs', description: 'Chat with PDFs & OCR' },
  { id: 'creative', label: 'Images & Media', description: 'Images, Video & Music' },
];

export const HYBRID_INTERFACE_CHIPS: HybridInterfaceChip[] = [
  { id: 'auto', label: 'Best match', description: 'Let the router pick' },
  { id: 'lm-studio', label: 'LM Studio', description: 'Point-and-click desktop app' },
  { id: 'anythingllm', label: 'AnythingLLM', description: 'Desktop chat + PDF vault' },
  { id: 'open-webui', label: 'Open WebUI', description: 'Browser chat workspace' },
  { id: 'opencode', label: 'OpenCode', description: 'Terminal & IDE coding agent' },
];

export interface HybridIntentInput {
  selectedGoals?: HybridGoalId[];
  selectedInterface?: HybridInterfacePref;
  queryText?: string;
  hardware: HardwareProfile;
  prefs: PairingPreferences;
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

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const keywordRegexCache = new Map<string, RegExp>();

/** Word-boundary keyword match: "want" never matches "wan", "video" never matches "ide". */
function hasKeyword(lower: string, kw: string): boolean {
  let rx = keywordRegexCache.get(kw);
  if (!rx) {
    rx = new RegExp('(?<![a-z0-9])' + escapeRegex(kw) + '(?![a-z0-9])', 'i');
    keywordRegexCache.set(kw, rx);
  }
  return rx.test(lower);
}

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
    keywords: ['tts', 'text to speech', 'text-to-speech', 'audiobook', 'audiobooks', 'read aloud', 'narration', 'voiceover', 'voice over', 'epub', 'kokoro', 'chatterbox', 'orpheus', 'speech', 'aloud', 'clone', 'cloning', 'voice clone', 'voice cloning', 'my voice', 'custom voice'],
    strongKeywords: ['elevenlabs', 'eleven labs', 'speechify', 'kokoro', 'audiobook', 'audiobooks', 'read aloud', 'tts', 'text to speech', 'text-to-speech', 'clone my voice', 'voice clone', 'voice cloning'],
    preferredPlaybookSlugs: ['natural-local-audiobooks'],
    preferredModelSlugs: ['kokoro-82m', 'orpheus-3b-tts'],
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
    keywords: ['code', 'coding', 'programming', 'developer', 'python', 'typescript', 'javascript', 'rust', 'vs code', 'vscode', 'ide', 'autocomplete', 'refactor', 'debug', 'devstral', 'codestral', 'agentic', 'discord bot', 'telegram bot', 'slack bot', 'bot', 'web scraper', 'scraper', 'script', 'scripts', 'app', 'backend', 'frontend', 'api', 'website', 'git'],
    strongKeywords: ['discord bot', 'telegram bot', 'slack bot', 'web scraper', 'git clone', 'cursor', 'copilot', 'github copilot', 'code', 'coding', 'devstral', 'codestral', 'autocomplete', 'vscode'],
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
    keywords: ['screenshot', 'screenshots', 'receipt', 'receipts', 'ocr', 'photo', 'photos', 'picture', 'pictures', 'chart', 'charts', 'diagram', 'diagrams', 'scan', 'scanned', 'invoice', 'invoices', 'vision', 'describe image', 'read image', 'handwritten', 'handwriting', 'manga', 'comic', 'comics'],
    strongKeywords: ['ocr', 'screenshot', 'screenshots', 'receipt', 'receipts', 'invoice', 'invoices', 'vision', 'handwritten', 'handwriting', 'manga'],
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
    keywords: ['generate image', 'make image', 'create image', 'image gen', 'text to image', 'art', 'draw', 'thumbnail', 'thumbnails', 'logo', 'poster', 'photorealistic', 'make a picture', 'generate a picture', 'create a picture', 'flux', 'sdxl'],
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
    keywords: ['video', 'videos', 'animate', 'animation', 'animated', 'clip', 'clips', 'movie', 'text to video', 'image to video', 'wan', 'hunyuan', 'ltx'],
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
  { presetId: 'cpu-laptop-16gb', patterns: [/\bno\s*gpu\b/i, /\bwithout\s*(a\s*)?gpu\b/i, /\bcpu[\s-]*only\b/i, /\bintegrated\s*graphics\b/i, /\b8\s*gb\s*laptop\b/i] },
];

/**
 * Only an EXPLICIT chip / GPU / RAM spec may override the user's confirmed hardware.
 * Generic words like "laptop", "old laptop" or a bare "MacBook" never do.
 */
const EXPLICIT_HARDWARE_SPEC =
  /\b(m[1-5](\s*(pro|max|ultra))?|rtx|gtx|rx\s*\d{3,4}|radeon|arc|strix|ryzen\s*ai|rocm|h100|a100|[2-5][05-9]\d0|\d{1,3}\s*gb|cpu[\s-]*only|no\s*gpu|without\s*(a\s*)?gpu|integrated\s*graphics)\b/i;

function extractHardwareFromQuery(query: string): HardwareProfile | undefined {
  if (!EXPLICIT_HARDWARE_SPEC.test(query)) return undefined;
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
      if (hasKeyword(lower, strong)) score += 6;
    }
    for (const kw of rule.keywords) {
      if (hasKeyword(lower, kw)) score += 2;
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
  const cloneWanted = rule.id === 'tts' && CLONE_RX.test(query);
  const add = (m?: ModelEntry) => {
    // Retired models are never recommended; Kokoro cannot clone voices.
    if (!m || seen.has(m.slug) || Boolean(m.deprecatedNote)) return;
    if (cloneWanted && m.slug === 'kokoro-82m') return;
    seen.add(m.slug);
    candidates.push(m);
  };

  const preferredSlugs = cloneWanted ? cloneCandidates() : rule.preferredModelSlugs;
  for (const slug of preferredSlugs) {
    add(getModelBySlug(slug));
  }

  // Add direct search hits if user named a specific model
  if (query.trim().length > 0) {
    for (const m of searchModels(ALL_MODELS, query).slice(0, 3)) {
      add(m);
    }
  }

  // Modality-locked intents never drift to a different kind of model through search hits.
  const lockedModality: Partial<Record<IntentId, ModelEntry['modality']>> = {
    video: 'video',
    vision: 'vision',
    'image-gen': 'image',
    tts: 'audio',
  };
  const locked = lockedModality[rule.id];
  if (locked && candidates.some((m) => m.modality === locked)) {
    for (let i = candidates.length - 1; i >= 0; i--) {
      if (candidates[i].modality !== locked) candidates.splice(i, 1);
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

  const preferredOrder = new Map(preferredSlugs.map((slug, idx) => [slug, idx]));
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

  // Attach verified static stack cards derived from the detected intent
  const intentGoals = hasStrongIntent
    ? INTENT_TO_GOALS[effectiveRule.id]
    : STARTER_GOALS;
  const stack = buildStack(intentGoals, evalHardware, prefs, hasStrongIntent ? detectStackHints(trimmed) : {});
  const stackModelSlugs = [...stack.slugs];
  // Vision / image / video intents: make sure the routed top pick rides along in the stack
  if (
    hasStrongIntent &&
    (effectiveRule.id === 'vision' || effectiveRule.id === 'video') &&
    models[0] &&
    !stackModelSlugs.includes(models[0].model.slug)
  ) {
    stackModelSlugs.push(models[0].model.slug);
  }
  const recommendedInterfaceId = resolveInterface(intentGoals, 'auto');

  return {
    answer,
    playbooks,
    models,
    guides,
    glossaryTerms: glossaryTerms.length > 0 ? glossaryTerms : undefined,
    detectedHardware,
    followUpChips: effectiveRule.followUps.slice(0, 3),
    mode: 'instant',
    recommendedInterfaceId,
    recommendedAppTip: buildAppTip(recommendedInterfaceId),
    companionAppTips: buildCompanionTips(intentGoals, recommendedInterfaceId, evalHardware),
    stackModelSlugs,
    stackRoles: stack.roles,
    resolvedGoals: intentGoals,
    goalsFromText: hasStrongIntent ? intentGoals : [],
    estimatedTimeFeel: buildTimeFeel(stack, evalHardware),
  };
}

/* ------------------------------------------------------------------ */
/* Hybrid visual chip + free-text router                               */
/* ------------------------------------------------------------------ */

const GOAL_ORDER: HybridGoalId[] = ['chat', 'coding', 'transcribe', 'voice', 'documents', 'creative'];

/** Default mix when nothing is selected: fast private chat on any computer */
const STARTER_GOALS: HybridGoalId[] = ['chat'];

const INTENT_TO_GOALS: Record<IntentId, HybridGoalId[]> = {
  transcribe: ['transcribe'],
  dictation: ['transcribe'],
  tts: ['voice'],
  'rag-pdf': ['documents'],
  coding: ['coding'],
  vision: ['documents'],
  'image-gen': ['creative'],
  video: ['creative'],
  chat: ['chat'],
  beginner: STARTER_GOALS,
};

const GOAL_ROLE_LABEL: Record<HybridGoalId, string> = {
  chat: 'Chat',
  coding: 'Code',
  transcribe: 'Transcribe',
  voice: 'Voice',
  documents: 'PDFs',
  creative: 'Images',
};

/** Hardware-fitted candidate lists, best quality first. Every slug exists in the verified catalog. */
const CHAT_CANDIDATES_GPU = ['qwen3-32b', 'gemma-3-27b', 'qwen3-30b-a3b', 'gemma-3-12b', 'qwen3-8b', 'qwen3-4b', 'llama-3-2-3b'];
/** CPU-only: fast non-thinking first, so replies never stall on hidden reasoning */
const CHAT_CANDIDATES_CPU = ['llama-3-2-3b', 'gemma-3-4b', 'qwen3-1-7b'];
const CODING_CANDIDATES_GPU = ['qwen3-coder-30b-a3b', 'qwen2-5-coder-32b', 'devstral-small-24b', 'qwen2-5-coder-14b', 'qwen2-5-coder-7b'];
const CODING_CANDIDATES_CPU = ['qwen2-5-coder-7b', 'deepseek-coder-v2-lite'];
const CREATIVE_CANDIDATES = ['flux-1-dev', 'flux-1-schnell', 'sdxl-1-0'];
const VIDEO_CANDIDATES = ['wan-2-1-14b', 'hunyuan-video-13b', 'wan-2-1-1-3b', 'ltx-video-2b'];
/** Clone-capable TTS only: never kokoro-82m (no cloning) or the retired chatterbox-tts. */
const CLONE_CANDIDATES = ['qwen3-tts-1-7b', 'orpheus-3b-tts', 'f5-tts'];
const VISION_CANDIDATES = ['internvl3-14b', 'qwen2-5-vl-7b', 'gemma-3-4b'];
const CLONE_RX = /(?<![a-z0-9])(clone|cloning|cloned|my voice|custom voice)(?![a-z0-9])/i;
const TRANSCRIBE_SLUG = 'whisper-large-v3-turbo';
const VOICE_SLUG = 'kokoro-82m';
const EMBED_SLUG = 'nomic-embed-text-v1-5';

/** Text hints that name a specific interface (only explicit app names, never generic words) */
const INTERFACE_TEXT_HINTS: Array<{ id: Exclude<HybridInterfacePref, 'auto'>; rx: RegExp }> = [
  { id: 'anythingllm', rx: /\banything\s*llm\b/i },
  { id: 'lm-studio', rx: /\blm\s*studio\b|\bjan\s*(app|ai)\b/i },
  { id: 'open-webui', rx: /\bopen\s*web\s*ui\b/i },
  { id: 'opencode', rx: /\bopencode\b|\bopen\s+code\b|\bcline\b|\baider\b/i },
];

/** Modality hints from free text that refine which models fill a coarse goal slot. */
interface StackHints {
  video?: boolean;
  image?: boolean;
  clone?: boolean;
  /** OCR / receipts / screenshots → a vision model instead of a text-only chat model. */
  vision?: boolean;
  /** Vision requested without any PDF / document-chat request. */
  visionOnly?: boolean;
}

function scoreRule(lower: string, id: IntentId): number {
  const rule = INTENT_RULES.find((r) => r.id === id);
  if (!rule) return 0;
  let score = 0;
  for (const strong of rule.strongKeywords) if (hasKeyword(lower, strong)) score += 6;
  for (const kw of rule.keywords) if (hasKeyword(lower, kw)) score += 2;
  return score;
}

function detectStackHints(text: string): StackHints {
  const lower = text.toLowerCase();
  if (!lower.trim()) return {};
  const video = scoreRule(lower, 'video') >= 2;
  const image = scoreRule(lower, 'image-gen') >= 2;
  const vision = scoreRule(lower, 'vision') >= 2;
  const pdf = scoreRule(lower, 'rag-pdf') >= 2;
  return {
    video,
    image,
    clone: CLONE_RX.test(lower),
    vision,
    visionOnly: vision && !pdf,
  };
}

interface FittedPick {
  model: ModelEntry;
  pairing: ModelPairingResult;
}

interface BuiltStack {
  slugs: string[];
  roles: StackModelRole[];
  picks: Array<FittedPick & { goal: HybridGoalId }>;
}

function pickBestFit(
  candidates: string[],
  hardware: HardwareProfile,
  prefs: PairingPreferences
): FittedPick | undefined {
  const evaluated: FittedPick[] = [];
  for (const slug of candidates) {
    const model = getModelBySlug(slug);
    if (!model || Boolean(model.deprecatedNote)) continue;
    evaluated.push({ model, pairing: evaluateModelPairing(model, hardware, prefs) });
  }
  if (evaluated.length === 0) return undefined;
  return (
    evaluated.find((e) => e.pairing.bestStatus === 'runs-great') ??
    evaluated.find((e) => e.pairing.bestStatus === 'tight-fit') ??
    [...evaluated].sort((a, b) => b.pairing.fitScore - a.pairing.fitScore)[0]
  );
}

/** Preferred clone-capable TTS, then any other non-retired catalog model tagged voice-cloning. */
function cloneCandidates(): string[] {
  const tagged = ALL_MODELS.filter(
    (m) => m.modality === 'audio' && m.tags.includes('voice-cloning') && !m.deprecatedNote
  ).map((m) => m.slug);
  return Array.from(new Set([...CLONE_CANDIDATES, ...tagged])).filter((slug) => slug !== 'kokoro-82m');
}

function pickFixed(slug: string, hardware: HardwareProfile, prefs: PairingPreferences): FittedPick | undefined {
  return pickBestFit([slug], hardware, prefs);
}

function buildStack(
  goals: HybridGoalId[],
  hardware: HardwareProfile,
  prefs: PairingPreferences,
  hints: StackHints = {}
): BuiltStack {
  const isCpu = hardware.backend === 'cpu';
  const picks: BuiltStack['picks'] = [];
  const roles: StackModelRole[] = [];
  const seen = new Set<string>();

  const push = (goal: HybridGoalId, pick: FittedPick | undefined, roleLabel = GOAL_ROLE_LABEL[goal]) => {
    if (!pick) return;
    if (seen.has(pick.model.slug)) {
      // Shared model (e.g. chat model also powering Docs tab): extend the existing role label
      const existing = roles.find((r) => r.slug === pick.model.slug);
      if (existing && !existing.roleLabel.includes(roleLabel)) {
        existing.roleLabel = `${existing.roleLabel} + ${roleLabel}`;
      }
      return;
    }
    seen.add(pick.model.slug);
    picks.push({ ...pick, goal });
    roles.push({ slug: pick.model.slug, goal, roleLabel });
  };

  const chatPick = () => pickBestFit(isCpu ? CHAT_CANDIDATES_CPU : CHAT_CANDIDATES_GPU, hardware, prefs);

  for (const goal of GOAL_ORDER) {
    if (!goals.includes(goal)) continue;
    switch (goal) {
      case 'chat':
        push('chat', chatPick());
        break;
      case 'coding':
        push('coding', pickBestFit(isCpu ? CODING_CANDIDATES_CPU : CODING_CANDIDATES_GPU, hardware, prefs));
        break;
      case 'transcribe':
        push('transcribe', pickFixed(TRANSCRIBE_SLUG, hardware, prefs));
        break;
      case 'voice':
        push('voice', hints.clone ? pickBestFit(cloneCandidates(), hardware, prefs) : pickFixed(VOICE_SLUG, hardware, prefs), hints.clone ? 'Voice cloning' : undefined);
        break;
      case 'documents':
        if (hints.vision) {
          push('documents', pickBestFit(VISION_CANDIDATES, hardware, prefs), 'Vision / OCR');
        }
        if (!hints.visionOnly) {
          push('documents', chatPick(), 'PDFs');
          push('documents', pickFixed(EMBED_SLUG, hardware, prefs), 'PDF index');
        }
        break;
      case 'creative':
        if (hints.video) {
          push('creative', pickBestFit(VIDEO_CANDIDATES, hardware, prefs), 'Video');
        }
        if (!hints.video || hints.image) {
          push('creative', pickBestFit(CREATIVE_CANDIDATES, hardware, prefs));
        }
        break;
    }
  }

  return { slugs: picks.map((p) => p.model.slug), roles, picks };
}

function resolveInterface(goals: HybridGoalId[], pref: HybridInterfacePref): InterfaceChoiceId {
  if (pref !== 'auto') return pref;
  if (goals.includes('documents')) return 'anythingllm';
  // Stacks with zero chat/coding models must never land in LM Studio (it is an LLM chat app).
  const nonLlmOnly =
    goals.length > 0 && goals.every((g) => g === 'transcribe' || g === 'voice' || g === 'creative');
  if (nonLlmOnly) {
    return goals.every((g) => g === 'transcribe') ? 'anythingllm' : 'open-webui';
  }
  if (goals.length === 1 && goals[0] === 'coding') return 'opencode';
  return 'lm-studio';
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function buildAppTip(iface: InterfaceChoiceId): AppTip {
  switch (iface) {
    case 'opencode':
      return {
        name: 'OpenCode / Cline / Aider',
        why: 'Coding agents that edit multiple files, answer repo questions, and run in your terminal or VS Code, all pointed at your local Ollama server.',
        url: 'https://opencode.ai',
      };
    case 'lm-studio':
      return {
        name: 'LM Studio / Jan',
        why: 'A point-and-click desktop app: download and load models visually, with zero background services to manage.',
        url: 'https://lmstudio.ai',
      };
    case 'anythingllm':
      return {
        name: 'AnythingLLM',
        why: 'Drop in PDFs, notes, and whole folders for cited answers, with document chunking and vector search built in.',
        url: 'https://anythingllm.com',
      };
    case 'open-webui':
      return {
        name: 'Open WebUI',
        why: 'A ChatGPT-style browser workspace connected to your local Ollama server.',
        url: 'https://openwebui.com',
      };
    case 'custom-web-ui':
      return {
        name: 'Build Your Own Web UI',
        why: 'A single-file HTML app talking to your local OpenAI-compatible API, fully yours to edit.',
      };
  }
}

function buildCompanionTips(goals: HybridGoalId[], iface: InterfaceChoiceId, hardware: HardwareProfile): AppTip[] {
  const tips: AppTip[] = [];
  if (goals.includes('coding') && iface !== 'opencode') {
    tips.push({
      name: 'Cline / OpenCode / Zed',
      why: 'Use the coding model inside VS Code, your terminal, or Zed for multi-file edits.',
      url: 'https://cline.bot',
    });
  }
  if (goals.includes('transcribe')) {
    tips.push({
      name: 'Vibe / Handy',
      why: 'Drag-and-drop file transcription (Vibe) and push-to-talk dictation into any app (Handy), both running Whisper offline.',
      url: 'https://github.com/thewh1teagle/vibe',
    });
  }
  if (goals.includes('voice')) {
    tips.push({
      name: 'Audiblez',
      why: 'Turns whole EPUB books into audiobooks with Kokoro voices, fully offline.',
      url: 'https://github.com/santinic/audiblez',
    });
  }
  if (goals.includes('documents') && iface !== 'anythingllm') {
    tips.push({
      name: 'AnythingLLM',
      why: 'A dedicated PDF vault if you want folders, workspaces, and cited answers across many documents.',
      url: 'https://anythingllm.com',
    });
  }
  if (goals.includes('creative')) {
    tips.push(
      hardware.os === 'macos'
        ? { name: 'Draw Things', why: 'Native Mac app for local image generation with no setup.', url: 'https://drawthings.ai' }
        : { name: 'ComfyUI', why: 'Node-based local image and video studio that runs FLUX and SDXL.', url: 'https://www.comfy.org' }
    );
  }
  return tips;
}

const TOKEN_MODALITIES = new Set(['llm', 'coding', 'reasoning', 'vision', 'edge']);

function buildTimeFeel(stack: BuiltStack, hardware: HardwareProfile): string {
  const isCpu = hardware.backend === 'cpu';
  const parts: string[] = [];

  const textPick = stack.picks.find((p) => TOKEN_MODALITIES.has(p.model.modality));
  if (textPick) {
    parts.push(`${textPick.model.name}: ${getFriendlySpeedText(textPick.pairing.bestQuant, textPick.model.modality)}.`);
  }
  if (stack.slugs.includes(TRANSCRIBE_SLUG)) {
    parts.push(
      isCpu
        ? 'Transcription runs at roughly real time on CPU, so let long recordings finish in the background.'
        : 'An hour-long recording transcribes in a few minutes.'
    );
  }
  if (stack.slugs.includes(VOICE_SLUG)) {
    parts.push(isCpu ? 'Read-aloud takes a few seconds per paragraph.' : 'Read-aloud voice starts almost instantly.');
  }
  const imagePick = stack.picks.find((p) => p.model.modality === 'image');
  if (imagePick) {
    parts.push(`${imagePick.model.name}: ${getFriendlySpeedText(imagePick.pairing.bestQuant, 'image')}.`);
  }
  if (parts.length === 0) return 'Runs at a comfortable pace on this computer.';
  return parts.join(' ');
}

function detectGoalsFromText(text: string): HybridGoalId[] {
  const lower = text.toLowerCase();
  if (!lower.trim()) return [];
  const goals = new Set<HybridGoalId>();
  let best: { rule: IntentRule; score: number } | null = null;

  for (const rule of INTENT_RULES) {
    if (rule.id === 'beginner') continue;
    let score = 0;
    for (const strong of rule.strongKeywords) if (hasKeyword(lower, strong)) score += 6;
    for (const kw of rule.keywords) if (hasKeyword(lower, kw)) score += 2;
    if (score >= 6) INTENT_TO_GOALS[rule.id].forEach((g) => goals.add(g));
    if (score > 0 && (!best || score > best.score)) best = { rule, score };
  }
  // Fall back to the single best weak match when no strong signal was present
  if (goals.size === 0 && best && best.score >= 2) {
    INTENT_TO_GOALS[best.rule.id].forEach((g) => goals.add(g));
  }
  return GOAL_ORDER.filter((g) => goals.has(g));
}

function detectInterfaceFromText(text: string): Exclude<HybridInterfacePref, 'auto'> | undefined {
  return INTERFACE_TEXT_HINTS.find((h) => h.rx.test(text))?.id;
}

const GOAL_PLAYBOOKS: Record<HybridGoalId, string> = {
  chat: 'private-everyday-chatgpt',
  coding: 'offline-coding-copilot',
  transcribe: 'offline-meeting-transcripts',
  voice: 'natural-local-audiobooks',
  documents: 'private-pdf-chat',
  creative: 'unlimited-local-images',
};

const GOAL_GUIDES: Record<HybridGoalId, string> = {
  chat: 'choosing-a-runtime',
  coding: 'local-coding-agents',
  transcribe: 'choosing-a-runtime',
  voice: 'choosing-a-runtime',
  documents: 'local-rag-and-privacy',
  creative: 'multi-gpu-and-offloading',
};

const GOAL_LABEL_PLAIN: Record<HybridGoalId, string> = {
  chat: 'private chat',
  coding: 'coding',
  transcribe: 'transcription',
  voice: 'natural voice',
  documents: 'PDF and document chat',
  creative: 'image generation',
};

const GOAL_FOLLOW_UPS: Record<HybridGoalId, string> = {
  chat: 'Replace ChatGPT on a 16 GB MacBook',
  coding: 'Replace GitHub Copilot offline',
  transcribe: 'Transcribe meetings offline',
  voice: 'Turn PDFs into an audiobook',
  documents: 'Chat with my private PDFs',
  creative: 'Generate images locally instead of Midjourney',
};

function buildHybridVerdict(
  goals: HybridGoalId[],
  stack: BuiltStack,
  hardware: HardwareProfile,
  isStarter: boolean
): string {
  const device = hardware.shortName;
  const isCpu = hardware.backend === 'cpu';
  const roleBits = stack.roles.map((r) => {
    const name = getModelBySlug(r.slug)?.name ?? r.slug;
    return `${name} (${r.roleLabel})`;
  });
  const heavy = stack.picks.filter(
    (p) => p.pairing.bestStatus === 'partial-offload' || p.pairing.bestStatus === 'wont-fit'
  );

  const first = isStarter
    ? `Nothing picked yet, so here is the easiest offline starter mix for your ${device}: ${joinList(roleBits)}.`
    : `For ${joinList(goals.map((g) => GOAL_LABEL_PLAIN[g]))} on your ${device}, this verified stack uses ${joinList(roleBits)}.`;

  let second: string;
  if (isCpu) {
    const coderNote = goals.includes('coding')
      ? ' Coding models are heavy for a CPU, so use them for small edits and explanations rather than whole-repo agent runs.'
      : '';
    second = `Your computer has no dedicated GPU, so we picked fast non-thinking models: replies stream at a readable pace instead of stalling on hidden reasoning, but expect it to feel slower than cloud apps.${coderNote}`;
  } else if (heavy.length > 0) {
    second = `${joinList(heavy.map((p) => p.model.name))} will be slow here because it spills out of GPU memory, so treat it as an occasional tool rather than an everyday one.`;
  } else {
    second = 'Every model fits comfortably in memory, so it should feel fast and fully private, with nothing leaving your computer.';
  }
  return `${first} ${second}`;
}

/**
 * Hybrid router: merges clicked goal chips + interface chip + free-text into one
 * deterministic, verified stack drawn only from the real catalog and fit math.
 */
export function routeHybridIntent(input: HybridIntentInput): ConciergeRecommendation {
  const { selectedGoals = [], selectedInterface = 'auto', queryText = '', hardware, prefs } = input;
  const text = queryText.trim();
  const detectedHardware = text ? extractHardwareFromQuery(text) : undefined;
  const evalHardware = detectedHardware ?? hardware;

  const goalsFromText = detectGoalsFromText(text);
  const merged = new Set<HybridGoalId>([...selectedGoals, ...goalsFromText]);
  const isStarter = merged.size === 0;
  const goals = isStarter ? STARTER_GOALS : GOAL_ORDER.filter((g) => merged.has(g));

  const textInterface = selectedInterface === 'auto' && text ? detectInterfaceFromText(text) : undefined;
  const recommendedInterfaceId = resolveInterface(goals, textInterface ?? selectedInterface);

  const textHints = detectStackHints(text);
  const stack = buildStack(goals, evalHardware, prefs, {
    ...textHints,
    visionOnly: textHints.visionOnly && !selectedGoals.includes('documents'),
  });

  const playbooks = Array.from(new Set(goals.map((g) => GOAL_PLAYBOOKS[g])))
    .map((slug) => PLAYBOOKS.find((p) => p.slug === slug))
    .filter((p): p is PlaybookEntry => Boolean(p))
    .slice(0, 2);
  const guides = Array.from(new Set(goals.map((g) => GOAL_GUIDES[g])))
    .map((slug) => getGuideBySlug(slug))
    .filter((g): g is GuideEntry => Boolean(g))
    .slice(0, 2);
  const followUpChips = GOAL_ORDER.filter((g) => !goals.includes(g))
    .map((g) => GOAL_FOLLOW_UPS[g])
    .slice(0, 3);
  const glossaryTerms = findMatchingGlossaryTerms(text);

  return {
    answer: buildHybridVerdict(goals, stack, evalHardware, isStarter),
    playbooks,
    models: stack.picks.map(({ model, pairing }) => ({ model, pairing })),
    guides,
    glossaryTerms: glossaryTerms.length > 0 ? glossaryTerms : undefined,
    detectedHardware,
    followUpChips,
    mode: 'instant',
    recommendedInterfaceId,
    recommendedAppTip: buildAppTip(recommendedInterfaceId),
    companionAppTips: buildCompanionTips(goals, recommendedInterfaceId, evalHardware),
    stackModelSlugs: stack.slugs,
    stackRoles: stack.roles,
    resolvedGoals: goals,
    goalsFromText,
    estimatedTimeFeel: buildTimeFeel(stack, evalHardware),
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
