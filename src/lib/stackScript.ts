import type { ModelEntry } from '../types/model';
import type { HardwareProfile, PairingPreferences } from '../types/hardware';
import type { GeneratedStackBundle, InterfaceChoiceId } from '../types/cart';
import { INTERFACE_CHOICES } from '../types/cart';
import { evaluateModelPairing } from './pairing';
import { DEFAULT_PAIRING_PREFS } from './hardwarePresets';
import studioPySource from '../assets/studio.py?raw';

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
    for (const slug of candidates) {
      const m = bySlug.get(slug);
      if (!m) continue;
      const res = evaluateModelPairing(m, hw, prefs);
      if (res.bestStatus === 'runs-great' || res.bestStatus === 'tight-fit') {
        return slug;
      }
    }
    // Fallback to smallest valid candidate
    for (let i = candidates.length - 1; i >= 0; i--) {
      if (bySlug.has(candidates[i])) return candidates[i];
    }
    return allModels[0]?.slug ?? 'qwen3-8b';
  };

  const isCpuOnly = hw.backend === 'cpu';
  // On CPU-only hardware, avoid thinking-by-default Qwen3 for everyday chat so the
  // user does not wait 30-90s of silent <think> tokens before seeing their first word.
  const chatModel = isCpuOnly
    ? pickBestFitting(['llama-3-2-3b', 'smollm2-1-7b', 'gemma-3-4b'])
    : pickBestFitting(['qwen3-32b', 'gemma-3-27b', 'mistral-small-3-1-24b', 'gemma-3-12b', 'qwen3-8b', 'llama-3-2-3b', 'qwen3-4b', 'qwen3-1-7b']);
  const fastChat = isCpuOnly
    ? pickBestFitting(['llama-3-2-3b', 'smollm2-1-7b'])
    : pickBestFitting(['qwen3-30b-a3b', 'qwen3-8b', 'llama-3-2-3b', 'qwen3-4b']);
  const codingModel = pickBestFitting(['qwen3-coder-30b-a3b', 'qwen2-5-coder-32b', 'devstral-small-24b', 'qwen2-5-coder-14b', 'qwen2-5-coder-7b', 'qwen3-4b']);
  const reasoningModel = pickBestFitting(['qwq-32b', 'deepseek-r1-distill-qwen-32b', 'gpt-oss-20b', 'phi-4-reasoning-plus', 'deepseek-r1-distill-qwen-14b', 'qwen3-4b']);
  const visionModel = pickBestFitting(['qwen2-5-vl-72b', 'internvl3-14b', 'pixtral-12b', 'qwen2-5-vl-7b', 'gemma-3-4b']);
  const imageModel = pickBestFitting(['flux-1-schnell', 'sd-3-5-large', 'sdxl-1-0']);
  const embedModel = pickBestFitting(['qwen3-embedding-8b', 'bge-m3', 'nomic-embed-text-v1-5']);

  const dedupe = (slugs: string[]) => Array.from(new Set(slugs.filter((s) => bySlug.has(s))));

  return [
    {
      id: 'everyday-complete',
      name: 'Complete Personal AI Stack',
      tagline: 'Private chat, voice transcription, natural speech, and document answers—all wired into one lightweight local app.',
      interfaceId: 'openweights-studio',
      modelSlugs: dedupe([chatModel, 'whisper-large-v3-turbo', 'kokoro-82m', 'nomic-embed-text-v1-5']),
      includes: ['Chat Tab', 'Transcribe Tab', 'Voice / Read Aloud', 'Documents Tab'],
    },
    {
      id: 'coding-studio',
      name: 'Local Developer & Agent Rig',
      tagline: 'Autonomous coding assistant paired with fast reasoning and editor integration.',
      interfaceId: 'opencode',
      modelSlugs: dedupe([codingModel, reasoningModel, 'nomic-embed-text-v1-5']),
      includes: ['Code Generation', 'Deep Debugging', 'Repo Search', 'Terminal & IDE UI'],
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
      interfaceId: 'openweights-studio',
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
  const isWhisper = model.slug.startsWith('whisper');
  const isKokoro = model.slug === 'kokoro-82m';
  const isEmbed = model.modality === 'embedding';
  const isDiffusion = model.modality === 'image' || model.modality === 'video';

  if (interfaceId === 'openweights-studio') {
    if (isWhisper) return { label: 'Powers Transcribe tab & Mic', wiredInUi: true };
    if (isKokoro) return { label: 'Powers Voice tab & Read Aloud', wiredInUi: true };
    if (isEmbed) return { label: 'Powers Documents tab (PDF Q&A)', wiredInUi: true };
    if (isDiffusion) return { label: 'Use via Draw Things / ComfyUI', wiredInUi: false };
    return { label: 'Powers Chat tab', wiredInUi: true };
  }

  if (interfaceId === 'open-webui') {
    if (isWhisper) return { label: 'Audio CLI (use OpenWeights Studio for built-in tab)', wiredInUi: false };
    if (isKokoro) return { label: 'Voice CLI (use OpenWeights Studio for built-in tab)', wiredInUi: false };
    if (isEmbed) return { label: 'Powers document uploads', wiredInUi: true };
    if (isDiffusion) return { label: 'Use via Draw Things / ComfyUI', wiredInUi: false };
    return { label: 'Powers Chat dropdown', wiredInUi: true };
  }

  if (interfaceId === 'anythingllm') {
    if (isEmbed) return { label: 'Powers PDF & folder search', wiredInUi: true };
    if (isWhisper || isKokoro || isDiffusion) return { label: 'Not wired in AnythingLLM (use Studio)', wiredInUi: false };
    return { label: 'Powers workspace chat', wiredInUi: true };
  }

  if (interfaceId === 'opencode') {
    if (isEmbed) return { label: 'Repo search embeddings', wiredInUi: true };
    if (isWhisper || isKokoro || isDiffusion) return { label: 'Not used in terminal coder', wiredInUi: false };
    return { label: 'Powers coding agent', wiredInUi: true };
  }

  if (isWhisper || isKokoro || isDiffusion) {
    return { label: 'Separate tool (use OpenWeights Studio to wire in)', wiredInUi: false };
  }
  return { label: 'Powers chat interface', wiredInUi: true };
}

function getPublicStudioUrl(): string | null {
  if (typeof window !== 'undefined' && window.location?.protocol?.startsWith('http')) {
    const host = window.location.hostname || '';
    const isPrivateOrLocal =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('.on.boat.dev') ||
      host.endsWith('.local');
    if (!isPrivateOrLocal) {
      return `${window.location.origin}/studio.py`;
    }
  }
  return null;
}

export function generateStackBundle(
  models: ModelEntry[],
  interfaceId: InterfaceChoiceId,
  hw: HardwareProfile,
  prefs: PairingPreferences = DEFAULT_PAIRING_PREFS,
  options?: { studioUrl?: string }
): GeneratedStackBundle {
  const iface = INTERFACE_CHOICES.find((c) => c.id === interfaceId) ?? INTERFACE_CHOICES[0];
  const isWindows = hw.os === 'windows';
  const isMac = hw.os === 'macos';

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

  // Partition models into Ollama-pullable vs Python/ComfyUI audio/image extras
  const ollamaModels = evals
    .map((e) => ({ model: e.model, tag: getOllamaTag(e.model) }))
    .filter((x): x is { model: ModelEntry; tag: string } => Boolean(x.tag));

  const hasWhisper = models.some((m) => m.slug.startsWith('whisper'));
  const hasKokoro = models.some((m) => m.slug === 'kokoro-82m');
  const hasEmbed = models.some((m) => m.modality === 'embedding');
  const hasDiffusion = models.some((m) => m.modality === 'image' || m.modality === 'video');

  const primaryChatTag =
    ollamaModels.find((x) => x.model.modality !== 'embedding')?.tag ??
    ollamaModels[0]?.tag ??
    'llama3.2:3b';
  const primaryEmbedTag =
    ollamaModels.find((x) => x.model.modality === 'embedding')?.tag ??
    'nomic-embed-text:v1.5';

  const ollamaInstall = isMac
    ? '{ command -v ollama >/dev/null || brew install ollama; }'
    : isWindows
    ? 'if (!(Get-Command ollama -ErrorAction SilentlyContinue)) { winget install -e --id Ollama.Ollama }'
    : '{ command -v ollama >/dev/null || curl -fsSL https://ollama.com/install.sh | sh; }';

  const ollamaStart = isWindows
    ? '$env:OLLAMA_CONTEXT_LENGTH="8192"; Start-Process ollama -ArgumentList "serve" -WindowStyle Hidden -ErrorAction SilentlyContinue; Start-Sleep -Seconds 2'
    : '{ ollama list >/dev/null 2>&1 || { OLLAMA_CONTEXT_LENGTH=8192 ollama serve >/dev/null 2>&1 & sleep 2; }; }';

  const pullLines = ollamaModels.map((x) => `ollama pull ${x.tag}`);

  // Only install Python packages that the chosen interface actually wires up
  const wiresPythonExtras = interfaceId === 'openweights-studio';
  const pythonPackages: string[] = [];
  if (wiresPythonExtras) {
    if (hasWhisper) pythonPackages.push('faster-whisper');
    if (hasKokoro) pythonPackages.push('kokoro', 'soundfile');
    if (hasEmbed) pythonPackages.push('pypdf');
  }

  const needsUv = pythonPackages.length > 0 || interfaceId === 'open-webui';
  const uvBootstrap = isWindows
    ? 'if (!(Get-Command uv -ErrorAction SilentlyContinue)) { irm https://astral.sh/uv/install.ps1 | iex }; $env:Path = "$env:USERPROFILE\\.local\\bin;$env:Path"'
    : '{ command -v uv >/dev/null || curl -LsSf https://astral.sh/uv/install.sh | sh; } && export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$PATH"';

  const pythonVenvInstall =
    pythonPackages.length > 0
      ? isWindows
        ? `uv venv --python 3.11 --allow-existing "$env:USERPROFILE\\.openweights\\venv"; uv pip install --python "$env:USERPROFILE\\.openweights\\venv\\Scripts\\python.exe" ${pythonPackages.join(' ')}`
        : `uv venv --python 3.11 --allow-existing "$HOME/.openweights/venv" && uv pip install --python "$HOME/.openweights/venv/bin/python" ${pythonPackages.join(' ')}`
      : '';

  const extraSteps: string[] = [];
  if (pythonVenvInstall) {
    extraSteps.push(
      '# Isolated Python 3.11 environment via uv (powers Whisper, Kokoro & PDF extraction in OpenWeights Studio)',
      pythonVenvInstall
    );
  }
  if (hasDiffusion) {
    extraSteps.push('# For local image/video generation: install Draw Things (Mac) or ComfyUI');
  }

  const studioUrl = options?.studioUrl ?? getPublicStudioUrl();
  const scriptFilename = isWindows ? 'setup-my-local-ai.ps1' : 'setup-my-local-ai.sh';
  let interfaceLaunchOneLine = '';
  let interfaceLaunchBlock: string[] = [];

  if (interfaceId === 'openweights-studio') {
    const pyBinWin = pythonPackages.length > 0 ? '"$env:USERPROFILE\\.openweights\\venv\\Scripts\\python.exe"' : 'python';
    const pyBinUnix = pythonPackages.length > 0 ? '"$HOME/.openweights/venv/bin/python"' : 'python3';
    if (isWindows) {
      interfaceLaunchOneLine = studioUrl
        ? `New-Item -ItemType Directory -Force "$env:USERPROFILE\\.openweights" | Out-Null; Invoke-WebRequest -Uri "${studioUrl}" -OutFile "$env:USERPROFILE\\.openweights\\studio.py"; $env:OW_CHAT_MODEL="${primaryChatTag}"; $env:OW_EMBED_MODEL="${primaryEmbedTag}"; & ${pyBinWin} "$env:USERPROFILE\\.openweights\\studio.py" --port 8080`
        : '';
      interfaceLaunchBlock = [
        '# Write self-contained OpenWeights Local Studio (zero external download needed)',
        'New-Item -ItemType Directory -Force "$env:USERPROFILE\\.openweights" | Out-Null',
        "@'",
        studioPySource.trimEnd(),
        "'@ | Set-Content -Encoding UTF8 \"$env:USERPROFILE\\.openweights\\studio.py\"",
        `$env:OW_CHAT_MODEL="${primaryChatTag}"`,
        `$env:OW_EMBED_MODEL="${primaryEmbedTag}"`,
        `& ${pyBinWin} "$env:USERPROFILE\\.openweights\\studio.py" --port 8080`,
      ];
    } else {
      interfaceLaunchOneLine = studioUrl
        ? `mkdir -p "$HOME/.openweights" && curl -fsSL -b "" "${studioUrl}" -o "$HOME/.openweights/studio.py" && OW_CHAT_MODEL="${primaryChatTag}" OW_EMBED_MODEL="${primaryEmbedTag}" ${pyBinUnix} "$HOME/.openweights/studio.py" --port 8080`
        : '';
      interfaceLaunchBlock = [
        '# Write self-contained OpenWeights Local Studio (zero external download needed)',
        'mkdir -p "$HOME/.openweights"',
        "cat <<'OPENWEIGHTS_STUDIO_PY' > \"$HOME/.openweights/studio.py\"",
        studioPySource.trimEnd(),
        'OPENWEIGHTS_STUDIO_PY',
        `OW_CHAT_MODEL="${primaryChatTag}" OW_EMBED_MODEL="${primaryEmbedTag}" ${pyBinUnix} "$HOME/.openweights/studio.py" --port 8080`,
      ];
    }
  } else if (interfaceId === 'open-webui') {
    const leanTasks = hw.backend === 'cpu' || hw.systemRamGb <= 16;
    const baseFlags: [string, string][] = [
      ['WEBUI_AUTH', 'false'],
      ['ENABLE_PERSISTENT_CONFIG', 'false'],
      ['ENABLE_CALENDAR', 'false'],
      ['ENABLE_AUTOMATIONS', 'false'],
      ['ENABLE_NOTES', 'false'],
    ];
    if (leanTasks) {
      baseFlags.push(
        ['ENABLE_TITLE_GENERATION', 'false'],
        ['ENABLE_TAGS_GENERATION', 'false'],
        ['ENABLE_FOLLOW_UP_GENERATION', 'false']
      );
    }
    const openWebUiCmd = isWindows
      ? `${baseFlags.map(([k, v]) => `$env:${k}="${v}"`).join('; ')}; uvx --python 3.11 open-webui serve --port 8080`
      : `${baseFlags.map(([k, v]) => `${k}=${v}`).join(' ')} uvx --python 3.11 open-webui serve --port 8080`;
    interfaceLaunchOneLine = openWebUiCmd;
    interfaceLaunchBlock = [
      '# Launch Open WebUI (clean local chat at http://localhost:8080 — no login wall, no injected calendar/automation tools)',
      openWebUiCmd,
    ];
  } else if (interfaceId === 'lm-studio') {
    interfaceLaunchOneLine = isMac
      ? 'brew install --cask lm-studio && open -a "LM Studio"'
      : isWindows
      ? 'winget install -e --id ElementLabs.LMStudio'
      : 'echo "Download LM Studio from https://lmstudio.ai and load your models visually"';
    interfaceLaunchBlock = [
      '# Install and open LM Studio (native desktop app)',
      isMac
        ? 'brew install --cask lm-studio && open -a "LM Studio"'
        : isWindows
        ? 'winget install -e --id ElementLabs.LMStudio'
        : '# Download from https://lmstudio.ai',
      ...ollamaModels.slice(0, 2).map((x) => `# Optional CLI pull: lms get ${x.model.runtimeSpec.hfGgufRepo ?? x.model.runtimeSpec.hfRepo}`),
    ];
  } else if (interfaceId === 'anythingllm') {
    interfaceLaunchOneLine = isMac
      ? 'brew install --cask anythingllm && open -a "AnythingLLM"'
      : isWindows
      ? 'winget install -e --id MintplexLabs.AnythingLLM'
      : 'echo "Download AnythingLLM Desktop from https://anythingllm.com and select Ollama as provider"';
    interfaceLaunchBlock = [
      '# Install AnythingLLM Desktop (private PDF & notes workspace)',
      isMac
        ? 'brew install --cask anythingllm && open -a "AnythingLLM"'
        : isWindows
        ? 'winget install -e --id MintplexLabs.AnythingLLM'
        : '# Download from https://anythingllm.com',
      '# In AnythingLLM Settings -> LLM Provider -> choose Ollama (http://localhost:11434)',
    ];
  } else if (interfaceId === 'opencode') {
    interfaceLaunchOneLine = isWindows
      ? 'if (!(Get-Command opencode -ErrorAction SilentlyContinue)) { npm install -g opencode-ai }; $env:OLLAMA_HOST="http://127.0.0.1:11434"; opencode'
      : '{ command -v opencode >/dev/null || curl -fsSL https://opencode.ai/install | bash; } && export PATH="$HOME/.opencode/bin:$HOME/.local/bin:$PATH" && OLLAMA_HOST=http://127.0.0.1:11434 opencode';
    interfaceLaunchBlock = isWindows
      ? [
          '# Connect OpenCode terminal coding agent to your local Ollama server',
          'if (!(Get-Command opencode -ErrorAction SilentlyContinue)) { npm install -g opencode-ai }',
          '$env:OLLAMA_HOST="http://127.0.0.1:11434"',
          `# Primary coding model ready: ${primaryChatTag}`,
          'opencode',
        ]
      : [
          '# Connect OpenCode terminal coding agent to your local Ollama server',
          '{ command -v opencode >/dev/null || curl -fsSL https://opencode.ai/install | bash; }',
          'export PATH="$HOME/.opencode/bin:$HOME/.local/bin:$PATH"',
          'export OLLAMA_HOST=http://127.0.0.1:11434',
          `# Primary coding model ready: ${primaryChatTag}`,
          'opencode',
        ];
  } else {
    interfaceLaunchOneLine = isWindows
      ? '$env:OLLAMA_ORIGINS="*"; Start-Process ollama -ArgumentList "serve" -WindowStyle Hidden; python -m http.server 5500'
      : 'OLLAMA_ORIGINS="*" ollama serve >/tmp/ollama.log 2>&1 & python3 -m http.server 5500';
    interfaceLaunchBlock = isWindows
      ? [
          '# Start Ollama with browser CORS enabled + serve your custom local web UI',
          '$env:OLLAMA_ORIGINS="*"',
          'Start-Process ollama -ArgumentList "serve" -WindowStyle Hidden',
          'Start-Sleep -Seconds 2',
          "@'",
          buildStarterHtml(primaryChatTag),
          "'@ | Set-Content -Encoding UTF8 local-ai.html",
          'Write-Host "Open http://localhost:5500/local-ai.html in your browser"',
          'python -m http.server 5500',
        ]
      : [
          '# Start Ollama with browser CORS enabled + serve your custom local web UI',
          'OLLAMA_ORIGINS="*" ollama serve >/tmp/ollama.log 2>&1 &',
          'sleep 2',
          'cat <<\'HTML\' > local-ai.html',
          buildStarterHtml(primaryChatTag),
          'HTML',
          'echo "Open http://localhost:5500/local-ai.html in your browser"',
          'python3 -m http.server 5500',
        ];
  }

  const oneLineParts: string[] = [];
  if (ollamaModels.length > 0 && interfaceId !== 'lm-studio') {
    oneLineParts.push(ollamaInstall);
    oneLineParts.push(ollamaStart);
    oneLineParts.push(...pullLines);
  }
  if (needsUv) oneLineParts.push(uvBootstrap);
  if (pythonVenvInstall) oneLineParts.push(pythonVenvInstall);
  if (interfaceLaunchOneLine) oneLineParts.push(interfaceLaunchOneLine);

  const joiner = isWindows ? '; ' : ' && ';
  const useSelfContainedRunner = interfaceId === 'openweights-studio' && !studioUrl;
  const oneLineCommand = useSelfContainedRunner
    ? isWindows
      ? `powershell -ExecutionPolicy Bypass -File "$HOME\\Downloads\\${scriptFilename}"`
      : `bash ~/Downloads/${scriptFilename}`
    : oneLineParts.length > 0
    ? oneLineParts.join(joiner)
    : 'ollama run llama3.2:3b';

  const scriptHeader = isWindows
    ? [
        '# OpenWeights Local AI Stack Installer (Windows PowerShell)',
        `# Target Device: ${hw.name}`,
        `# Interface: ${iface.name} (${iface.localUrl})`,
        '',
      ]
    : [
        '#!/usr/bin/env bash',
        'set -euo pipefail',
        '# OpenWeights Local AI Stack Installer',
        `# Target Device: ${hw.name}`,
        `# Interface: ${iface.name} (${iface.localUrl})`,
        '',
      ];

  const scriptLines = [
    ...scriptHeader,
    ...(ollamaModels.length > 0 && interfaceId !== 'lm-studio'
      ? [
          '# 1. Ensure Ollama local engine is installed and running',
          ollamaInstall,
          ollamaStart,
          '',
          '# 2. Download every model in your stack',
          ...pullLines,
          '',
        ]
      : []),
    ...(needsUv
      ? [
          '# Ensure uv is installed (manages Python 3.11 & packages without system pip)',
          uvBootstrap,
          '',
        ]
      : []),
    ...(extraSteps.length > 0
      ? ['# Audio / Visual extras in your stack', ...extraSteps, '']
      : []),
    '# 3. Start your interaction interface',
    ...interfaceLaunchBlock,
    '',
  ];

  const customUiStarterHtml = buildStarterHtml(primaryChatTag);
  const apiSnippet = `// Talk directly to your local stack (OpenAI-compatible, $0, 100% offline)
const res = await fetch("http://localhost:11434/v1/chat/completions", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    model: "${primaryChatTag}",
    messages: [{ role: "user", content: "Explain quantum tunneling simply." }],
  }),
});
const data = await res.json();
console.log(data.choices[0].message.content);`;

  return {
    oneLineCommand,
    downloadScript: scriptLines.join('\n'),
    scriptFilename,
    openTarget: iface.localUrl,
    totalDownloadGb,
    peakMemoryGb,
    verdictLabel,
    verdictTone,
    customUiStarterHtml,
    apiSnippet,
  };
}

function buildStarterHtml(defaultModel: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>My Local AI</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 720px; margin: 40px auto; padding: 0 16px; background: #fafafa; color: #111; }
    #log { display: flex; flex-direction: column; gap: 12px; margin-bottom: 16px; }
    .msg { padding: 12px 14px; border-radius: 12px; background: #fff; border: 1px solid #e5e5e5; white-space: pre-wrap; }
    .user { background: #111; color: #fff; align-self: flex-end; }
    form { display: flex; gap: 8px; }
    input { flex: 1; padding: 10px 14px; border-radius: 999px; border: 1px solid #d4d4d8; font-size: 15px; }
    button { padding: 10px 18px; border-radius: 999px; border: 0; background: #111; color: #fff; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <h1>My Local AI (${defaultModel})</h1>
  <div id="log"></div>
  <form id="f"><input id="q" placeholder="Ask your local model anything..." autocomplete="off" /><button>Send</button></form>
  <script>
    const log = document.getElementById("log"), q = document.getElementById("q"), history = [];
    document.getElementById("f").onsubmit = async (e) => {
      e.preventDefault();
      const text = q.value.trim(); if (!text) return; q.value = "";
      history.push({ role: "user", content: text });
      log.innerHTML += '<div class="msg user">' + text.replace(/</g, "&lt;") + '</div>';
      const bot = document.createElement("div"); bot.className = "msg"; bot.textContent = "Thinking locally..."; log.appendChild(bot);
      const r = await fetch("http://localhost:11434/v1/chat/completions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "${defaultModel}", messages: history })
      });
      const d = await r.json();
      const reply = d.choices?.[0]?.message?.content || "Check that Ollama is running with OLLAMA_ORIGINS=*";
      history.push({ role: "assistant", content: reply });
      bot.textContent = reply;
    };
  </script>
</body>
</html>`;
}
