import type { ModelEntry, QuantTier, RuntimeId } from '../types/model';
import type { HardwareProfile, PairingPreferences } from '../types/hardware';
import { DEFAULT_PAIRING_PREFS } from './hardwarePresets';
import { evaluateQuantFit } from './pairing';

export interface RuntimeRecipe {
  runtime: RuntimeId;
  label: string;
  badge?: string;
  installCmd: string;
  runCmd: string;
  notes: string;
}

const RUNTIME_LABELS: Record<RuntimeId, string> = {
  ollama: 'Ollama',
  llamacpp: 'llama.cpp',
  mlx: 'MLX (Apple Silicon)',
  vllm: 'vLLM',
  lmstudio: 'LM Studio',
  sglang: 'SGLang',
  comfyui: 'ComfyUI',
  openwebui: 'Open WebUI',
};

function getOllamaInstall(os: HardwareProfile['os']): string {
  if (os === 'macos') return 'brew install ollama && brew services start ollama  # or the app from https://ollama.com/download';
  if (os === 'windows') return 'winget install Ollama.Ollama';
  return 'curl -fsSL https://ollama.com/install.sh | sh';
}

function getUvInstall(os: HardwareProfile['os']): string {
  return os === 'windows'
    ? 'irm https://astral.sh/uv/install.ps1 | iex'
    : 'curl -LsSf https://astral.sh/uv/install.sh | sh';
}

/** True when llama.cpp is built from source (binary lands in ./build/bin, not on PATH). */
function llamaCppFromSource(hw: HardwareProfile): boolean {
  if (hw.os === 'macos') return false;
  if (hw.backend === 'cuda' || hw.backend === 'rocm') return true;
  return hw.os !== 'windows';
}

function getLlamaCppInstall(hw: HardwareProfile): string {
  if (hw.os === 'macos') return 'brew install llama.cpp';
  const clone = 'git clone https://github.com/ggml-org/llama.cpp && cd llama.cpp';
  if (hw.backend === 'cuda') {
    return `# Build with CUDA (run the server from this llama.cpp folder):\n${clone} && cmake -B build -DGGML_CUDA=ON && cmake --build build --config Release -j`;
  }
  if (hw.backend === 'rocm') {
    return `# Build with ROCm/HIP (run the server from this llama.cpp folder):\n${clone} && cmake -B build -DGGML_HIP=ON && cmake --build build --config Release -j`;
  }
  if (hw.os === 'windows') return 'winget install ggml.llamacpp';
  return `${clone} && cmake -B build && cmake --build build --config Release -j`;
}

function getLlamaServerBin(hw: HardwareProfile): string {
  if (!llamaCppFromSource(hw)) return 'llama-server';
  return hw.os === 'windows' ? '.\\build\\bin\\Release\\llama-server.exe' : './build/bin/llama-server';
}

function pickGgufQuantFlag(quant: QuantTier): string {
  if (quant.hfGgufFile) return quant.hfGgufFile;
  if (quant.format.startsWith('MLX') || quant.format === 'AWQ-4bit' || quant.format === 'NF4') {
    return 'Q4_K_M';
  }
  if (quant.format === 'GGUF-Q4') return 'Q4_K_M';
  if (quant.format === 'GGUF-Q8') return 'Q8_0';
  return quant.format;
}

/** Strip vLLM flags that no longer exist and fix the Qwen3 reasoning parser. */
function normalizeVllmFlags(model: ModelEntry, flags: string): string {
  let out = flags.replace(/\s*--enable-reasoning\b/g, '');
  const isQwen3 = model.slug.startsWith('qwen3') || /^qwen3/i.test(model.family ?? '');
  if (isQwen3) out = out.replace(/--reasoning-parser\s+deepseek_r1/g, '--reasoning-parser qwen3');
  return out.trim();
}

export function generateRuntimeRecipes(
  model: ModelEntry,
  quant: QuantTier,
  hw: HardwareProfile,
  prefs: PairingPreferences = DEFAULT_PAIRING_PREFS
): RuntimeRecipe[] {
  const evalResult = evaluateQuantFit(model, quant, hw, prefs);
  const ctx = evalResult.memory.effectiveContext || model.defaultContextLength || 8192;
  const isEmbedding = model.modality === 'embedding';
  const isWindows = hw.os === 'windows';
  const recipes: RuntimeRecipe[] = [];

  // Sort runtimes to highlight the best match for the user's hardware first
  const orderedRuntimes = [...model.runtimes].sort((a, b) => {
    const score = (r: RuntimeId): number => {
      if (hw.backend === 'metal' && r === 'mlx') return 10;
      if (r === 'comfyui' && (model.modality === 'image' || model.modality === 'video')) return 10;
      if (hw.gpuCount > 1 && (r === 'vllm' || r === 'sglang')) return 9;
      if (r === 'ollama') return 8;
      if (r === 'llamacpp') return 7;
      if (r === 'lmstudio') return 6;
      if (r === 'vllm') return 5;
      if (r === 'sglang') return 4;
      if (r === 'openwebui') return 2;
      return 1;
    };
    return score(b) - score(a);
  });

  for (const runtime of orderedRuntimes) {
    if (runtime === 'ollama') {
      // Never fabricate a tag: skip Ollama when the model has no verified library tag.
      const tag = quant.ollamaTag || model.runtimeSpec.ollamaTag;
      if (!tag) continue;
      const envParts: string[] = [];
      if (prefs.kvCacheQuant !== 'fp16') {
        envParts.push(`OLLAMA_FLASH_ATTENTION=1`, `OLLAMA_KV_CACHE_TYPE=${prefs.kvCacheQuant}`);
      }
      const envPrefix = envParts.length > 0 ? `${envParts.join(' ')} ` : '';
      const baseRun = isEmbedding
        ? `ollama pull ${tag}\ncurl http://127.0.0.1:11434/api/embed -d '{"model":"${tag}","input":"Self-hosting open-weights AI"}'`
        : `${envPrefix}ollama run ${tag}`;
      // Never force HSA_OVERRIDE_GFX_VERSION: the right value depends on the card (10.3.0 RDNA2, 11.0.0 RDNA3, none on supported GPUs).
      const runCmd =
        hw.backend === 'rocm' && !isEmbedding
          ? `${baseRun}\n# Only if Ollama ignores an AMD GPU outside the official ROCm list, retry with your card's value, e.g.:\n# HSA_OVERRIDE_GFX_VERSION=10.3.0 ollama serve   (RDNA2; RDNA3 uses 11.0.0)`
          : baseRun;

      recipes.push({
        runtime,
        label: RUNTIME_LABELS[runtime],
        badge: hw.backend === 'cpu' ? 'Easiest' : '1-Command',
        installCmd: getOllamaInstall(hw.os),
        runCmd,
        notes:
          (ctx > 4096 && !isEmbedding
            ? `Defaults to 4K context in Ollama; set /set parameter num_ctx ${ctx} inside the prompt or via Modelfile.`
            : 'Automatically selects Metal (macOS), CUDA (NVIDIA), ROCm (AMD), or CPU.'),
      });
    } else if (runtime === 'llamacpp') {
      const ggufRepo = quant.hfGgufRepo || model.runtimeSpec.hfGgufRepo;
      // llama-server -hf needs a real GGUF repo; skip rather than point at safetensors weights.
      if (!ggufRepo) continue;
      const quantTag = pickGgufQuantFlag(quant);
      const ngl =
        hw.backend === 'cpu'
          ? '0'
          : evalResult.memory.gpuOffloadRatio >= 0.99
          ? '99'
          : String(Math.max(8, Math.round(evalResult.memory.gpuOffloadRatio * 48)));
      const kvFlags =
        prefs.kvCacheQuant === 'fp16' || isEmbedding
          ? ''
          : ` -ctk ${prefs.kvCacheQuant} -ctv ${prefs.kvCacheQuant}`;
      const extra = model.runtimeSpec.llamaCppExtraFlags ? ` ${model.runtimeSpec.llamaCppExtraFlags}` : '';
      const ctxFlag = ctx > 0 ? ` -c ${ctx}` : '';
      const faFlag = hw.backend !== 'cpu' ? ' -fa on' : '';
      const embedFlag = isEmbedding ? ' --embedding' : '';
      const nl = isWindows ? ' `\n  ' : ' \\\n  ';

      const runCmd = `${getLlamaServerBin(hw)}${nl}-hf ${ggufRepo}:${quantTag}${nl}-ngl ${ngl}${ctxFlag}${faFlag}${kvFlags}${embedFlag}${extra}${nl}--host 127.0.0.1 --port 8080`;

      recipes.push({
        runtime,
        label: RUNTIME_LABELS[runtime],
        badge: evalResult.status === 'partial-offload' ? 'Best for Offload' : 'Fast & Lean',
        installCmd: getLlamaCppInstall(hw),
        runCmd,
        notes: isEmbedding
          ? 'Serves an OpenAI-compatible /v1/embeddings endpoint at http://127.0.0.1:8080.'
          : hw.backend === 'cpu'
          ? 'Runs with -ngl 0 on CPU threads; serves an OpenAI-compatible API + built-in web UI at http://127.0.0.1:8080.'
          : evalResult.memory.gpuOffloadRatio < 0.99
          ? `Partial offload tuned to -ngl ${ngl} layers on GPU; adjust upward or downward based on free VRAM.`
          : 'Serves an OpenAI-compatible API and clean built-in chat UI at http://127.0.0.1:8080.',
      });
    } else if (runtime === 'mlx') {
      // Never fabricate an mlx-community repo name: only show MLX when one is on file.
      const mlxRepo = quant.mlxRepo || model.runtimeSpec.mlxRepo;
      if (!mlxRepo || isEmbedding) continue;
      const isApple = hw.backend === 'metal';
      recipes.push({
        runtime,
        label: RUNTIME_LABELS[runtime],
        badge: isApple ? 'Native Metal' : 'macOS Only',
        installCmd: 'uv tool install mlx-lm  # requires uv: curl -LsSf https://astral.sh/uv/install.sh | sh',
        runCmd: `mlx_lm.server --model ${mlxRepo} --host 127.0.0.1 --port 8080 --max-tokens 4096`,
        notes: isApple
          ? 'Fastest native Apple Silicon runtime with zero-copy unified memory and OpenAI-compatible endpoint.'
          : 'Requires Apple Silicon (M1–M4) macOS. Shown for reference if you also run on a Mac.',
      });
    } else if (runtime === 'vllm') {
      const tpFlag = hw.gpuCount > 1 ? ` \\\n  --tensor-parallel-size ${hw.gpuCount}` : '';
      const quantFlag =
        quant.format === 'AWQ-4bit'
          ? ' \\\n  --quantization awq'
          : quant.format === 'FP8'
          ? ' \\\n  --quantization fp8'
          : '';
      const kvFlag = prefs.kvCacheQuant !== 'fp16' && !isEmbedding ? ' \\\n  --kv-cache-dtype fp8' : '';
      const extraFlags = model.runtimeSpec.vllmExtraFlags
        ? normalizeVllmFlags(model, model.runtimeSpec.vllmExtraFlags)
        : '';
      const extra = extraFlags ? ` \\\n  ${extraFlags}` : '';
      const taskFlag = isEmbedding ? ' \\\n  --task embed' : '';
      const maxLenFlag = ctx > 0 ? ` \\\n  --max-model-len ${ctx}` : '';
      const installCmd =
        hw.backend === 'rocm'
          ? 'uv venv .venv && uv pip install --python .venv vllm --extra-index-url https://wheels.vllm.ai/rocm/'
          : 'uv venv .venv && uv pip install --python .venv -U vllm';

      recipes.push({
        runtime,
        label: RUNTIME_LABELS[runtime],
        badge: hw.gpuCount > 1 ? `TP=${hw.gpuCount}` : 'Production',
        installCmd,
        runCmd: `.venv/bin/vllm serve ${model.runtimeSpec.hfRepo}${taskFlag}${tpFlag}${quantFlag}${maxLenFlag}${kvFlag}${extra} \\\n  --gpu-memory-utilization 0.90 --host 127.0.0.1 --port 8000`,
        notes:
          hw.backend === 'metal' || hw.backend === 'cpu'
            ? 'vLLM targets Linux NVIDIA CUDA / AMD ROCm GPUs for high-concurrency continuous batching.'
            : 'Production OpenAI-compatible server with PagedAttention and continuous batching.',
      });
    } else if (runtime === 'sglang') {
      const tpFlag = hw.gpuCount > 1 ? ` --tp ${hw.gpuCount}` : '';
      const ctxFlag = ctx > 0 ? ` --context-length ${ctx}` : '';
      const embedFlag = isEmbedding ? ' --is-embedding' : '';
      recipes.push({
        runtime,
        label: RUNTIME_LABELS[runtime],
        badge: 'High Throughput',
        installCmd: 'uv venv .venv && uv pip install --python .venv "sglang[all]"',
        runCmd: `.venv/bin/python3 -m sglang.launch_server \\\n  --model-path ${model.runtimeSpec.hfRepo}${tpFlag}${ctxFlag}${embedFlag} \\\n  --host 127.0.0.1 --port 30000`,
        notes: 'RadixAttention prefix caching excels for multi-turn agents, system prompts, and structured JSON output.',
      });
    } else if (runtime === 'lmstudio') {
      const ggufRepo = quant.hfGgufRepo || model.runtimeSpec.hfGgufRepo || model.runtimeSpec.hfRepo;
      const quantTag = pickGgufQuantFlag(quant);
      recipes.push({
        runtime,
        label: RUNTIME_LABELS[runtime],
        badge: 'Desktop GUI',
        installCmd: isWindows
          ? 'irm https://lmstudio.ai/install.ps1 | iex  # lms CLI; desktop app: winget install -e --id ElementLabs.LMStudio'
          : hw.os === 'macos'
          ? 'brew install --cask lm-studio && curl -fsSL https://lmstudio.ai/install.sh | bash  # app + lms CLI'
          : 'mkdir -p "$HOME/Applications" && curl -fL https://lmstudio.ai/download/latest/linux/x64 -o "$HOME/Applications/LM-Studio.AppImage" && chmod +x "$HOME/Applications/LM-Studio.AppImage" && curl -fsSL https://lmstudio.ai/install.sh | bash',
        runCmd: `lms get https://huggingface.co/${ggufRepo}@${quantTag.toLowerCase()} -y\nlms server start --port 1234`,
        notes: 'Polished GUI with built-in model search and GPU offload slider; lms server exposes an OpenAI-compatible API on 127.0.0.1:1234 and loads the model on first request.',
      });
    } else if (runtime === 'comfyui') {
      const vramFlag =
        evalResult.status === 'partial-offload' || evalResult.status === 'tight-fit'
          ? ' --lowvram'
          : hw.backend === 'cpu'
          ? ' --cpu'
          : '';
      const notes =
        model.runtimeSpec.comfyuiNotes ||
        `Download ${quant.format} weights from huggingface.co/${model.runtimeSpec.hfRepo} into ComfyUI/models/diffusion_models/.`;
      const venvPython = isWindows ? '.venv\\Scripts\\python' : '.venv/bin/python';
      recipes.push({
        runtime,
        label: RUNTIME_LABELS[runtime],
        badge: 'Node Workflow',
        installCmd:
          'git clone https://github.com/comfyanonymous/ComfyUI.git && cd ComfyUI && uv venv .venv && uv pip install --python .venv torch torchvision torchaudio && uv pip install --python .venv -r requirements.txt',
        runCmd: `# Place weights from ${model.runtimeSpec.hfRepo} (${quant.format}) in models/\n${venvPython} main.py --listen 127.0.0.1 --port 8188${vramFlag}`,
        notes,
      });
    } else if (runtime === 'openwebui') {
      const tag = quant.ollamaTag || model.runtimeSpec.ollamaTag;
      const serve = 'uvx --python 3.11 open-webui serve --host 127.0.0.1 --port 8080';
      recipes.push({
        runtime,
        label: RUNTIME_LABELS[runtime],
        badge: 'ChatGPT-like UI',
        installCmd: `${getUvInstall(hw.os)}  # uv runs Open WebUI without system pip`,
        runCmd: tag ? `ollama pull ${tag}\n${serve}` : serve,
        notes:
          'Self-hosted web interface with RAG document uploads on top of Ollama, bound to 127.0.0.1:8080 (first run downloads ~1-2 GB of Python wheels).',
      });
    }
  }

  // If model has a dedicated custom CLI (e.g. faster-whisper, kokoro, diffusers) and no recipes, show it
  if (model.runtimeSpec.customCli && recipes.length === 0) {
    recipes.push({
      runtime: 'comfyui',
      label: 'Python / CLI',
      badge: 'Direct',
      installCmd: '# Install Python 3.11+ with PyTorch for your accelerator',
      runCmd: model.runtimeSpec.customCli,
      notes: 'Direct local inference snippet.',
    });
  }

  return recipes;
}
