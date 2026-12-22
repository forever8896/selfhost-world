import type { GuideEntry } from '../../types/guide';

export const GUIDE_RUNTIMES: GuideEntry = {
  slug: 'choosing-a-runtime',
  title: 'Choosing a Runtime: Ollama, llama.cpp, MLX, vLLM, SGLang, LM Studio, ComfyUI & Open WebUI',
  subtitle:
    'A head-to-head comparison and decision tree across ease of use, OS/GPU support, multi-user batching, and the jobs each tool is actually best at.',
  category: 'Runtimes',
  readingTimeMin: 14,
  updatedDate: '2026-12',
  summary:
    'The local AI runtime landscape explained without jargon: what each of the eight most-used tools does, where it runs, whether it batches multiple users, and how to pick the right stack for a laptop, a Mac, a single GPU workstation, or a small team server. Includes copy-paste launch recipes and common configuration pitfalls.',
  keyTakeaways: [
    'Ollama and LM Studio are the fastest ways to start; llama.cpp’s `llama-server` is the same engine with full control over flags, KV cache quantization, and multi-GPU splits.',
    'MLX is the native Apple Silicon path when you want maximum Mac performance with Apple’s own kernels; llama.cpp remains more portable and feature-rich across backends.',
    'vLLM and SGLang are the real multi-user serving engines: continuous batching, PagedAttention/RadixAttention, tensor parallelism, and high GPU utilization. Ollama, LM Studio, and llama-server are best for one to a few users.',
    'ComfyUI is an image/video/audio generation front-end, not an LLM chat server; Open WebUI is a chat/RAG front-end that needs an inference engine behind it.',
    'Match the tool to the job: no single runtime wins on ease, portability, throughput, and modality at once.',
  ],
  sections: [
    {
      id: 'runtime-landscape',
      heading: 'The Landscape in One Minute',
      paragraphs: [
        'People often compare tools that occupy different layers of the stack. Inference engines load weights and generate tokens: llama.cpp, Ollama (which wraps llama.cpp), MLX, vLLM, SGLang, and LM Studio (which wraps llama.cpp and MLX). Front-ends let you interact with them: Open WebUI for chat and RAG, ComfyUI for diffusion media, LM Studio’s GUI for model management. Understanding the layer prevents most “which is best” confusion.',
        'The second split is workload shape. Single-user interactive chat cares about time-to-first-token, tokens per second for one stream, low setup friction, and memory efficiency. Team or API serving cares about throughput across concurrent requests, fair scheduling, prefix caching, and observability. Almost every surprising benchmark result comes from measuring one workload with a tool built for the other.',
        'The third split is hardware and OS. NVIDIA on Linux gets the widest support (CUDA, FP8, tensor parallelism, FlashInfer). Apple Silicon runs best on MLX or llama.cpp/Metal. Windows adds LM Studio and Ollama convenience but limits some multi-GPU serving stacks. AMD and Intel GPUs work through ROCm/Vulkan/SYCL in llama.cpp and partially in vLLM.',
      ],
      bullets: [
        'Inference engine: turns a model file into tokens (llama.cpp, MLX, vLLM, SGLang).',
        'Wrapper / app: manages downloads and launches an engine (Ollama, LM Studio).',
        'Serving layer: optimizes concurrency and scheduling (vLLM, SGLang, llama-server slots).',
        'Front-end: UI, users, RAG, tools (Open WebUI, LM Studio GUI, ComfyUI).',
      ],
    },
    {
      id: 'head-to-head-table',
      heading: 'Head-to-Head Comparison',
      paragraphs: [
        'The table below evaluates each tool on the dimensions that decide real deployments: how hard it is to start, what hardware it supports, whether it can serve multiple users efficiently, and the job it is genuinely best at. “Multi-user batching” means continuous or batched decoding across concurrent requests, not just a server that accepts two connections.',
      ],
      table: {
        caption: 'Eight local AI tools compared across ease of use, hardware support, batching, and best use case',
        headers: ['Runtime / Tool', 'Ease of use', 'OS / GPU support', 'Multi-user batching', 'Best use case'],
        rows: [
          [
            'Ollama',
            'Very high: one-line install, `ollama run`, automatic pulls and Modelfiles',
            'macOS, Linux, Windows; NVIDIA CUDA, AMD ROCm, Apple Metal, CPU',
            'Limited: OpenAI-compatible API with `OLLAMA_NUM_PARALLEL` slots and queueing; not throughput-tuned',
            'Beginners, quick scripts, single-user local chat and simple local APIs',
          ],
          [
            'llama.cpp (`llama-server`)',
            'Medium: CLI flags and builds, though Homebrew/apt/prebuilt binaries help',
            'Everywhere: Linux, macOS, Windows; CUDA, Metal, Vulkan, ROCm, SYCL, CPU; multi-GPU split and hybrid offload',
            'Moderate: parallel slots (`-np`), continuous batching, one model per process',
            'Full control over GGUF quant, KV cache, MoE offload, edge and single-GPU power users',
          ],
          [
            'MLX (`mlx-lm`)',
            'Medium: Python package and CLI; `mlx_lm.server` for OpenAI API',
            'Apple Silicon only (M1–M4), unified memory; no CUDA/CPU Linux support',
            'Limited: server supports concurrent requests but is not a high-throughput batch server',
            'Fastest native inference and fine-tuning on Macs with MLX-format models',
          ],
          [
            'vLLM',
            'Lower: Linux + Python + CUDA setup, Docker images available',
            'Linux primarily; NVIDIA CUDA (FP8, FlashInfer, FlashAttention), AMD ROCm, Intel/TPU partial',
            'Excellent: PagedAttention, continuous batching, tensor/pipeline parallelism, prefix caching',
            'High-throughput GPU serving, APIs, multi-user products, large batched evaluation',
          ],
          [
            'LM Studio',
            'Highest: desktop GUI for browsing models, downloading, chatting, and starting a server',
            'Windows, macOS, Linux; NVIDIA CUDA, AMD ROCm, Apple Metal (llama.cpp + MLX engines)',
            'Minimal: local OpenAI-compatible server aimed at single desktop user; limited concurrency',
            'GUI-first exploration, comparing models visually, non-CLI users, desktop assistants',
          ],
          [
            'SGLang',
            'Lower: Python/CUDA install, similar footprint to vLLM',
            'Linux with NVIDIA (primary), AMD ROCm; CUDA/FlashInfer backends',
            'Excellent: RadixAttention prefix reuse, continuous batching, high-concurrency structured output',
            'Agentic and RAG serving with shared prefixes, strict JSON/regex-constrained generation',
          ],
          [
            'ComfyUI',
            'Medium: node-graph GUI with portable installers, many custom nodes',
            'Windows, Linux, macOS; NVIDIA CUDA, AMD ROCm/DirectML, Apple Metal, CPU',
            'Not an LLM server: queues image/video/audio jobs; not multi-user chat serving',
            'Diffusion image/video/audio workflows (Flux, Wan, SDXL) with visual pipelines',
          ],
          [
            'Open WebUI',
            'High: Docker or pip, browser setup wizard',
            'Any OS/browser; runs anywhere; connects to Ollama or any OpenAI-compatible API',
            'Multi-user accounts, roles, shared chats; concurrency limited by the backend engine',
            'Team chat UI, document RAG, tool calling, model switching, usage controls',
          ],
        ],
      },
    },
    {
      id: 'decision-tree',
      heading: 'A Decision Tree for Picking Your Runtime',
      paragraphs: [
        'Work through the questions in order; the first one that describes your situation is almost always the right answer. The tree optimizes for getting a working setup quickly, then matching the engine to the workload.',
      ],
      bullets: [
        'Do you want the least setup and a simple chat or API on one machine? → Ollama, or LM Studio if you prefer a GUI.',
        'Are you on a Mac and want maximum tokens per second? → MLX (`mlx-lm`) with MLX-format models; fall back to llama.cpp if a GGUF or feature (MoE offload, imatrix, multi-GPU) is not available in MLX.',
        'Are you on a single NVIDIA/AMD GPU and need fine control (KV cache quantization, `-ot` offload, exact context length, vision projector)? → llama.cpp `llama-server`.',
        'Will several people or agents hit the API at once on one or more GPUs? → vLLM; choose SGLang if shared prefixes and constrained JSON are central to the workload.',
        'Do you want a team chat UI with RAG and accounts on top of any model? → Open WebUI pointed at llama-server/vLLM, or Ollama for simplicity.',
        'Are you generating images, video, or speech clutter from diffusion pipelines? → ComfyUI (Flux, Wan, audio nodes), not an LLM runtime.',
        'Are you serving a multimodal model with images and long documents? → vLLM for throughput, llama.cpp (`mmproj`) for single-user and low-memory setups.',
        'Are you CPU-only or on a 16 GB edge device? → llama.cpp with a Q4_K_M small model or a MoE with CPU offload; avoid vLLM.',
      ],
      callout: {
        kind: 'tip',
        title: 'Front-ends compose with engines',
        body: 'Open WebUI is not an alternative to llama.cpp or vLLM — it talks to them. A clean home-lab stack is llama-server or Ollama as the engine, Open WebUI as the chat/RAG layer, and ComfyUI separately for image and video generation.',
      },
    },
    {
      id: 'apple-silicon-mlx-vs-llamacpp',
      heading: 'On Apple Silicon: MLX vs llama.cpp',
      paragraphs: [
        'Both MLX and llama.cpp run well on M-series chips, and both use unified memory. MLX uses Apple’s array framework and Metal kernels written specifically for the chip family, which often yields higher single-stream throughput on supported model architectures and enables easy LoRA fine-tuning in `mlx-lm`. Model weights must be in MLX format; conversion from Hugging Face checkpoints takes minutes with `mlx_lm.convert`.',
        'llama.cpp supports GGUF files, a broader list of architectures, KV cache quantization flags, Flash Attention, MoE expert offload to CPU, and more sampling and grammar options. It also runs on the same hardware through Metal. If you are comparing, benchmark both on your exact prompt lengths: MLX tends to be fast at short-to-medium prompts, while llama.cpp’s advanced flags can close the gap for long contexts or memory-constrained MoE models.',
        'The practical rule: pick one engine to standardize on, and keep a GGUF copy of your favorite model for portability. Quantization quality differences between MLX 4-bit and GGUF Q4_K_M are small; MLX is often slightly heavier on disk because it keeps certain layers in higher precision.',
      ],
      table: {
        caption: 'MLX vs llama.cpp on Apple Silicon',
        headers: ['Dimension', 'MLX (mlx-lm)', 'llama.cpp'],
        rows: [
          ['Model format', 'MLX safetensors folders (4-bit, 8-bit, DWQ)', 'GGUF (K-quants, IQ, imatrix)'],
          ['Hardware', 'Apple Silicon only', 'Apple Silicon plus NVIDIA, AMD, Intel, CPU'],
          ['Speed', 'Often fastest single-stream on supported architectures', 'Strong; tunable with Flash Attention and KV quant'],
          ['Features', 'LoRA fine-tuning, KV quant in recent versions, OpenAI server', 'KV cache types, `-ot` MoE offload, grammars, multi-GPU'],
          ['Memory controls', 'Unified memory; raise `iogpu.wired_limit_mb`', 'Same plus explicit cache and buffer flags'],
          ['Best for', 'Mac power users and ML experimentation', 'Portability, edge hardware, hybrid MoE, cross-platform teams'],
        ],
      },
    },
    {
      id: 'serving-and-batching',
      heading: 'When Multi-User Batching Matters',
      paragraphs: [
        'A single-user model decode uses only a fraction of the GPU: each token reads all weights once, and the math units sit mostly idle. Batching schedules multiple requests through the GPU at the same time so weight reads are amortized. vLLM’s PagedAttention manages KV cache in fixed-size blocks (reducing fragmentation and enabling memory sharing), while continuous batching inserts new requests at every decode step instead of waiting for a static batch to finish.',
        'SGLang’s RadixAttention keeps a prefix tree of KV cache, so many agent or RAG requests that share a long system prompt or document set reuse the computation instead of recomputing it. That can multiply throughput for agent workflows where prompts are mostly identical. SGLang also has first-class constrained decoding for JSON schemas and regexes.',
        'Ollama and llama-server can accept concurrent requests and queue or slot them, but their scheduling and memory management are simpler. Two to four users on a desktop is fine. For dozens of concurrent API calls, or for maximizing total tokens per second on a 70B model, vLLM or SGLang are the right tools. The trade-off is memory efficiency of the model code: vLLM preallocates most of the VRAM it is allowed (`--gpu-memory-utilization`) and needs a compatible model format (HF weights, FP8, AWQ, GPTQ), not a GGUF file.',
      ],
      bullets: [
        'Single stream, interactive: optimize tokens/s and time-to-first-token at batch 1 (llama.cpp, MLX, LM Studio).',
        'Many concurrent users: optimize aggregate throughput and queue latency (vLLM, SGLang).',
        'Shared long system prompts / agents: RadixAttention prefix reuse (SGLang) or vLLM automatic prefix caching.',
        'Strict structured outputs: SGLang or vLLM with guided decoding / JSON schema.',
      ],
    },
    {
      id: 'launch-recipes',
      heading: 'Copy-Paste Launch Recipes',
      paragraphs: [
        'These commands cover the common paths on a single machine. Adjust model names to match the repositories you actually downloaded, and set context length and GPU utilization explicitly — every runtime has a default that may not suit your memory.',
        'All four LLM servers expose an OpenAI-compatible `/v1` endpoint, which is why Open WebUI, Continue.dev, Aider, and custom code can switch between them by changing the base URL. Keep a note of the port each one uses to avoid collisions: Ollama 11434, llama-server 8080, MLX 8080 by default, vLLM 8000, Open WebUI 3000, LM Studio 1234, ComfyUI 8188.',
      ],
      codeBlock: {
        label: 'Launching each runtime (one model per process)',
        language: 'bash',
        code: `# 1) Ollama: simplest path, auto-downloads a quant, exposes :11434
ollama run qwen3:8b
# Serve multiple slots and a larger context through environment variables
OLLAMA_NUM_PARALLEL=4 OLLAMA_CONTEXT_LENGTH=8192 ollama serve

# 2) llama.cpp llama-server: full control over GGUF, KV cache, and GPU layers
llama-server -m ~/models/Qwen3-32B-Q4_K_M.gguf \\
  -ngl 99 -c 8192 -fa on \\
  --cache-type-k q8_0 --cache-type-v q8_0 \\
  -np 4 --host 0.0.0.0 --port 8080

# 3) MLX on Apple Silicon: OpenAI-compatible server
mlx_lm.server --model mlx-community/Qwen3-32B-4bit \\
  --host 0.0.0.0 --port 8080

# 4) vLLM: high-throughput serving with FP8 KV cache (NVIDIA Linux)
vllm serve Qwen/Qwen3-32B-FP8 \\
  --host 0.0.0.0 --port 8000 \\
  --max-model-len 16384 \\
  --gpu-memory-utilization 0.90 \\
  --kv-cache-dtype fp8

# 5) SGLang: prefix-caching server for agents and shared prompts
python -m sglang.launch_server \\
  --model-path Qwen/Qwen3-32B-FP8 \\
  --port 30000 --context-length 16384 \\
  --enable-cache-report

# 6) Open WebUI front-end pointing at any of the above
docker run -d --name open-webui -p 3000:8080 \\
  -e OPENAI_API_BASE_URL=http://host.docker.internal:8080/v1 \\
  -e OPENAI_API_KEY=sk-local \\
  -v open-webui:/app/backend/data \\
  ghcr.io/open-webui/open-webui:main`,
      },
      callout: {
        kind: 'warning',
        title: 'Do not leave `--host 0.0.0.0` exposed to the internet',
        body: 'These servers have no authentication by default. Bind to `127.0.0.1` on shared networks, or place a reverse proxy with auth and TLS in front of them. Open WebUI has its own login, but the engine behind it still accepts unauthenticated API calls if reachable.',
      },
    },
    {
      id: 'common-pitfalls',
      heading: 'Common Configuration Pitfalls',
      paragraphs: [
        'Many “the local model is stupid” complaints are runtime misconfiguration rather than model quality. Context length defaults, chat template handling, and sampling settings account for most of them. Check these before switching models or runtimes.',
      ],
      table: {
        caption: 'Symptom → likely cause → fix',
        headers: ['Symptom', 'Likely cause', 'Fix'],
        rows: [
          ['Answers cut off or ignores end of long prompt', 'Ollama/LM Studio default context is small (often 2K–4K)', 'Set `num_ctx` / `-c` / `--max-model-len` to the context you actually need'],
          ['Model rambles or never stops', 'Missing or wrong chat template / stop tokens', 'Use the model’s GGUF metadata template; pass `--jinja` where required'],
          ['Tool calls appear as plain text', 'Server parser not enabled', 'Use `--jinja` and `--enable-auto-tool-choice --tool-call-parser <name>` in vLLM'],
          ['Out-of-memory despite free VRAM', 'KV cache allocated for a huge default context or FP16 cache', 'Set explicit context, enable Flash Attention, quantize KV cache'],
          ['Multi-user feels queued and slow', 'Using a single-stream engine for concurrent API traffic', 'Switch to vLLM or SGLang with continuous batching and PagedAttention'],
          ['Mac loads part of model slowly or crashes', 'Wired memory limit below model size', 'Raise `iogpu.wired_limit_mb`, lower context/quant, close apps'],
          ['vLLM fails on a GGUF file', 'vLLM expects HF safetensors, FP8, AWQ, or GPTQ', 'Use vLLM-compatible weights or serve GGUF with llama-server'],
        ],
      },
    },
  ],
  relatedModelSlugs: [
    'qwen3-32b',
    'qwen3-8b',
    'llama-3-3-70b',
    'qwen2-5-coder-32b',
    'qwen2-5-vl-7b',
    'flux-1-dev',
    'whisper-large-v3-turbo',
    'bge-m3',
    'qwen3-30b-a3b',
  ],
  relatedGuideSlugs: [
    'quantization-explained',
    'vram-kv-cache-math',
    'multi-gpu-and-offloading',
    'local-coding-agents',
  ],
};
