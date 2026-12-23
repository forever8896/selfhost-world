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
  if (os === 'macos') return 'brew install ollama && ollama serve';
  if (os === 'windows') return 'winget install Ollama.Ollama';
  return 'curl -fsSL https://ollama.com/install.sh | sh';
}

function getLlamaCppInstall(hw: HardwareProfile): string {
  if (hw.os === 'macos') return 'brew install llama.cpp';
  if (hw.backend === 'cuda') {
    return '# Linux/CUDA prebuilt or build from source:\ngit clone https://github.com/ggml-org/llama.cpp && cmake -B build -DGGML_CUDA=ON && cmake --build build -j';
  }
  if (hw.backend === 'rocm') {
    return '# Linux/ROCm:\ngit clone https://github.com/ggml-org/llama.cpp && cmake -B build -DGGML_HIP=ON && cmake --build build -j';
  }
  if (hw.os === 'windows') return 'winget install ggml.llamacpp';
  return 'git clone https://github.com/ggml-org/llama.cpp && cmake -B build && cmake --build build -j';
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

export function generateRuntimeRecipes(
  model: ModelEntry,
  quant: QuantTier,
  hw: HardwareProfile,
  prefs: PairingPreferences = DEFAULT_PAIRING_PREFS
): RuntimeRecipe[] {
  const evalResult = evaluateQuantFit(model, quant, hw, prefs);
  const ctx = evalResult.memory.effectiveContext || model.defaultContextLength || 8192;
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
    // Only show MLX on Apple Silicon (or keep with clear macOS note if explicitly requested? Show with Apple-only badge)
    if (runtime === 'ollama') {
      const tag = quant.ollamaTag || model.runtimeSpec.ollamaTag || `${model.slug}:latest`;
      const envParts: string[] = [];
      if (prefs.kvCacheQuant !== 'fp16') {
        envParts.push(`OLLAMA_FLASH_ATTENTION=1`, `OLLAMA_KV_CACHE_TYPE=${prefs.kvCacheQuant}`);
      }
      if (hw.backend === 'rocm') {
        envParts.push('HSA_OVERRIDE_GFX_VERSION=11.0.0');
      }
      const envPrefix = envParts.length > 0 ? `${envParts.join(' ')} ` : '';
      const runCmd =
        model.modality === 'embedding'
          ? `ollama pull ${tag}\ncurl http://localhost:11434/api/embed -d '{"model":"${tag}","input":"Self-hosting open-weights AI"}'`
          : `${envPrefix}ollama run ${tag}`;

      recipes.push({
        runtime,
        label: RUNTIME_LABELS[runtime],
        badge: hw.backend === 'cpu' ? 'Easiest' : '1-Command',
        installCmd: getOllamaInstall(hw.os),
        runCmd,
        notes:
          ctx > 4096 && model.modality !== 'embedding'
            ? `Defaults to 4K context in Ollama; set /set parameter num_ctx ${ctx} inside the prompt or via Modelfile.`
            : 'Automatically selects Metal (macOS), CUDA (NVIDIA), ROCm (AMD), or CPU.',
      });
    } else if (runtime === 'llamacpp') {
      const ggufRepo = quant.hfGgufRepo || model.runtimeSpec.hfGgufRepo || model.runtimeSpec.hfRepo;
      const quantTag = pickGgufQuantFlag(quant);
      const ngl =
        hw.backend === 'cpu'
          ? '0'
          : evalResult.memory.gpuOffloadRatio >= 0.99
          ? '99'
          : String(Math.max(8, Math.round(evalResult.memory.gpuOffloadRatio * 48)));
      const kvFlags =
        prefs.kvCacheQuant === 'fp16'
          ? ''
          : ` -ctk ${prefs.kvCacheQuant} -ctv ${prefs.kvCacheQuant}`;
      const extra = model.runtimeSpec.llamaCppExtraFlags ? ` ${model.runtimeSpec.llamaCppExtraFlags}` : '';
      const ctxFlag = ctx > 0 ? ` -c ${ctx}` : '';
      const faFlag = hw.backend !== 'cpu' ? ' -fa' : '';

      const runCmd = `llama-server \\\n  -hf ${ggufRepo}:${quantTag} \\\n  -ngl ${ngl}${ctxFlag}${faFlag}${kvFlags}${extra} \\\n  --host 0.0.0.0 --port 8080`;

      recipes.push({
        runtime,
        label: RUNTIME_LABELS[runtime],
        badge: evalResult.status === 'partial-offload' ? 'Best for Offload' : 'Fast & Lean',
        installCmd: getLlamaCppInstall(hw),
        runCmd,
        notes:
          hw.backend === 'cpu'
            ? 'Runs with -ngl 0 on CPU threads; serves an OpenAI-compatible API + built-in web UI at http://localhost:8080.'
            : evalResult.memory.gpuOffloadRatio < 0.99
            ? `Partial offload tuned to -ngl ${ngl} layers on GPU; adjust upward or downward based on free VRAM.`
            : 'Serves an OpenAI-compatible API and clean built-in chat UI at http://localhost:8080.',
      });
    } else if (runtime === 'mlx') {
      const mlxRepo = quant.mlxRepo || model.runtimeSpec.mlxRepo || `mlx-community/${model.slug}-4bit`;
      const isApple = hw.backend === 'metal';
      recipes.push({
        runtime,
        label: RUNTIME_LABELS[runtime],
        badge: isApple ? 'Native Metal' : 'macOS Only',
        installCmd: 'uv tool install mlx-lm  # requires uv: curl -LsSf https://astral.sh/uv/install.sh | sh',
        runCmd: `mlx_lm.server --model ${mlxRepo} --port 8080 --max-tokens 4096`,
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
      const kvFlag = prefs.kvCacheQuant !== 'fp16' ? ' \\\n  --kv-cache-dtype fp8' : '';
      const extra = model.runtimeSpec.vllmExtraFlags ? ` \\\n  ${model.runtimeSpec.vllmExtraFlags}` : '';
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
        runCmd: `vllm serve ${model.runtimeSpec.hfRepo}${tpFlag}${quantFlag}${maxLenFlag}${kvFlag}${extra} \\\n  --gpu-memory-utilization 0.90 --port 8000`,
        notes:
          hw.backend === 'metal' || hw.backend === 'cpu'
            ? 'vLLM targets Linux NVIDIA CUDA / AMD ROCm GPUs for high-concurrency continuous batching.'
            : 'Production OpenAI-compatible server with PagedAttention and continuous batching.',
      });
    } else if (runtime === 'sglang') {
      const tpFlag = hw.gpuCount > 1 ? ` --tp ${hw.gpuCount}` : '';
      const ctxFlag = ctx > 0 ? ` --context-length ${ctx}` : '';
      recipes.push({
        runtime,
        label: RUNTIME_LABELS[runtime],
        badge: 'High Throughput',
        installCmd: 'uv venv .venv && uv pip install --python .venv "sglang[all]"',
        runCmd: `python3 -m sglang.launch_server \\\n  --model-path ${model.runtimeSpec.hfRepo}${tpFlag}${ctxFlag} \\\n  --host 0.0.0.0 --port 30000`,
        notes: 'RadixAttention prefix caching excels for multi-turn agents, system prompts, and structured JSON output.',
      });
    } else if (runtime === 'lmstudio') {
      const ggufRepo = quant.hfGgufRepo || model.runtimeSpec.hfGgufRepo || model.runtimeSpec.hfRepo;
      const quantTag = pickGgufQuantFlag(quant);
      recipes.push({
        runtime,
        label: RUNTIME_LABELS[runtime],
        badge: 'Desktop GUI',
        installCmd: '# Download from https://lmstudio.ai and enable `lms` CLI in settings',
        runCmd: `lms get ${ggufRepo}@${quantTag.toLowerCase()}\nlms load ${model.slug} --context-length ${ctx || 8192}\nlms server start --port 1234`,
        notes: 'Polished GUI with built-in model search, GPU offload slider, and local OpenAI-compatible server.',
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
      recipes.push({
        runtime,
        label: RUNTIME_LABELS[runtime],
        badge: 'Node Workflow',
        installCmd:
          'git clone https://github.com/comfyanonymous/ComfyUI.git && cd ComfyUI && uv venv .venv && uv pip install --python .venv -r requirements.txt',
        runCmd: `# Place weights from ${model.runtimeSpec.hfRepo} (${quant.format}) in models/\npython main.py --listen 0.0.0.0 --port 8188${vramFlag}`,
        notes,
      });
    } else if (runtime === 'openwebui') {
      const tag = quant.ollamaTag || model.runtimeSpec.ollamaTag || model.slug;
      recipes.push({
        runtime,
        label: RUNTIME_LABELS[runtime],
        badge: 'ChatGPT-like UI',
        installCmd: 'uvx --python 3.11 open-webui serve --port 8080  # or run via Docker below',
        runCmd: `ollama pull ${tag}\ndocker run -d -p 3000:8080 --add-host=host.docker.internal:host-gateway \\\n  -v open-webui:/app/backend/data --name open-webui \\\n  ghcr.io/open-webui/open-webui:main`,
        notes: 'Self-hosted web interface with RAG document uploads, web search, and multi-user chat on top of Ollama or vLLM.',
      });
    }
  }

  // If model has a dedicated custom CLI (e.g. faster-whisper, kokoro, diffusers) and few recipes, include llama.cpp/custom note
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
