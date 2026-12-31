import type { ModelEntry } from '../types/model';
import type { HardwareProfile, HostOS, PairingPreferences } from '../types/hardware';
import type { GeneratedStackBundle, InterfaceChoiceId } from '../types/cart';
import { INTERFACE_CHOICES } from '../types/cart';
import { evaluateModelPairing } from './pairing';
import { DEFAULT_PAIRING_PREFS } from './hardwarePresets';
import { buildLocalAiHtml } from './localAiHtml';

export interface StackPresetRecommendation {
  id: string;
  name: string;
  tagline: string;
  interfaceId: InterfaceChoiceId;
  modelSlugs: string[];
  /** Human-friendly list of capabilities included */
  includes: string[];
}

/**
 * Dynamically builds curated, hardware-matched Local AI Stacks for ANY computer
 * (from a basic 8-16 GB laptop up to a 64-512 GB workstation) so every cart fits cleanly.
 */
export function getRecommendedStacksForHardware(
  hw: HardwareProfile,
  allModels: ModelEntry[],
  prefs: PairingPreferences = DEFAULT_PAIRING_PREFS
): StackPresetRecommendation[] {
  const bySlug = new Map(allModels.map((m) => [m.slug, m]));

  const pickBestFitting = (candidates: string[]): string => {
    // Prefer models that genuinely run great (both memory headroom and snappy tok/s) before tight fits.
    for (const slug of candidates) {
      const m = bySlug.get(slug);
      if (!m) continue;
      if (evaluateModelPairing(m, hw, prefs).bestStatus === 'runs-great') {
        return slug;
      }
    }
    for (const slug of candidates) {
      const m = bySlug.get(slug);
      if (!m) continue;
      if (evaluateModelPairing(m, hw, prefs).bestStatus === 'tight-fit') {
        return slug;
      }
    }
    // Fallback to smallest valid candidate
    for (let i = candidates.length - 1; i >= 0; i--) {
      if (bySlug.has(candidates[i])) return candidates[i];
    }
    return allModels[0]?.slug ?? 'llama-3-2-3b';
  };

  const isCpuOnly = hw.backend === 'cpu';
  // Prefer fast, direct-response (non-thinking) models for everyday chat and coding agents
  // so users get instant answers instead of 15-60s hidden <think> monologues on simple prompts.
  const chatModel = isCpuOnly
    ? pickBestFitting(['llama-3-2-3b', 'smollm2-1-7b', 'gemma-3-4b'])
    : pickBestFitting(['gemma-3-27b', 'mistral-small-3-1-24b', 'gemma-3-12b', 'llama-3-2-3b', 'gemma-3-4b']);
  const fastChat = isCpuOnly
    ? pickBestFitting(['llama-3-2-3b', 'smollm2-1-7b'])
    : pickBestFitting(['mistral-small-3-1-24b', 'gemma-3-12b', 'qwen2-5-coder-7b', 'llama-3-2-3b', 'gemma-3-4b']);
  const codingModel = pickBestFitting([
    'qwen3-coder-30b-a3b',
    'qwen2-5-coder-32b',
    'devstral-small-24b',
    'qwen2-5-coder-14b',
    'qwen2-5-coder-7b',
  ]);
  // OpenCode injects a ~10K-token multi-tool agent prompt per session, which stalls base-chip
  // MacBook Airs (<= 150 GB/s) and CPU laptops for minutes per turn. Only recommend OpenCode
  // on high-bandwidth GPUs / Pro-Max-Ultra Macs (>= 200 GB/s and >= 24 GB unified / 12 GB VRAM).
  const canRunOpencode =
    !isCpuOnly &&
    hw.memoryBandwidthGBs >= 200 &&
    (hw.unifiedMemory ? hw.systemRamGb >= 24 : hw.vramPerGpuGb * Math.max(1, hw.gpuCount) >= 12);
  const visionModel = pickBestFitting(['qwen2-5-vl-72b', 'qwen2-5-vl-7b', 'gemma-3-12b', 'llama-3-2-11b-vision', 'gemma-3-4b']);
  const imageModel = pickBestFitting(['flux-1-schnell', 'sd-3-5-large', 'sdxl-1-0']);
  const embedModel = pickBestFitting(['qwen3-embedding-8b', 'bge-m3', 'nomic-embed-text-v1-5']);

  const dedupe = (slugs: string[]) => Array.from(new Set(slugs.filter((s) => bySlug.has(s))));

  return [
    {
      id: 'everyday-complete',
      name: 'Everyday Private Chat',
      tagline: 'Fast offline writing, Q&A, and screenshot reading inside LM Studio, with every model downloaded for you.',
      interfaceId: 'lm-studio',
      modelSlugs: dedupe([chatModel, visionModel]),
      includes: ['Private Chat', 'Vision & Screenshots', 'Desktop App', 'Zero Cloud Cost'],
    },
    {
      id: 'coding-studio',
      name: 'Local Developer & Agent Rig',
      tagline: canRunOpencode
        ? 'Tool-trained 7B-30B coding model wired to OpenCode for repo tasks (use LM Studio for casual chat).'
        : 'Fast local coding chat inside LM Studio without 10K-token agent prompt stalls.',
      interfaceId: canRunOpencode ? 'opencode' : 'lm-studio',
      modelSlugs: dedupe([codingModel]),
      includes: canRunOpencode
        ? ['Code Generation', 'Tool Calling', 'Terminal Agent']
        : ['Code Generation', 'Fast Local Chat', 'Attach Code Files', 'Desktop App'],
    },
    {
      id: 'private-research',
      name: 'Private Document & Research Vault',
      tagline: 'Drag-and-drop PDFs, notes, and datasets for cited local answers that never leave your drive.',
      interfaceId: 'anythingllm',
      modelSlugs: dedupe([fastChat, embedModel, 'bge-reranker-v2-m3']),
      includes: ['PDF & Note Chat', 'Multilingual Search', 'Precision Reranking', 'Desktop Workspace'],
    },
    {
      id: 'creator-multimodal',
      name: 'Creator & Multimodal Studio',
      tagline: 'Analyze screenshots and images, generate artwork, transcribe clips, and narrate scripts locally.',
      interfaceId: 'open-webui',
      modelSlugs: dedupe([visionModel, imageModel, 'whisper-large-v3-turbo', 'kokoro-82m']),
      includes: ['Vision & OCR', 'Image Generation', 'Audio Transcripts', 'Voice Narration'],
    },
    {
      id: 'build-your-own',
      name: 'Custom App & Web UI Starter',
      tagline: 'Run a local OpenAI-compatible API server plus a single-file web chat interface you control.',
      interfaceId: 'custom-web-ui',
      modelSlugs: dedupe([fastChat, visionModel]),
      includes: ['Local REST API', 'Editable Web UI', 'Chat + Vision', 'Zero Cloud Cost'],
    },
  ];
}

function getOllamaTag(model: ModelEntry): string | null {
  if (model.runtimeSpec.ollamaTag) return model.runtimeSpec.ollamaTag;
  const rec = model.quants.find((q) => q.recommended) ?? model.quants[0];
  if (rec?.ollamaTag) return rec.ollamaTag;
  return null;
}

export interface WorkspaceModelRole {
  label: string;
  wiredInUi: boolean;
}

/**
 * Plain-English description of what each model in the user's cart actually powers
 * inside their chosen interface so packaging is never mysterious.
 */
export function getModelWorkspaceRole(
  model: ModelEntry,
  interfaceId: InterfaceChoiceId
): WorkspaceModelRole {
  const isWhisper = model.slug.startsWith('whisper') || model.slug.includes('parakeet') || model.slug.includes('moonshine');
  const isAudioTts = model.modality === 'audio' && !isWhisper;
  const isEmbed = model.modality === 'embedding';
  const isDiffusion = model.modality === 'image' || model.modality === 'video';

  if (isDiffusion) {
    return { label: 'Run in ComfyUI / Draw Things', wiredInUi: false };
  }
  if (isWhisper) {
    if (interfaceId === 'anythingllm') {
      return { label: 'Built-in Whisper (or Vibe app)', wiredInUi: true };
    }
    return { label: 'Run in Vibe / Handy (free app)', wiredInUi: false };
  }
  if (isAudioTts) {
    return { label: 'Run in Audiblez / Kokoro CLI', wiredInUi: false };
  }

  if (interfaceId === 'lm-studio') {
    if (isEmbed) return { label: 'Embeddings API in LM Studio', wiredInUi: true };
    return { label: 'Runs in LM Studio', wiredInUi: true };
  }

  if (interfaceId === 'open-webui') {
    if (isEmbed) return { label: 'Powers document uploads', wiredInUi: true };
    return { label: 'Powers Chat dropdown', wiredInUi: true };
  }

  if (interfaceId === 'anythingllm') {
    if (isEmbed) return { label: 'Powers PDF & folder search', wiredInUi: true };
    return { label: 'Powers workspace chat', wiredInUi: true };
  }

  if (interfaceId === 'opencode') {
    if (isEmbed) return { label: 'Available on the Ollama API (OpenCode does not use embeddings)', wiredInUi: false };
    return { label: 'Powers coding agent', wiredInUi: true };
  }

  return { label: 'Powers local API chat', wiredInUi: true };
}

export interface StackBundleOptions {
  /** Loopback port for the Build-Your-Own Web UI static server (default 5500) */
  customUiPort?: number;
  /** Pre-built local-ai.html (e.g. Interface Studio customisations); defaults to buildLocalAiHtml */
  customUiHtml?: string;
}

/** Small default chat model pulled when an Ollama interface has nothing pullable in the cart. */
const FALLBACK_OLLAMA_TAG = 'llama3.2:3b';
/** Small default GGUF fetched when an LM Studio cart has nothing LM Studio can download. */
const FALLBACK_LMS_REPO = 'bartowski/Llama-3.2-3B-Instruct-GGUF';
/** Apple Silicon MLX fallback repo for LM Studio. */
const FALLBACK_LMS_MLX_REPO = 'mlx-community/Llama-3.2-3B-Instruct-4bit';

/** PowerShell: reload PATH after winget so freshly installed tools resolve in this session. */
const PS_REFRESH_PATH =
  '$env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User"); $env:Path = "$env:LOCALAPPDATA\\Programs\\Ollama;$env:USERPROFILE\\.local\\bin;$env:Path"';
const WINGET_FLAGS = '--accept-source-agreements --accept-package-agreements';

function isSttModel(m: ModelEntry): boolean {
  return m.slug.startsWith('whisper') || m.slug.includes('parakeet') || m.slug.includes('moonshine');
}

function isLmsGettable(m: ModelEntry): boolean {
  if (m.modality === 'image' || m.modality === 'video' || m.modality === 'audio') return false;
  if (!m.runtimes.includes('lmstudio')) return false;
  return Boolean(m.runtimeSpec.hfGgufRepo || m.runtimeSpec.hfRepo);
}

function lmsRepoOf(m: ModelEntry, hw: HardwareProfile): string {
  if (hw.backend === 'metal' && m.runtimeSpec.mlxRepo) {
    return m.runtimeSpec.mlxRepo;
  }
  return m.runtimeSpec.hfGgufRepo || m.runtimeSpec.hfRepo;
}

/** ASCII-only, quote-free label safe inside single-quoted shell / PowerShell strings. */
function shellSafeLabel(s: string): string {
  return s.replace(/[^A-Za-z0-9 ._()+-]/g, '').trim() || 'Local model';
}

/** Ollama model name for a context-extended copy of a tag (e.g. qwen3:8b -> qwen3-8b-ctx32k). */
function ctxVariantName(tag: string, ctx: number): string {
  return `${tag.replace(/[:/]/g, '-')}-ctx${Math.round(ctx / 1024)}k`;
}

/**
 * OpenCode injects a ~7K-token system prompt with ~15 tool schemas on every turn.
 * Ollama rejects models without native tool templates (Gemma, Phi-4, vision-only, etc.),
 * and tiny <= 4B models (Llama 3.2 3B/1B, Qwen3 1.7B/4B, SmolLM2) emit broken raw JSON
 * tool hallucinations under that harness. Only allow >= 7B tool-capable models in OpenCode.
 */
export function supportsOllamaTools(tag: string): boolean {
  const lower = tag.toLowerCase();
  const [name, sizePart = ''] = lower.split(':');
  const nonToolPrefixes = [
    'gemma',
    'phi4',
    'deepseek-r1',
    'qwen2.5vl',
    'qwen2.5-vl',
    'llama3.2',
    'smollm',
    'llava',
    'moondream',
    'minicpm-v',
    'bakllava',
    'codellama',
    'starcoder',
  ];
  if (
    nonToolPrefixes.some(
      (p) =>
        name === p ||
        name.startsWith(`${p}-`) ||
        name.startsWith(`${p}.`) ||
        (p === 'gemma' && /^gemma\d/.test(name))
    )
  ) {
    return false;
  }
  // Reject tiny <= 4B tags (e.g. qwen3:4b, qwen3:1.7b, llama3:3b) that break under OpenCode's multi-tool prompt
  const sizeMatch = sizePart.match(/^(\d+(?:\.\d+)?)b\b/);
  if (sizeMatch && Number(sizeMatch[1]) < 7) {
    return false;
  }
  return true;
}

function getOpencodeFallbackModel(memGb: number, bwGBs: number): { name: string; tag: string } {
  if (memGb >= 24 && bwGBs >= 200) return { name: 'Qwen2.5-Coder 14B', tag: 'qwen2.5-coder:14b' };
  return { name: 'Qwen2.5-Coder 7B', tag: 'qwen2.5-coder:7b' };
}

/** UTF-8 safe base64 that works in browsers and Node without Buffer. */
function toBase64Utf8(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

export function generateStackBundle(
  models: ModelEntry[],
  interfaceId: InterfaceChoiceId,
  hw: HardwareProfile,
  prefs: PairingPreferences = DEFAULT_PAIRING_PREFS,
  opts: StackBundleOptions = {}
): GeneratedStackBundle {
  const iface = INTERFACE_CHOICES.find((c) => c.id === interfaceId) ?? INTERFACE_CHOICES[0];
  const isWindows = hw.os === 'windows';
  const isMac = hw.os === 'macos';
  const port =
    opts.customUiPort && Number.isInteger(opts.customUiPort) && opts.customUiPort > 0 && opts.customUiPort < 65536
      ? opts.customUiPort
      : 5500;

  const evals = models.map((m) => ({
    model: m,
    pairing: evaluateModelPairing(m, hw, prefs),
  }));

  const totalDownloadGb =
    Math.round(evals.reduce((sum, e) => sum + e.pairing.bestQuant.diskGb, 0) * 10) / 10;
  const peakMemoryGb =
    evals.length > 0
      ? Math.round(Math.max(...evals.map((e) => e.pairing.bestQuant.memory.totalNeededGb)) * 10) / 10
      : 0;

  const hasWontFit = evals.some((e) => e.pairing.bestStatus === 'wont-fit');
  const hasTightOrOffload = evals.some(
    (e) => e.pairing.bestStatus === 'tight-fit' || e.pairing.bestStatus === 'partial-offload'
  );

  const verdictTone: GeneratedStackBundle['verdictTone'] = hasWontFit
    ? 'heavy'
    : hasTightOrOffload
    ? 'tight'
    : 'great';

  const verdictLabel =
    evals.length === 0
      ? 'Add models to build your launch command'
      : verdictTone === 'great'
      ? 'Every model in your stack runs smoothly on your computer'
      : verdictTone === 'tight'
      ? 'Fits your computer (run one large model at a time)'
      : 'One or more models exceed your computer memory — swap for a lighter tier';

  // Partition models into Ollama-pullable vs companion-app extras
  const ollamaModels = models
    .map((m) => ({ model: m, tag: getOllamaTag(m) }))
    .filter((x): x is { model: ModelEntry; tag: string } => Boolean(x.tag));
  const ollamaChatModels = ollamaModels.filter((x) => x.model.modality !== 'embedding');

  const hasWhisper = models.some(isSttModel);
  const hasTts = models.some((m) => m.modality === 'audio' && !isSttModel(m));
  const hasDiffusion = models.some((m) => m.modality === 'image' || m.modality === 'video');

  const usesOllama = interfaceId !== 'lm-studio';
  const memGb =
    hw.unifiedMemory || hw.backend === 'cpu' ? hw.systemRamGb : hw.vramPerGpuGb * Math.max(1, hw.gpuCount);
  const ocToolModels =
    interfaceId === 'opencode'
      ? ollamaChatModels.filter((x) => supportsOllamaTools(x.tag))
      : [];
  const ocFallback =
    interfaceId === 'opencode' && ocToolModels.length === 0
      ? getOpencodeFallbackModel(memGb, hw.memoryBandwidthGBs)
      : null;

  const pullTags = ollamaModels.map((x) => x.tag);
  const needsFallbackPull = usesOllama && interfaceId !== 'opencode' && ollamaChatModels.length === 0;
  if (needsFallbackPull && !pullTags.includes(FALLBACK_OLLAMA_TAG)) pullTags.push(FALLBACK_OLLAMA_TAG);
  if (ocFallback && !pullTags.includes(ocFallback.tag)) pullTags.push(ocFallback.tag);

  const primaryChatTag = ollamaChatModels[0]?.tag ?? ollamaModels[0]?.tag ?? FALLBACK_OLLAMA_TAG;

  const scriptFilename = isWindows ? 'setup-my-local-ai.ps1' : 'setup-my-local-ai.sh';
  const customUiUrl = `http://127.0.0.1:${port}/local-ai.html`;
  const interfaceTarget = interfaceId === 'custom-web-ui' ? customUiUrl : iface.localUrl;

  const customUiStarterHtml =
    opts.customUiHtml ??
    buildLocalAiHtml({
      title: 'My Local AI',
      models:
        ollamaChatModels.length > 0
          ? ollamaChatModels.map((x) => ({ name: x.model.name, tag: x.tag }))
          : [{ name: 'Llama 3.2 3B', tag: FALLBACK_OLLAMA_TAG }],
    });

  /* -------------------------------------------------------------- */
  /* Script + one-liner builders                                     */
  /* -------------------------------------------------------------- */

  const S: string[] = []; // full script body
  const O: string[] = []; // one-liner parts
  const both = (...cmds: string[]) => {
    S.push(...cmds);
    O.push(...cmds);
  };
  const note = (...lines: string[]) => S.push(...lines);

  /** macOS Homebrew guard: clear message instead of a silent `set -e` death. */
  const brewGuard = (fallbackHint: string) => {
    const msg = `echo "Homebrew is required for this step. Install it from https://brew.sh or ${fallbackHint}"`;
    S.push(`command -v brew >/dev/null || { ${msg}; exit 1; }`);
    // In a pasted one-liner `exit` would close the user's terminal; `false` just stops the && chain.
    O.push(`{ command -v brew >/dev/null || { ${msg}; false; }; }`);
  };

  if (isWindows) {
    both('$ErrorActionPreference = "Stop"');
  }

  // 1. Ollama engine + model pulls (every interface except LM Studio)
  if (usesOllama) {
    note('', '# 1. Ensure the Ollama local engine is installed and running (API on 127.0.0.1:11434)');
    if (isWindows) {
      both(
        `if (!(Get-Command ollama -ErrorAction SilentlyContinue)) { winget install -e --id Ollama.Ollama ${WINGET_FLAGS} }`,
        PS_REFRESH_PATH,
        '$env:OLLAMA_CONTEXT_LENGTH = "8192"',
        'try { Invoke-RestMethod http://127.0.0.1:11434/api/version | Out-Null } catch { Start-Process ollama -ArgumentList "serve" -WindowStyle Hidden }',
        'for ($i=0; $i -lt 15; $i++) { try { Invoke-RestMethod http://127.0.0.1:11434/api/version | Out-Null; break } catch { Start-Sleep 1 } }'
      );
    } else {
      if (isMac) {
        const msg = 'echo "Homebrew is required to install Ollama. Install it from https://brew.sh or download Ollama from https://ollama.com/download"';
        S.push(`command -v ollama >/dev/null || { command -v brew >/dev/null || { ${msg}; exit 1; }; brew install ollama; }`);
        O.push(`{ command -v ollama >/dev/null || { command -v brew >/dev/null || { ${msg}; false; }; brew install ollama; }; }`);
      } else {
        both('{ command -v ollama >/dev/null || curl -fsSL https://ollama.com/install.sh | sh; }');
      }
      both(
        '{ ollama list >/dev/null 2>&1 || { (OLLAMA_CONTEXT_LENGTH=8192 nohup ollama serve >/dev/null 2>&1 &); for i in $(seq 1 20); do ollama list >/dev/null 2>&1 && break; sleep 1; done; }; }'
      );
    }
    note('', '# 2. Download every model in your stack');
    if (needsFallbackPull) {
      note(`# No Ollama-ready chat model in your cart, so a small default (${FALLBACK_OLLAMA_TAG}) is pulled to make the interface usable.`);
    }
    both(...pullTags.map((t) => `ollama pull ${t}`));
  }

  // Companion apps for models the main interface cannot run
  const extraSteps: string[] = [];
  if (hasWhisper) {
    extraSteps.push('# Offline transcription: install Vibe (https://thewh1teagle.github.io/vibe) or Handy for mic dictation');
  }
  if (hasTts) {
    extraSteps.push('# Local voice / audiobooks: install Audiblez (https://github.com/santinic/audiblez) or Kokoro-FastAPI');
  }
  if (hasDiffusion) {
    extraSteps.push('# Local image / video generation: install Draw Things (Mac) or ComfyUI (https://www.comfy.org)');
  }
  if (extraSteps.length > 0) {
    note('', '# Audio / visual extras in your stack (separate free apps)', ...extraSteps);
  }

  note('', `# ${usesOllama ? '3' : '1'}. Install and start ${iface.name}`);

  if (interfaceId === 'open-webui') {
    const leanTasks = hw.backend === 'cpu' || hw.systemRamGb <= 16;
    const flags: [string, string][] = [
      ['WEBUI_AUTH', 'false'],
      ['ENABLE_CALENDAR', 'false'],
      ['ENABLE_AUTOMATIONS', 'false'],
      ['ENABLE_NOTES', 'false'],
      ['OLLAMA_BASE_URL', 'http://127.0.0.1:11434'],
    ];
    if (leanTasks) {
      flags.push(
        ['ENABLE_TITLE_GENERATION', 'false'],
        ['ENABLE_TAGS_GENERATION', 'false'],
        ['ENABLE_FOLLOW_UP_GENERATION', 'false']
      );
    }
    note('# uv manages Python 3.11 and Open WebUI without touching system pip');
    if (isWindows) {
      both(
        'if (!(Get-Command uv -ErrorAction SilentlyContinue)) { irm https://astral.sh/uv/install.ps1 | iex }',
        PS_REFRESH_PATH
      );
    } else {
      both(
        '{ command -v uv >/dev/null || curl -LsSf https://astral.sh/uv/install.sh | sh; }',
        'export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$PATH"'
      );
    }
    note(
      '# First run downloads ~1-2 GB of Python wheels via uvx (later launches start in seconds).',
      '# Bound to 127.0.0.1 only: login is off because nobody else on your network can reach it.',
      '# Context length: set it per model in Open WebUI (Workspace > Models > Advanced Params > num_ctx).',
      `# Then open ${iface.localUrl}`
    );
    both(
      isWindows
        ? `${flags.map(([k, v]) => `$env:${k}="${v}"`).join('; ')}; uvx --python 3.11 open-webui serve --host 127.0.0.1 --port 8080`
        : `${flags.map(([k, v]) => `${k}=${v}`).join(' ')} uvx --python 3.11 open-webui serve --host 127.0.0.1 --port 8080`
    );
  } else if (interfaceId === 'lm-studio') {
    const lmsModels = models.filter(isLmsGettable);
    const repos = Array.from(new Set(lmsModels.map((m) => lmsRepoOf(m, hw))));
    const fallbackRepo = hw.backend === 'metal' ? FALLBACK_LMS_MLX_REPO : FALLBACK_LMS_REPO;
    if (repos.length === 0) repos.push(fallbackRepo);
    if (lmsModels.length === 0) {
      note(`# No LM Studio-ready model in your cart, so a small default (${fallbackRepo}) is downloaded.`);
    }
    if (isWindows) {
      both(
        `if (!(Get-Command lms -ErrorAction SilentlyContinue)) { winget install -e --id ElementLabs.LMStudio ${WINGET_FLAGS} }`,
        PS_REFRESH_PATH,
        'if (!(Test-Path "$env:USERPROFILE\\.lmstudio\\bin\\lms.exe")) { irm https://lmstudio.ai/install.ps1 | iex }',
        'try { & "$env:USERPROFILE\\.lmstudio\\bin\\lms.exe" bootstrap -y | Out-Null } catch { }',
        '$env:Path = "$env:USERPROFILE\\.lmstudio\\bin;$env:Path"'
      );
      note('# Download every model in your stack into LM Studio (full HF URL required by lms get)');
      both(...repos.map((r) => `lms get https://huggingface.co/${r} -y`));
      both(
        'New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\\.lmstudio\\.internal\\temp" | Out-Null',
        'try { lms daemon down | Out-Null } catch { }',
        '$lmApp = "$env:LOCALAPPDATA\\Programs\\LM Studio\\LM Studio.exe"; if (Test-Path $lmApp) { Start-Process $lmApp }'
      );
    } else {
      if (isMac) {
        brewGuard('download LM Studio from https://lmstudio.ai');
        both('{ [ -d "/Applications/LM Studio.app" ] || brew install --cask lm-studio; }');
      } else {
        note('# Download LM Studio Desktop AppImage to ~/Applications (skips if already installed)');
        both(
          'mkdir -p "$HOME/Applications"',
          '{ [ -x "$HOME/Applications/LM-Studio.AppImage" ] || { curl -fL https://lmstudio.ai/download/latest/linux/x64 -o "$HOME/Applications/LM-Studio.AppImage" && chmod +x "$HOME/Applications/LM-Studio.AppImage"; }; }'
        );
      }
      both(
        '{ [ -x "$HOME/.lmstudio/bin/lms" ] || curl -fsSL https://lmstudio.ai/install.sh | bash; }',
        '{ "$HOME/.lmstudio/bin/lms" bootstrap -y >/dev/null 2>&1 || true; }',
        'export PATH="$HOME/.lmstudio/bin:$PATH"'
      );
      note('# Download every model in your stack into LM Studio (full HF URL required by lms get)');
      both(...repos.map((r) => `lms get https://huggingface.co/${r} -y`));
      both('mkdir -p "$HOME/.lmstudio/.internal/temp"');
      both(
        isMac
          ? '{ lms daemon down >/dev/null 2>&1 || true; } && open -a "LM Studio"'
          : 'if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then { lms daemon down >/dev/null 2>&1 || true; }; nohup "$HOME/Applications/LM-Studio.AppImage" --appimage-extract-and-run >/dev/null 2>&1 & else lms chat; fi'
      );
    }
  } else if (interfaceId === 'anythingllm') {
    const providerHint = 'In AnythingLLM: Settings > LLM Provider > Ollama (http://127.0.0.1:11434), then pick your model';
    if (isWindows) {
      both(`winget install -e --id MintplexLabs.AnythingLLM ${WINGET_FLAGS}`, `Write-Host "${providerHint}"`);
    } else if (isMac) {
      brewGuard('download AnythingLLM Desktop from https://anythingllm.com/desktop');
      both('{ [ -d "/Applications/AnythingLLM.app" ] || brew install --cask anythingllm; }', 'open -a "AnythingLLM"');
      both(`echo "${providerHint}"`);
    } else {
      note('# Official AnythingLLM Desktop installer for Linux (AppImage + app menu entry)');
      both(
        '{ [ -f "$HOME/.local/share/applications/anythingllmdesktop.desktop" ] || curl -fsSL https://cdn.anythingllm.com/latest/installer.sh | sh; }',
        `echo "Open AnythingLLM Desktop from your app menu. ${providerHint}"`
      );
    }
  } else if (interfaceId === 'opencode') {
    // Keep context lean (16K) on <= 24 GB unified Macs so prefill stays responsive; 32K on discrete 24GB+ GPUs or >= 32GB Macs.
    const ctx = (!hw.unifiedMemory && memGb >= 24) || memGb >= 32 ? 32768 : 16384;
    // Only register Ollama models that support native tool calling (OpenCode sends tools on every turn).
    const ocModels = (ocToolModels.length > 0
      ? ocToolModels.map((x) => ({ name: x.model.name, tag: x.tag }))
      : [ocFallback ?? getOpencodeFallbackModel(memGb, hw.memoryBandwidthGBs)]
    ).map((m) => ({ ...m, id: ctxVariantName(m.tag, ctx) }));
    const primaryId = ocModels[0].id;
    const config = {
      $schema: 'https://opencode.ai/config.json',
      provider: {
        ollama: {
          npm: '@ai-sdk/openai-compatible',
          name: 'Ollama (local)',
          options: { baseURL: 'http://127.0.0.1:11434/v1' },
          models: Object.fromEntries(
            ocModels.map((m) => [
              m.id,
              { name: `${shellSafeLabel(m.name)} (local, ${Math.round(ctx / 1024)}K)`, limit: { context: ctx, output: 8192 } },
            ])
          ),
        },
      },
      model: `ollama/${primaryId}`,
    };
    const configJson = JSON.stringify(config);

    if (isWindows) {
      note('# OpenCode via npm (installs Node.js LTS with winget first if needed)');
      both(
        `if (!(Get-Command opencode -ErrorAction SilentlyContinue)) { if (!(Get-Command npm -ErrorAction SilentlyContinue)) { winget install -e --id OpenJS.NodeJS.LTS ${WINGET_FLAGS}; ${PS_REFRESH_PATH} }; npm install -g opencode-ai }`,
        PS_REFRESH_PATH,
        '$env:Path = "$env:APPDATA\\npm;$env:Path"',
        '$oc = "$env:USERPROFILE\\.config\\opencode"; New-Item -ItemType Directory -Force -Path $oc | Out-Null'
      );
      note(`# Give each tool-capable coding model a ${ctx}-token context window (Ollama's default is too small for agents)`);
      for (const m of ocModels) {
        both(
          `[IO.File]::WriteAllText("$oc\\${m.id}.Modelfile", "FROM ${m.tag}\`nPARAMETER num_ctx ${ctx}\`n")`,
          `ollama create ${m.id} -f "$oc\\${m.id}.Modelfile"`
        );
      }
      note('# Point OpenCode at your local Ollama models (an existing opencode.json is backed up first)');
      both(
        'if (Test-Path "$oc\\opencode.json") { Copy-Item "$oc\\opencode.json" "$oc\\opencode.json.bak" -Force }',
        `[IO.File]::WriteAllText("$oc\\opencode.json", '${configJson}')`,
        'opencode'
      );
    } else {
      both(
        '{ command -v opencode >/dev/null || curl -fsSL https://opencode.ai/install | bash; }',
        'export PATH="$HOME/.opencode/bin:$HOME/.local/bin:$PATH"',
        'mkdir -p "$HOME/.config/opencode"'
      );
      note(`# Give each tool-capable coding model a ${ctx}-token context window (Ollama's default is too small for agents)`);
      for (const m of ocModels) {
        both(
          `printf 'FROM %s\\nPARAMETER num_ctx %s\\n' '${m.tag}' '${ctx}' > "$HOME/.config/opencode/${m.id}.Modelfile"`,
          `ollama create ${m.id} -f "$HOME/.config/opencode/${m.id}.Modelfile"`
        );
      }
      note('# Point OpenCode at your local Ollama models (an existing opencode.json is backed up first)');
      both(
        '{ [ ! -f "$HOME/.config/opencode/opencode.json" ] || cp "$HOME/.config/opencode/opencode.json" "$HOME/.config/opencode/opencode.json.bak"; }',
        `printf '%s\\n' '${configJson}' > "$HOME/.config/opencode/opencode.json"`,
        'opencode'
      );
    }
  } else {
    // custom-web-ui: write local-ai.html into a dedicated folder and serve ONLY that folder on loopback.
    const b64 = toBase64Utf8(customUiStarterHtml);
    if (isWindows) {
      const dir = '$d = "$HOME\\my-local-ai"; New-Item -ItemType Directory -Force -Path $d | Out-Null';
      const py = `if (!(Get-Command py -ErrorAction SilentlyContinue)) { winget install -e --id Python.Python.3.12 ${WINGET_FLAGS}; ${PS_REFRESH_PATH} }`;
      const serve = `py -3 -m http.server ${port} --bind 127.0.0.1 --directory "$d"`;
      const open = `Write-Host "Open ${customUiUrl} in your browser (Ctrl+C stops the server)"`;
      S.push(py, dir, "@'", customUiStarterHtml, "'@ | Set-Content -Encoding UTF8 \"$d\\local-ai.html\"", open, serve);
      O.push(py, dir, `[IO.File]::WriteAllBytes("$d\\local-ai.html", [Convert]::FromBase64String('${b64}'))`, open, serve);
    } else {
      const dir = 'mkdir -p "$HOME/my-local-ai"';
      const serve = `python3 -m http.server ${port} --bind 127.0.0.1 --directory "$HOME/my-local-ai"`;
      const open = `echo "Open ${customUiUrl} in your browser (Ctrl+C stops the server)"`;
      S.push(dir, "cat > \"$HOME/my-local-ai/local-ai.html\" <<'HTML'", customUiStarterHtml, 'HTML', open, serve);
      O.push(dir, `printf '%s' '${b64}' | base64 --decode > "$HOME/my-local-ai/local-ai.html"`, open, serve);
    }
  }

  const header = isWindows
    ? [
        '# selfhost.world Local AI Stack Installer (Windows PowerShell)',
        `# Run with: powershell -ExecutionPolicy Bypass -File .\\${scriptFilename}`,
        `# Target Device: ${hw.name}`,
        `# Interface: ${iface.name} (${interfaceTarget})`,
      ]
    : [
        '#!/usr/bin/env bash',
        'set -euo pipefail',
        '# selfhost.world Local AI Stack Installer',
        `# Run with: bash ${scriptFilename}`,
        `# Target Device: ${hw.name}`,
        `# Interface: ${iface.name} (${interfaceTarget})`,
      ];

  const downloadScript = [...header, ...S, ''].join('\n');
  const oneLineCommand = isWindows ? O.join('; ') : O.join(' && ');

  const apiSnippet = `// Talk directly to your local stack (OpenAI-compatible, $0, 100% offline)
const res = await fetch("http://127.0.0.1:11434/v1/chat/completions", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    model: "${primaryChatTag}",
    messages: [{ role: "user", content: "Explain quantum tunneling simply." }],
  }),
});
if (!res.ok) throw new Error("Ollama returned HTTP " + res.status);
const data = await res.json();
console.log(data.choices[0].message.content);`;

  return {
    oneLineCommand,
    downloadScript,
    scriptFilename,
    // Callers append "/local-ai.html" for the custom UI, so expose the server root there.
    openTarget: interfaceId === 'custom-web-ui' ? `http://127.0.0.1:${port}` : iface.localUrl,
    totalDownloadGb,
    peakMemoryGb,
    verdictLabel,
    verdictTone,
    customUiStarterHtml,
    apiSnippet,
  };
}

export type CompanionAppInfo = { name: string; url: string; actionLabel: string };

/** Where to get the free companion app for models the main UI cannot run directly. */
export function getCompanionAppInfo(
  model: ModelEntry,
  interfaceId: InterfaceChoiceId,
  os: HostOS
): CompanionAppInfo | null {
  if (model.modality === 'image' || model.modality === 'video') {
    return os === 'macos'
      ? { name: 'Draw Things', url: 'https://drawthings.ai', actionLabel: 'Get Draw Things' }
      : { name: 'ComfyUI', url: 'https://www.comfy.org', actionLabel: 'Get ComfyUI' };
  }
  if (model.modality === 'audio') {
    const isStt =
      model.slug.startsWith('whisper') ||
      model.slug.includes('parakeet') ||
      model.slug.includes('moonshine');
    if (isStt) {
      if (interfaceId === 'anythingllm') return null;
      return {
        name: 'Vibe',
        url: 'https://thewh1teagle.github.io/vibe',
        actionLabel: 'Get Vibe',
      };
    }
    return {
      name: 'Audiblez',
      url: 'https://github.com/santinic/audiblez',
      actionLabel: 'Get Audiblez',
    };
  }
  return null;
}
