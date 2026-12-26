import type { RuntimeId } from '../types/model';

export interface StackSlot {
  /** Practical role inside the stack (e.g., "Daily Chat", "Coding Agent", "Embeddings") */
  role: string;
  /** Canonical model slug from the OpenWeights Wiki catalog */
  modelSlug: string;
  /** Recommended quantization label for this hardware tier */
  quantHint: string;
  /** Concise reason why this model belongs in this slot */
  why: string;
}

export interface CuratedStack {
  /** URL-safe unique identifier */
  id: string;
  /** Human-readable stack title */
  title: string;
  /** Valid preset ID from HARDWARE_PRESETS */
  targetPresetId: string;
  /** Short one-line hook */
  tagline: string;
  /** Practical summary of what the full stack enables */
  summary: string;
  /** Primary recommended runtime for running this stack */
  primaryRuntime: RuntimeId;
  /** Honest memory budget note explaining concurrency vs. swapping */
  totalVramNote: string;
  /** Ordered model slots making up the stack */
  slots: StackSlot[];
  /** Copy-pasteable quick-start command */
  quickStartCmd: string;
}

export const CURATED_STACKS: CuratedStack[] = [
  {
    id: 'laptop-8gb-offline-kit',
    title: '8 GB Laptop Offline Kit',
    targetPresetId: 'apple-m1-8gb',
    tagline: 'Chat, OCR, dictation, TTS, and semantic search in under 6 GB of unified memory.',
    summary:
      'Designed for travel and battery-powered M1/M2 MacBook Airs with zero cloud dependency. Every slot stays compact enough to swap instantaneously without hitting macOS swap space.',
    primaryRuntime: 'ollama',
    totalVramNote:
      '~5.5–6 GB usable GPU pool. Run one 4B LLM (~2.6–3 GB) alongside Whisper, Kokoro, or embeddings; swap between chat and vision models on demand.',
    slots: [
      {
        role: 'Daily Chat & Writing',
        modelSlug: 'qwen3-4b',
        quantHint: 'Q4_K_M',
        why: 'Punches well above its weight on instruction following and quick thinking while staying under 3 GB.',
      },
      {
        role: 'Instant Offline Helper',
        modelSlug: 'smollm2-1-7b',
        quantHint: 'Q4_K_M',
        why: 'Ultra-lightweight fallback (~1 GB) for summarization and rapid responses when multitasking heavily.',
      },
      {
        role: 'Vision & Screenshots',
        modelSlug: 'gemma-3-4b',
        quantHint: 'Q4_K_M',
        why: 'Handles photos, UI screenshots, and quick OCR without blowing through tight 8 GB memory.',
      },
      {
        role: 'Speech-to-Text (STT)',
        modelSlug: 'whisper-large-v3-turbo',
        quantHint: 'GGUF-Q4',
        why: 'Near-full-Whisper accuracy at a fraction of the latency and RAM for offline voice notes.',
      },
      {
        role: 'Local Voice (TTS)',
        modelSlug: 'kokoro-82m',
        quantHint: 'FP16',
        why: '82M-parameter voice synthesis that sounds remarkably natural while using under 0.5 GB.',
      },
      {
        role: 'Compact RAG Embeddings',
        modelSlug: 'qwen3-embedding-0-6b',
        quantHint: 'Q8_0',
        why: 'Tiny semantic index encoder ideal for searching personal Markdown notes locally.',
      },
    ],
    quickStartCmd:
      'ollama pull qwen3:4b && ollama pull gemma3:4b && ollama pull smollm2:1.7b',
  },
  {
    id: 'macbook-16gb-daily-driver',
    title: '16 GB MacBook Pro/Air Daily Driver',
    targetPresetId: 'apple-m2-16gb',
    tagline: 'Balanced Apple Silicon setup for everyday coding, reasoning, vision, and notes.',
    summary:
      'The most popular laptop configuration hits a sweet spot around 7B–14B quantized weights. Pair MLX for blazing native Metal chat speeds with lightweight local dictation and retrieval.',
    primaryRuntime: 'mlx',
    totalVramNote:
      '~12 GB usable GPU pool. An 8B MLX-4bit LLM (~5 GB) leaves headroom for Whisper + embeddings concurrently; 14B Q4 reasoning fits tightly as a solo active model.',
    slots: [
      {
        role: 'Primary Assistant',
        modelSlug: 'qwen3-8b',
        quantHint: 'MLX-4bit',
        why: 'Strong general-purpose chat, tool calling, and toggleable thinking with crisp Metal throughput.',
      },
      {
        role: 'Coding & Refactors',
        modelSlug: 'qwen2-5-coder-7b',
        quantHint: 'Q4_K_M',
        why: 'Fast fill-in-the-middle and editor completions that stay responsive while running an IDE and browser.',
      },
      {
        role: 'Deep Reasoning',
        modelSlug: 'deepseek-r1-distill-qwen-14b',
        quantHint: 'Q4_K_M',
        why: 'Step-by-step math and debugging capability when you can close heavy tabs and dedicate ~9 GB.',
      },
      {
        role: 'Vision & Diagrams',
        modelSlug: 'qwen2-5-vl-7b',
        quantHint: 'Q4_K_M',
        why: 'Excellent OCR, chart parsing, and UI analysis inside a laptop-friendly footprint.',
      },
      {
        role: 'Voice Dictation (STT)',
        modelSlug: 'whisper-large-v3-turbo',
        quantHint: 'FP16',
        why: 'Real-time local transcription for meetings and voice prompts via Metal/CoreML.',
      },
      {
        role: 'Local RAG Embeddings',
        modelSlug: 'nomic-embed-text-v1-5',
        quantHint: 'Q8_0',
        why: 'Proven long-context embedding model that runs nearly invisibly alongside your chat server.',
      },
    ],
    quickStartCmd:
      'uv tool install mlx-lm && mlx_lm.server --model mlx-community/Qwen3-8B-4bit --port 8080',
  },
  {
    id: 'rtx-4090-creator-coder',
    title: '24 GB RTX 4090 Creator + Coder Workstation',
    targetPresetId: 'nvidia-rtx-4090-24gb',
    tagline: '32B coding and reasoning, FLUX image editing, and Wan 2.1 video on one GPU.',
    summary:
      'A single 24 GB card at 1 TB/s bandwidth unlocks genuine studio-grade open-weights work. Run fast 32B coding models in llama.cpp during the day and switch cleanly to ComfyUI for images, video, and music.',
    primaryRuntime: 'llamacpp',
    totalVramNote:
      '~23.3 GB usable VRAM. Load one flagship 24B–32B Q4 LLM (~18–20 GB) or one diffusion model (FLUX/Wan) at a time with generous headroom for context and LoRAs.',
    slots: [
      {
        role: 'Flagship Coding',
        modelSlug: 'qwen2-5-coder-32b',
        quantHint: 'Q4_K_M',
        why: 'Benchmark-leading single-GPU coding model for complex multi-file edits and code reviews.',
      },
      {
        role: 'Fast Agentic MoE',
        modelSlug: 'qwen3-coder-30b-a3b',
        quantHint: 'Q4_K_M',
        why: 'Only ~3B active parameters per token yields blazing agent loops with 30B-class knowledge.',
      },
      {
        role: 'Hard Reasoning & Math',
        modelSlug: 'qwq-32b',
        quantHint: 'Q4_K_M',
        why: 'Dedicated chain-of-thought problem solver that comfortably fits in 24 GB at 4-bit.',
      },
      {
        role: 'Vision & OCR',
        modelSlug: 'internvl3-14b',
        quantHint: 'Q4_K_M',
        why: 'Strong multimodal reasoning for technical diagrams, PDFs, and design screenshots.',
      },
      {
        role: 'Image Generation',
        modelSlug: 'flux-1-dev',
        quantHint: 'FP8',
        why: 'Native Ada FP8 execution gives crisp typography and photorealism in seconds per render.',
      },
      {
        role: 'Instructional Image Editing',
        modelSlug: 'flux-1-kontext-dev',
        quantHint: 'FP8',
        why: 'Consistent character and scene edits from natural-language prompts right inside ComfyUI.',
      },
      {
        role: 'Video Generation',
        modelSlug: 'wan-2-1-14b',
        quantHint: 'GGUF-Q4',
        why: 'Open-weights text/image-to-video powerhouse tuned via GGUF offloading to fit a 4090.',
      },
      {
        role: 'Music & Audio Gen',
        modelSlug: 'ace-step-3-5b',
        quantHint: 'BF16',
        why: 'Fast full-track local music generation with lyrics and style control for creative projects.',
      },
    ],
    quickStartCmd:
      'llama-server -hf bartowski/Qwen2.5-Coder-32B-Instruct-GGUF:Q4_K_M -ngl 99 -c 16384 -fa --port 8080',
  },
  {
    id: 'dual-3090-homelab-server',
    title: '48 GB Dual-3090 Homelab Server',
    targetPresetId: 'nvidia-2x-3090-48gb',
    tagline: 'Always-on multi-user 70B chat, high-precision coding, vision, and voice APIs.',
    summary:
      'Two used RTX 3090s remain the value king of self-hosting. Serve Llama 3.3 70B or Qwen2.5-VL 72B across 48 GB with tensor-parallel vLLM, or split one card for chat and the other for voice and coding.',
    primaryRuntime: 'vllm',
    totalVramNote:
      '~46.5 GB usable VRAM (2×24 GB). Fits 70B Q4/AWQ with tensor parallelism, or run a Q8_0 24B–30B model on GPU 0 while GPU 1 hosts Whisper + TTS simultaneously.',
    slots: [
      {
        role: 'General Flagship (70B)',
        modelSlug: 'llama-3-3-70b',
        quantHint: 'Q4_K_M',
        why: 'Reliable household/team assistant with strong instruction following and zero API metering.',
      },
      {
        role: 'High-Speed Multi-User MoE',
        modelSlug: 'qwen3-30b-a3b',
        quantHint: 'Q8_0',
        why: 'Near-lossless 8-bit weights with ~3B active params shine under concurrent vLLM batching.',
      },
      {
        role: 'Agentic Coding Server',
        modelSlug: 'devstral-small-24b',
        quantHint: 'Q8_0',
        why: 'Built specifically for SWE-style repository exploration and reliable tool calling.',
      },
      {
        role: 'Reasoning Engine',
        modelSlug: 'deepseek-r1-distill-qwen-32b',
        quantHint: 'Q8_0',
        why: '8-bit distilled R1 delivers sharp analytical reasoning without quantization drift.',
      },
      {
        role: 'Document & Chart Vision',
        modelSlug: 'qwen2-5-vl-72b',
        quantHint: 'Q4_K_M',
        why: 'Flagship open-weights VLM capable of reading dense financial tables and engineering schematics.',
      },
      {
        role: 'Batch Transcription (STT)',
        modelSlug: 'whisper-large-v3',
        quantHint: 'FP16',
        why: 'Maximum multilingual accuracy for archiving podcasts, lectures, and team calls.',
      },
      {
        role: 'Expressive TTS',
        modelSlug: 'qwen3-tts-1-7b',
        quantHint: 'FP16',
        why: 'Natural multilingual speech and voice cloning hosted permanently on a spare VRAM slice.',
      },
    ],
    quickStartCmd:
      'vllm serve Qwen/Qwen3-30B-A3B --tensor-parallel-size 2 --max-model-len 32768 --gpu-memory-utilization 0.90 --port 8000',
  },
  {
    id: 'mac-studio-128gb-flagship',
    title: '64–128 GB Mac Studio Local Flagship',
    targetPresetId: 'apple-m4-max-128gb',
    tagline: 'Silent desktop powerhouse for 70B Q8, 235B MoE, flagship vision, and local video.',
    summary:
      'With 128 GB unified memory at 546 GB/s, Apple Silicon rivals multi-GPU racks at a fraction of the power draw and noise. Keep massive 8-bit models loaded alongside high-dimensional RAG embeddings.',
    primaryRuntime: 'mlx',
    totalVramNote:
      '~96 GB usable GPU pool (~108 GB with macOS wired-limit override). Runs 70B Q8_0 (~75 GB) or 235B MoE Q3/IQ4 (~95 GB) solo, with room left for embeddings on smaller active picks.',
    slots: [
      {
        role: 'Frontier MoE Flagship',
        modelSlug: 'qwen3-235b-a22b',
        quantHint: 'Q3_K_M',
        why: 'Brings near-frontier intelligence locally while decoding fast thanks to 22B active parameters.',
      },
      {
        role: 'High-Precision Dense LLM',
        modelSlug: 'llama-3-3-70b',
        quantHint: 'Q8_0',
        why: 'Practically indistinguishable from full BF16 weights with plenty of context headroom.',
      },
      {
        role: 'Coding Agent Workhorse',
        modelSlug: 'qwen3-coder-30b-a3b',
        quantHint: 'Q8_0',
        why: 'Effortlessly stays resident at 8-bit precision with huge context windows for repo-wide tasks.',
      },
      {
        role: 'Deep Thinking (Dense)',
        modelSlug: 'qwen3-32b',
        quantHint: 'Q8_0',
        why: 'Crisp, deterministic reasoning for technical writing, architecture planning, and math.',
      },
      {
        role: 'High-Res Vision & Docs',
        modelSlug: 'qwen2-5-vl-72b',
        quantHint: 'Q6_K',
        why: 'Top-tier visual comprehension and structured extraction without aggressive compression.',
      },
      {
        role: 'Local Video Studio',
        modelSlug: 'hunyuan-video-13b',
        quantHint: 'FP8',
        why: 'Cinema-grade open-weights video generation with zero cloud queue or VRAM panic.',
      },
      {
        role: 'High-Accuracy Embeddings',
        modelSlug: 'qwen3-embedding-8b',
        quantHint: 'Q8_0',
        why: 'Leaderboard-grade semantic retrieval for massive local codebases and document vaults.',
      },
    ],
    quickStartCmd:
      'mlx_lm.server --model mlx-community/Llama-3.3-70B-Instruct-8bit --port 8080 --max-tokens 8192',
  },
  {
    id: 'airgapped-local-rag-stack',
    title: 'Privacy-First Air-Gapped Local RAG Stack',
    targetPresetId: 'nvidia-rtx-3060-12gb',
    tagline: 'Private PDF, code, and audio knowledge base on an affordable 12 GB GPU.',
    summary:
      'Built for legal, medical, research, or personal archives that must never leave your LAN. Combines multilingual hybrid retrieval, cross-encoder reranking, OCR ingestion, and grounded local chat.',
    primaryRuntime: 'ollama',
    totalVramNote:
      '~11.6 GB usable VRAM. Keep BGE-M3 (~1.1 GB) + reranker (~1.1 GB) resident with a 12B Q4 LLM (~8 GB) for instant retrieval; swap in OCR or Whisper during batch ingestion.',
    slots: [
      {
        role: 'Grounded Chat & Synthesis',
        modelSlug: 'gemma-3-12b',
        quantHint: 'Q4_K_M',
        why: 'Follows citation instructions faithfully and summarizes retrieved chunks with low hallucination.',
      },
      {
        role: 'Code & Technical Q&A',
        modelSlug: 'qwen2-5-coder-14b',
        quantHint: 'Q4_K_M',
        why: 'Strong specialist when querying indexed internal repositories, configs, and runbooks.',
      },
      {
        role: 'Multilingual Embeddings',
        modelSlug: 'bge-m3',
        quantHint: 'FP16',
        why: 'Supports dense, sparse, and multi-vector retrieval across 100+ languages in a tiny footprint.',
      },
      {
        role: 'Precision Reranker',
        modelSlug: 'bge-reranker-v2-m3',
        quantHint: 'FP16',
        why: 'Re-scores top-K candidates dramatically better than raw cosine similarity alone.',
      },
      {
        role: 'Scanned PDF & OCR Vision',
        modelSlug: 'pixtral-12b',
        quantHint: 'Q4_K_M',
        why: 'Extracts text, tables, and diagrams from scanned documents before chunking and indexing.',
      },
      {
        role: 'Audio Archive Ingest',
        modelSlug: 'whisper-large-v3-turbo',
        quantHint: 'FP16',
        why: 'Transcribes private recordings offline directly into searchable RAG documents.',
      },
    ],
    quickStartCmd:
      'ollama pull gemma3:12b && ollama pull bge-m3 && ollama pull qwen2.5-coder:14b',
  },
  {
    id: 'cpu-survival-kit',
    title: 'Zero-GPU Portable CPU Survival Kit',
    targetPresetId: 'cpu-laptop-16gb',
    tagline: 'Practical offline AI on standard x86/ARM laptops with no dedicated GPU.',
    summary:
      'Proves you do not need an RTX card to run useful local models. Focuses exclusively on dense 1.7B–4B picks, fast Whisper quantization, and lightweight voice/vector tools tuned for DDR4/DDR5.',
    primaryRuntime: 'llamacpp',
    totalVramNote:
      '0 GB VRAM; ~12.8 GB usable system RAM. Keep models under ~3.5 GB so CPU cache efficiency stays snappy and your OS remains responsive.',
    slots: [
      {
        role: 'Primary Assistant',
        modelSlug: 'qwen3-4b',
        quantHint: 'Q4_K_M',
        why: 'Best overall reasoning-to-speed ratio on pure CPU threads without painful latency.',
      },
      {
        role: 'Ultra-Fast Scratchpad',
        modelSlug: 'qwen3-1-7b',
        quantHint: 'Q4_K_M',
        why: 'Generates briskly even on older quad-core laptops for drafting and quick transformations.',
      },
      {
        role: 'Compact Helper',
        modelSlug: 'llama-3-2-3b',
        quantHint: 'Q4_K_M',
        why: 'Widely supported edge classic with clean formatting and reliable instruction following.',
      },
      {
        role: 'Lightweight Vision',
        modelSlug: 'gemma-3-4b',
        quantHint: 'Q4_K_M',
        why: 'Enables occasional offline image Q&A and OCR with modest memory overhead.',
      },
      {
        role: 'Offline Dictation (STT)',
        modelSlug: 'whisper-large-v3-turbo',
        quantHint: 'GGUF-Q4',
        why: 'Quantized turbo Whisper keeps CPU transcription practical for short voice memos.',
      },
      {
        role: 'Natural Voice (TTS)',
        modelSlug: 'kokoro-82m',
        quantHint: 'FP16',
        why: 'Runs faster than real time on modern CPUs with minimal memory usage.',
      },
      {
        role: 'Vector Search',
        modelSlug: 'nomic-embed-text-v1-5',
        quantHint: 'Q8_0',
        why: 'Fast CPU document indexing for offline personal wikis and research notes.',
      },
    ],
    quickStartCmd:
      'llama-server -hf Qwen/Qwen3-4B-GGUF:Q4_K_M -ngl 0 -c 4096 --host 127.0.0.1 --port 8080',
  },
  {
    id: 'ultra-512gb-research-lab',
    title: '512 GB Mac Studio Frontier Research Lab',
    targetPresetId: 'apple-m3-ultra-512gb',
    tagline: 'Run full 671B DeepSeek-R1/V3 and unquantized media models completely offline.',
    summary:
      'An enthusiast or small-lab flagship capable of hosting frontier-scale 671B Mixture-of-Experts weights in unified memory alongside high-precision visual and video generators.',
    primaryRuntime: 'llamacpp',
    totalVramNote:
      '~384–435 GB usable GPU pool at 819 GB/s. Holds DeepSeek-R1 or V3 671B at Q4_K_M (~380–400 GB with high wired limit) entirely in memory with zero disk paging.',
    slots: [
      {
        role: 'Frontier Reasoning (671B)',
        modelSlug: 'deepseek-r1-671b',
        quantHint: 'Q4_K_M',
        why: 'Uncompromised local chain-of-thought research model with zero external data sharing.',
      },
      {
        role: 'Frontier Generalist (671B)',
        modelSlug: 'deepseek-v3-0324',
        quantHint: 'Q4_K_M',
        why: 'Top-tier open-weights assistant for coding, synthesis, and complex long-form writing.',
      },
      {
        role: 'Fast Daily 235B MoE',
        modelSlug: 'qwen3-235b-a22b',
        quantHint: 'Q8_0',
        why: '8-bit precision with snappy generation speeds when you want lower latency than 671B.',
      },
      {
        role: 'Fast Reasoning Verification',
        modelSlug: 'phi-4-reasoning-plus',
        quantHint: 'Q8_0',
        why: 'Compact high-signal checker for math proofs and structured logical validation.',
      },
      {
        role: 'Local Image Lab',
        modelSlug: 'hidream-i1-full',
        quantHint: 'BF16',
        why: 'Full-precision open-weights image synthesis without memory compromises.',
      },
      {
        role: 'Open-Weights Video',
        modelSlug: 'wan-2-1-14b',
        quantHint: 'BF16',
        why: 'Runs unquantized 14B video diffusion cleanly inside unified memory.',
      },
      {
        role: 'High-Dim RAG Retrieval',
        modelSlug: 'qwen3-embedding-8b',
        quantHint: 'BF16',
        why: 'Full-precision semantic indexing for large multi-project research corpora.',
      },
    ],
    quickStartCmd:
      'llama-server -hf unsloth/DeepSeek-R1-GGUF:Q4_K_M -ngl 99 -c 32768 -fa --port 8080',
  },
];
