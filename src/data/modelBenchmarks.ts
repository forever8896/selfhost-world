export interface ModelBenchmarkProfile {
  slug: string;
  /** Normalized 0-100 editorial capability scores (null if not applicable to modality) */
  scores: {
    generalQuality: number;
    coding: number | null;
    reasoning: number | null;
    multimodalOrCreative: number | null;
    efficiency: number;
  };
  /** 2-3 concrete published/community benchmark callouts (e.g., { metric: 'LiveCodeBench', value: '65.9%', note: 'Top 32B coding tier' }) */
  highlights: Array<{ metric: string; value: string; note: string }>;
  /** Plain-English 1-sentence positioning verdict */
  verdict: string;
}

/**
 * Editorial capability profiles for every model in ALL_MODELS.
 *
 * Scores are normalized 0-100 judgments intended for apples-to-apples radar
 * comparisons within and across modality classes. They are not copied from a
 * single leaderboard: they blend published model-card numbers, independent
 * community evaluations, parameter efficiency, memory footprint, and real
 * deployment suitability. Highlight values cite published or community-reported
 * figures and should be treated as reference points, not guarantees.
 */
export const MODEL_BENCHMARKS: Record<string, ModelBenchmarkProfile> = {
  // ---------------------------------------------------------------------------
  // Audio
  // ---------------------------------------------------------------------------
  'whisper-large-v3-turbo': {
    slug: 'whisper-large-v3-turbo',
    scores: {
      generalQuality: 80,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 82,
      efficiency: 92,
    },
    highlights: [
      { metric: 'Inference speed', value: '~8x faster', note: 'Decoder pruned from 32 to 4 layers versus Whisper Large v3' },
      { metric: 'Multilingual coverage', value: '99 languages', note: 'Same full 32-layer audio encoder as large-v3' },
      { metric: 'Open ASR Leaderboard', value: '~7-8% avg WER', note: 'Tracks large-v3 closely on high-resource languages' },
    ],
    verdict: 'The default speed-optimized multilingual speech recognizer, trading a small WER edge for near-real-time transcription on modest hardware.',
  },
  'whisper-large-v3': {
    slug: 'whisper-large-v3',
    scores: {
      generalQuality: 84,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 85,
      efficiency: 72,
    },
    highlights: [
      { metric: 'Multilingual coverage', value: '99 languages', note: 'Strong noisy-audio and accented-speech robustness' },
      { metric: 'Open ASR Leaderboard', value: '~7.4% avg WER', note: 'Long-standing open accuracy reference before Turbo variants' },
      { metric: 'LibriSpeech clean', value: '~2% WER', note: 'Clean English benchmark baseline for open STT' },
    ],
    verdict: 'The accuracy-first multilingual open speech recognizer for offline or difficult audio, paid for with a much slower full decoder.',
  },
  'kokoro-82m': {
    slug: 'kokoro-82m',
    scores: {
      generalQuality: 78,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 81,
      efficiency: 98,
    },
    highlights: [
      { metric: 'Model size', value: '82M params', note: 'About 330 MB weights, under 0.5 GB VRAM' },
      { metric: 'Preset voices', value: '54 voices', note: 'American, British, and several other language pipelines' },
      { metric: 'CPU throughput', value: '2-5x real time', note: 'Non-autoregressive StyleTTS2-style synthesis on ordinary CPUs' },
    ],
    verdict: 'The best quality-per-byte local TTS model for high-volume narration, with preset voices instead of cloning or deep emotion control.',
  },
  'chatterbox-tts': {
    slug: 'chatterbox-tts',
    scores: {
      generalQuality: 85,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 88,
      efficiency: 74,
    },
    highlights: [
      { metric: 'Zero-shot cloning', value: '~10s reference clip', note: 'CAMPPlus speaker encoder conditions on short clean audio' },
      { metric: 'License', value: 'MIT', note: 'Permissive commercial use with built-in PerTh watermark' },
      { metric: 'Expressiveness', value: 'Exaggeration control', note: 'Single knob scales emotional intensity without retraining' },
    ],
    verdict: 'A compact MIT-licensed zero-shot voice cloner that sits near top open TTS naturalness while fitting consumer GPUs.',
  },
  'orpheus-3b-tts': {
    slug: 'orpheus-3b-tts',
    scores: {
      generalQuality: 85,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 88,
      efficiency: 64,
    },
    highlights: [
      { metric: 'Emotion tags', value: '8 built-in voices', note: 'Inline tags such as <laugh>, <sigh>, and <sad> steer delivery' },
      { metric: 'Serving', value: 'vLLM batched', note: 'Autoregressive SNAC token LLM can batch like text completions' },
      { metric: 'License', value: 'Apache-2.0', note: 'Fine-tuning and commercial use permitted on fine-tuned checkpoints' },
    ],
    verdict: 'An expressive, tag-controllable Apache-2.0 TTS model whose Llama backbone trades setup complexity for prosody and batch throughput.',
  },
  'ace-step-3-5b': {
    slug: 'ace-step-3-5b',
    scores: {
      generalQuality: 79,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 86,
      efficiency: 82,
    },
    highlights: [
      { metric: 'Generation latency', value: '~20s per song', note: 'ACE-Step reports a 4-minute song in around 20 seconds on an A100' },
      { metric: 'Model size', value: '3.5B params', note: 'Linear-DiT diffusion with lyric and style conditioning' },
      { metric: 'License', value: 'Apache-2.0', note: 'Permissive full-song generation including vocals and accompaniment' },
    ],
    verdict: 'A fast Apache-2.0 full-song music generator that prioritizes practical song-length output over the polish of closed music services.',
  },

  // ---------------------------------------------------------------------------
  // Coding specialists
  // ---------------------------------------------------------------------------
  'qwen2-5-coder-32b': {
    slug: 'qwen2-5-coder-32b',
    scores: {
      generalQuality: 84,
      coding: 91,
      reasoning: 80,
      multimodalOrCreative: 68,
      efficiency: 66,
    },
    highlights: [
      { metric: 'HumanEval', value: '92.7%', note: 'Flagship Qwen2.5-Coder dense code completion score' },
      { metric: 'LiveCodeBench', value: '~37%', note: 'Strong non-reasoning specialist, behind agentic reasoning coders' },
      { metric: 'BigCodeBench', value: '~63%', note: 'Competitive multi-library coding at 32B scale' },
    ],
    verdict: 'A dependable Apache-2.0 dense coding specialist for fast local edits and completion, no longer the leader on repository-scale agentic work.',
  },
  'qwen2-5-coder-14b': {
    slug: 'qwen2-5-coder-14b',
    scores: {
      generalQuality: 81,
      coding: 87,
      reasoning: 76,
      multimodalOrCreative: 62,
      efficiency: 82,
    },
    highlights: [
      { metric: 'HumanEval', value: '~89-90%', note: 'Closes most of the gap to older 32B coding models' },
      { metric: 'Memory fit', value: '16 GB GPU', note: 'Comfortable Q4_K_M footprint on laptop-class hardware' },
      { metric: 'License', value: 'Apache-2.0', note: 'Strong multi-language code accuracy per parameter' },
    ],
    verdict: 'The balanced local coding workhorse when a 32B model is too heavy but small coders lack accuracy.',
  },
  'qwen2-5-coder-7b': {
    slug: 'qwen2-5-coder-7b',
    scores: {
      generalQuality: 76,
      coding: 81,
      reasoning: 69,
      multimodalOrCreative: 56,
      efficiency: 92,
    },
    highlights: [
      { metric: 'HumanEval', value: '~88%', note: 'Strong basic code generation for a 7.6B model' },
      { metric: 'Memory fit', value: '8 GB GPU', note: 'Tiny KV cache suits laptops and fast autocomplete' },
      { metric: 'Completion mode', value: 'FIM trained', note: 'Fill-in-the-middle support for IDE-style editing' },
    ],
    verdict: 'A fast 8 GB-class coding model for everyday snippets and IDE completion, well short of larger models on complex repository reasoning.',
  },
  'devstral-small-24b': {
    slug: 'devstral-small-24b',
    scores: {
      generalQuality: 82,
      coding: 88,
      reasoning: 79,
      multimodalOrCreative: 62,
      efficiency: 78,
    },
    highlights: [
      { metric: 'SWE-bench Verified', value: '~46.8%', note: 'Strong agentic repository issue fixing at 24B scale' },
      { metric: 'License', value: 'Apache-2.0', note: 'Permissive licensing with low-latency tool emission' },
      { metric: 'Positioning', value: 'Agentic tool specialist', note: 'Trained for software-engineering tool use rather than general chat' },
    ],
    verdict: 'An Apache-2.0 24B agentic coding specialist that delivers solid SWE-bench results on a single consumer GPU.',
  },
  'codestral-22b': {
    slug: 'codestral-22b',
    scores: {
      generalQuality: 78,
      coding: 84,
      reasoning: 72,
      multimodalOrCreative: 58,
      efficiency: 76,
    },
    highlights: [
      { metric: 'HumanEval', value: '~81%', note: 'Strong launch-era code generation and FIM completion' },
      { metric: 'Language coverage', value: '80+ languages', note: 'Broad code language and fill-in-the-middle coverage' },
      { metric: 'License', value: 'Non-production', note: 'Mistral community license limits commercial deployment' },
    ],
    verdict: 'A capable FIM autocomplete specialist for evaluation and research, constrained today by its non-production license and newer rivals.',
  },
  'deepseek-coder-v2-lite': {
    slug: 'deepseek-coder-v2-lite',
    scores: {
      generalQuality: 75,
      coding: 80,
      reasoning: 68,
      multimodalOrCreative: 55,
      efficiency: 90,
    },
    highlights: [
      { metric: 'Active parameters', value: '2.4B of 16B', note: 'MoE inference speed with 128K context and MLA KV cache' },
      { metric: 'Language coverage', value: '338 languages', note: 'Broad code and natural language vocabulary' },
      { metric: 'HumanEval', value: '~81%', note: 'Lite-Instruct targets 2023-era closed coder quality' },
    ],
    verdict: 'An efficient long-context MoE coder for local file completion, dated versus newer agentic coding models.',
  },
  'qwen3-coder-30b-a3b': {
    slug: 'qwen3-coder-30b-a3b',
    scores: {
      generalQuality: 86,
      coding: 92,
      reasoning: 84,
      multimodalOrCreative: 68,
      efficiency: 90,
    },
    highlights: [
      { metric: 'SWE-bench Verified', value: '~67%', note: 'Agentic repository fixing competitive with much larger dense coders' },
      { metric: 'Context window', value: '256K tokens', note: 'Native long-context repository workflows' },
      { metric: 'Active parameters', value: '3.3B of 30.5B', note: 'One of the fastest quality coding models on a single RTX 4090' },
    ],
    verdict: 'The best current efficiency-plus-agentic-coding Apache-2.0 pick, combining MoE speed with a 256K context window.',
  },

  // ---------------------------------------------------------------------------
  // Edge and small general models
  // ---------------------------------------------------------------------------
  'qwen3-4b': {
    slug: 'qwen3-4b',
    scores: {
      generalQuality: 75,
      coding: 72,
      reasoning: 74,
      multimodalOrCreative: 66,
      efficiency: 95,
    },
    highlights: [
      { metric: 'Quantized footprint', value: '~2.5 GB Q4_K_M', note: 'Runs on edge devices with 4-6 GB available memory' },
      { metric: 'Language coverage', value: '119 languages', note: 'Toggleable thinking and non-thinking modes' },
      { metric: 'Sub-5B positioning', value: 'Top-tier local', note: 'Outperforms many older 7B models in non-thinking mode' },
    ],
    verdict: 'The strongest Apache-2.0 all-round sub-5B text model for edge hardware, with hybrid thinking and wide multilingual coverage.',
  },
  'qwen3-1-7b': {
    slug: 'qwen3-1-7b',
    scores: {
      generalQuality: 68,
      coding: 63,
      reasoning: 66,
      multimodalOrCreative: 60,
      efficiency: 99,
    },
    highlights: [
      { metric: 'Quantized footprint', value: '~1 GB Q4_K_M', note: 'Fits phones and single-board computers' },
      { metric: 'Modes', value: 'Hybrid thinking', note: 'Toggleable reasoning at 1.7B parameters' },
      { metric: 'License', value: 'Apache-2.0', note: 'Broad multilingual chat for ultra-light offline use' },
    ],
    verdict: 'A surprisingly competent phone-class assistant for rewriting and simple coding, limited by its 1.7B capacity on hard reasoning.',
  },
  'gemma-3-4b': {
    slug: 'gemma-3-4b',
    scores: {
      generalQuality: 76,
      coding: 66,
      reasoning: 70,
      multimodalOrCreative: 78,
      efficiency: 94,
    },
    highlights: [
      { metric: 'Quantized footprint', value: '~2.7 GB Q4_K_M', note: 'Image understanding in a sub-3 GB package' },
      { metric: 'Context window', value: '128K tokens', note: 'Unusually long context for an edge-class model' },
      { metric: 'Language coverage', value: '140+ languages', note: 'Native multimodal edge generalist' },
    ],
    verdict: 'The best sub-5B multimodal edge pick, trading pure text reasoning and tool use for compact image understanding.',
  },
  'llama-3-2-3b': {
    slug: 'llama-3-2-3b',
    scores: {
      generalQuality: 66,
      coding: 58,
      reasoning: 62,
      multimodalOrCreative: 60,
      efficiency: 94,
    },
    highlights: [
      { metric: 'Context window', value: '128K tokens', note: 'Long context at 3.2B parameters' },
      { metric: 'Ecosystem', value: 'Mature tooling', note: 'First-class Ollama, llama.cpp, and MLX support' },
      { metric: 'Positioning', value: 'Superseded baseline', note: 'Outperformed by Qwen3 4B and Gemma 3 4B on modern tasks' },
    ],
    verdict: 'A mature English-centric edge baseline whose broad runtime support still helps, though newer 4B models beat it on capability.',
  },
  'smollm2-1-7b': {
    slug: 'smollm2-1-7b',
    scores: {
      generalQuality: 64,
      coding: 54,
      reasoning: 56,
      multimodalOrCreative: 55,
      efficiency: 99,
    },
    highlights: [
      { metric: 'Training scale', value: '11T tokens', note: 'Carefully tuned English-centric 1.7B model' },
      { metric: 'Context window', value: '8K tokens', note: 'Shorter window than Qwen3 1.7B' },
      { metric: 'License', value: 'Apache-2.0', note: 'Strong option for browsers, phones, and CPU-only inference' },
    ],
    verdict: 'An ultra-light Apache-2.0 English assistant for constrained devices, with no thinking mode and a modest 8K context.',
  },

  // ---------------------------------------------------------------------------
  // Embeddings and rerankers
  // ---------------------------------------------------------------------------
  'bge-m3': {
    slug: 'bge-m3',
    scores: {
      generalQuality: 82,
      coding: null,
      reasoning: null,
      multimodalOrCreative: null,
      efficiency: 86,
    },
    highlights: [
      { metric: 'Retrieval heads', value: 'Dense + sparse + ColBERT', note: 'Three retrieval modes from one 568M XLM-R model' },
      { metric: 'Context window', value: '8,192 tokens', note: 'Long-document retrieval without aggressive chunking' },
      { metric: 'Language coverage', value: '100+ languages', note: 'Strong MIRACL and MKQA multilingual retrieval' },
    ],
    verdict: 'The best single-model hybrid retriever for multilingual RAG, with native dense, sparse, and multi-vector outputs.',
  },
  'nomic-embed-text-v1-5': {
    slug: 'nomic-embed-text-v1-5',
    scores: {
      generalQuality: 76,
      coding: null,
      reasoning: null,
      multimodalOrCreative: null,
      efficiency: 95,
    },
    highlights: [
      { metric: 'Model size', value: '137M params', note: 'Fast CPU-only retrieval with first-class Ollama support' },
      { metric: 'Context window', value: '8,192 tokens', note: 'Long-context embedding with Matryoshka dimensions' },
      { metric: 'License', value: 'Apache-2.0', note: 'Competitive English MTEB results for its size class' },
    ],
    verdict: 'The go-to tiny English embedder for CPU RAG when throughput and footprint matter more than top multilingual MTEB scores.',
  },
  'qwen3-embedding-8b': {
    slug: 'qwen3-embedding-8b',
    scores: {
      generalQuality: 92,
      coding: null,
      reasoning: null,
      multimodalOrCreative: null,
      efficiency: 62,
    },
    highlights: [
      { metric: 'MTEB multilingual', value: '70.58 mean', note: 'Ranked first on the MTEB multilingual leaderboard at launch' },
      { metric: 'Context window', value: '32K tokens', note: 'Instruction-aware queries and 4096-dim Matryoshka outputs' },
      { metric: 'Trade-off', value: '14x BGE-M3 size', note: 'Accuracy ceiling without sparse or ColBERT heads' },
    ],
    verdict: 'The top open multilingual embedding ceiling for accuracy-critical retrieval, at a much larger serving cost than 0.6B alternatives.',
  },
  'qwen3-embedding-0-6b': {
    slug: 'qwen3-embedding-0-6b',
    scores: {
      generalQuality: 82,
      coding: null,
      reasoning: null,
      multimodalOrCreative: null,
      efficiency: 95,
    },
    highlights: [
      { metric: 'MTEB multilingual', value: '~64.3 mean', note: 'Well above earlier 100M-300M embedders' },
      { metric: 'Context window', value: '32K tokens', note: '1024-dim Matryoshka output with instruction-aware queries' },
      { metric: 'License', value: 'Apache-2.0', note: 'Practical default for local laptop and CPU RAG' },
    ],
    verdict: 'The balanced default for a single local multilingual embedder, capturing much of the 8B accuracy at a fraction of the cost.',
  },
  'bge-reranker-v2-m3': {
    slug: 'bge-reranker-v2-m3',
    scores: {
      generalQuality: 78,
      coding: null,
      reasoning: null,
      multimodalOrCreative: null,
      efficiency: 92,
    },
    highlights: [
      { metric: 'Retrieval lift', value: 'Several nDCG points', note: 'Cross-encoder reranking over first-stage hybrid retrieval' },
      { metric: 'License', value: 'MIT', note: 'Widely deployed production reranker with proven cross-lingual robustness' },
      { metric: 'Language coverage', value: '100+ languages', note: 'Pairs naturally with BGE-M3 embeddings' },
    ],
    verdict: 'A fast, MIT-licensed multilingual cross-encoder that reliably improves RAG ranking on modest CPU or GPU budgets.',
  },

  // ---------------------------------------------------------------------------
  // Image generation and editing
  // ---------------------------------------------------------------------------
  'flux-1-dev': {
    slug: 'flux-1-dev',
    scores: {
      generalQuality: 90,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 93,
      efficiency: 64,
    },
    highlights: [
      { metric: 'Model size', value: '12B params', note: 'Rectified-flow transformer with strong typography and anatomy' },
      { metric: 'Human preference', value: 'Ahead of SDXL', note: 'Matched or beat Midjourney v6 and DALL-E 3 at release' },
      { metric: 'License', value: 'Non-commercial', note: 'Rich ComfyUI LoRA and ControlNet ecosystem' },
    ],
    verdict: 'The quality reference among open image generators for final renders, constrained by a non-commercial license and 20-28 step cost.',
  },
  'flux-1-schnell': {
    slug: 'flux-1-schnell',
    scores: {
      generalQuality: 85,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 87,
      efficiency: 92,
    },
    highlights: [
      { metric: 'Step count', value: '1-4 steps', note: 'Several times faster per image than dev at comparable prompt adherence' },
      { metric: 'License', value: 'Apache-2.0', note: 'The only permissively licensed 12B FLUX model' },
      { metric: 'Positioning', value: 'Ahead of SDXL', note: 'Close to SD 3.5 Large in human preference tests' },
    ],
    verdict: 'The best Apache-2.0 fast image generator at 12B scale, ideal for commercial products and real-time local iteration.',
  },
  'flux-1-kontext-dev': {
    slug: 'flux-1-kontext-dev',
    scores: {
      generalQuality: 89,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 92,
      efficiency: 66,
    },
    highlights: [
      { metric: 'Editing', value: 'Instruction-driven', note: 'Preserves characters, layout, and typography across edits' },
      { metric: 'Positioning', value: 'Strongest open editor', note: 'Competitive with closed image-editing APIs mid-2025' },
      { metric: 'License', value: 'Non-commercial', note: '12B dev weights under the FLUX non-commercial license' },
    ],
    verdict: 'The strongest general-purpose open instruction image editor, with character consistency held back mainly by its license.',
  },
  'sdxl-1-0': {
    slug: 'sdxl-1-0',
    scores: {
      generalQuality: 76,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 80,
      efficiency: 88,
    },
    highlights: [
      { metric: 'Model size', value: '3.5B params', note: 'Fits 8 GB GPUs and runs in 1-8 steps after distillation' },
      { metric: 'Ecosystem', value: 'Thousands of LoRAs', note: 'Unmatched fine-tune, ControlNet, and tooling availability' },
      { metric: 'Native resolution', value: '1024px', note: 'Trails newer models on typography and prompt following' },
    ],
    verdict: 'The most extensible and low-VRAM open image foundation, still unbeatable when a specialized fine-tune already exists.',
  },
  'sd-3-5-large': {
    slug: 'sd-3-5-large',
    scores: {
      generalQuality: 84,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 87,
      efficiency: 58,
    },
    highlights: [
      { metric: 'Model size', value: '8.1B MMDiT', note: 'Roughly 30 GB at BF16 with the T5-XXL text encoder' },
      { metric: 'Text rendering', value: 'Strong prompt adherence', note: 'Decisively ahead of SDXL on typography and following' },
      { metric: 'License', value: 'Community threshold', note: 'Revenue-threshold license with a thinner fine-tune ecosystem' },
    ],
    verdict: 'A capable MMDiT image model with good text rendering, held back by heavy memory requirements and a mid-tier license.',
  },
  'hidream-i1-full': {
    slug: 'hidream-i1-full',
    scores: {
      generalQuality: 88,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 91,
      efficiency: 54,
    },
    highlights: [
      { metric: 'Model size', value: '17B sparse DiT', note: 'Four text encoders drive photorealistic detail and fidelity' },
      { metric: 'License', value: 'MIT', note: 'Permissive use unlike FLUX dev and SD 3.5 Large' },
      { metric: 'Memory fit', value: '24 GB via Q4 GGUF', note: 'BF16 needs 64 GB+ and FP8 needs 32-48 GB' },
    ],
    verdict: 'An MIT-licensed photorealistic image model competitive with FLUX dev, paid for with unusually heavy compute requirements.',
  },

  // ---------------------------------------------------------------------------
  // General LLMs
  // ---------------------------------------------------------------------------
  'qwen3-32b': {
    slug: 'qwen3-32b',
    scores: {
      generalQuality: 88,
      coding: 86,
      reasoning: 88,
      multimodalOrCreative: 78,
      efficiency: 76,
    },
    highlights: [
      { metric: 'AIME 2024', value: '~72%', note: 'Thinking mode competitive with previous 70B dense models' },
      { metric: 'Memory fit', value: '24 GB GPU', note: 'Dense 32.8B fits at Q4_K_M with predictable latency' },
      { metric: 'Modes', value: 'Thinking + non-thinking', note: 'Apache-2.0 licensing with multilingual strength' },
    ],
    verdict: 'The leading Apache-2.0 dense 32B all-rounder, with hybrid reasoning that fits a single 24 GB GPU at 4-bit.',
  },
  'qwen3-30b-a3b': {
    slug: 'qwen3-30b-a3b',
    scores: {
      generalQuality: 86,
      coding: 84,
      reasoning: 85,
      multimodalOrCreative: 74,
      efficiency: 95,
    },
    highlights: [
      { metric: 'Active parameters', value: '3.3B of 30.5B', note: 'Approaches dense Qwen3 32B at roughly one-tenth the active compute' },
      { metric: 'Serving throughput', value: 'Several times faster', note: 'Decodes far faster than dense 32B on an RTX 4090' },
      { metric: 'Use case', value: 'Local agent loops', note: 'Efficiency sweet spot for high-concurrency vLLM serving' },
    ],
    verdict: 'The efficiency sweet spot of the Qwen3 line, delivering dense-32B-class quality at MoE speed for agents and servers.',
  },
  'qwen3-235b-a22b': {
    slug: 'qwen3-235b-a22b',
    scores: {
      generalQuality: 95,
      coding: 93,
      reasoning: 94,
      multimodalOrCreative: 86,
      efficiency: 70,
    },
    highlights: [
      { metric: 'Active parameters', value: '22B of 235B', note: 'Frontier open reasoning and coding at MoE cost' },
      { metric: 'License', value: 'Apache-2.0', note: 'Reference permissive flagship for fine-tuning and hosting' },
      { metric: 'Leaderboards', value: 'Frontier tier', note: 'Trades blows with DeepSeek-R1 on math and code at launch' },
    ],
    verdict: 'The Apache-2.0 frontier flagship of the Qwen3 family, matching strong 2025 open reasoning and coding quality with MoE efficiency.',
  },
  'qwen3-8b': {
    slug: 'qwen3-8b',
    scores: {
      generalQuality: 78,
      coding: 76,
      reasoning: 78,
      multimodalOrCreative: 68,
      efficiency: 91,
    },
    highlights: [
      { metric: 'Memory fit', value: '16 GB laptop', note: '8.2B dense model fits at 4-bit with 16K-32K context' },
      { metric: 'Context window', value: '128K tokens', note: 'Toggleable thinking, tool calling, and Apache-2.0 license' },
      { metric: 'Sub-10B positioning', value: 'Competitive mid-tier', note: 'Often beats older 12-14B models in non-thinking mode' },
    ],
    verdict: 'The practical 16 GB laptop sweet spot for hybrid-thinking chat, tools, and mid-level coding under Apache-2.0.',
  },
  'llama-3-3-70b': {
    slug: 'llama-3-3-70b',
    scores: {
      generalQuality: 86,
      coding: 80,
      reasoning: 79,
      multimodalOrCreative: 80,
      efficiency: 68,
    },
    highlights: [
      { metric: 'MMLU', value: '~86%', note: 'Matches or exceeds Llama 3.1 405B on several benchmarks' },
      { metric: 'IFEval', value: '~92%', note: 'Strong instruction following with 128K context' },
      { metric: 'Serving cost', value: '~1/6 of 405B', note: 'Predictable dense inference with mature tooling' },
    ],
    verdict: 'A reliable dense 70B baseline with near-405B chat quality, now trailing newer reasoning-heavy models on math and agentic coding.',
  },
  'llama-4-scout': {
    slug: 'llama-4-scout',
    scores: {
      generalQuality: 82,
      coding: 76,
      reasoning: 78,
      multimodalOrCreative: 82,
      efficiency: 82,
    },
    highlights: [
      { metric: 'Architecture', value: '109B-A17B MoE', note: '16 experts with native image understanding' },
      { metric: 'Context window', value: 'Up to 10M tokens', note: 'Advertised extreme long-context capability' },
      { metric: 'Community feedback', value: 'Mixed coding margins', note: 'Third-party evaluations lagged model-card claims after quantization' },
    ],
    verdict: 'A long-context multimodal MoE for image-aware assistants whose real-world coding and reasoning margins depend heavily on quantization.',
  },
  'gemma-3-27b': {
    slug: 'gemma-3-27b',
    scores: {
      generalQuality: 87,
      coding: 80,
      reasoning: 82,
      multimodalOrCreative: 86,
      efficiency: 76,
    },
    highlights: [
      { metric: 'Memory fit', value: 'Single 24 GB GPU', note: '27.4B multimodal model at Q4_K_M' },
      { metric: 'Context window', value: '128K tokens', note: 'Native image understanding with polished instruction following' },
      { metric: 'Positioning', value: 'Beats older 30-70B', note: 'Strong general chat and vision on one RTX 4090' },
    ],
    verdict: 'Google\'s polished single-GPU multimodal flagship, pairing strong vision and instruction following with a 24 GB footprint.',
  },
  'gemma-3-12b': {
    slug: 'gemma-3-12b',
    scores: {
      generalQuality: 82,
      coding: 74,
      reasoning: 76,
      multimodalOrCreative: 82,
      efficiency: 88,
    },
    highlights: [
      { metric: 'Memory fit', value: '8-16 GB laptops', note: '12B vision model with 128K context' },
      { metric: 'Value positioning', value: 'Lineup value pick', note: 'Outperforms older 7B-9B open models with native vision' },
      { metric: 'Ecosystem', value: 'First-class support', note: 'Ollama, llama.cpp, MLX, and vLLM coverage' },
    ],
    verdict: 'A balanced multimodal 12B model for mainstream laptops, giving up document-OCR accuracy for polished all-round local chat.',
  },
  'mistral-small-3-1-24b': {
    slug: 'mistral-small-3-1-24b',
    scores: {
      generalQuality: 83,
      coding: 79,
      reasoning: 78,
      multimodalOrCreative: 82,
      efficiency: 80,
    },
    highlights: [
      { metric: 'License', value: 'Apache-2.0', note: 'Permissive vision plus 128K context in one 24B model' },
      { metric: 'Memory fit', value: 'Single 24 GB GPU', note: 'Fast function calling and tool use' },
      { metric: 'Positioning', value: 'Beats many 2024 70B', note: 'Competitive with Gemma 3 27B on multimodal tasks' },
    ],
    verdict: 'A standout permissive 24B multimodal generalist for teams that want chat, tools, and vision in one Apache-2.0 model.',
  },
  'deepseek-v3-0324': {
    slug: 'deepseek-v3-0324',
    scores: {
      generalQuality: 94,
      coding: 93,
      reasoning: 89,
      multimodalOrCreative: 88,
      efficiency: 74,
    },
    highlights: [
      { metric: 'Architecture', value: '685B-A37B MoE', note: 'Multi-head latent attention compresses KV cache sharply' },
      { metric: 'License', value: 'MIT', note: 'Frontier-class coding and bilingual writing' },
      { metric: 'Positioning', value: 'Near closed frontier', note: 'Third-party coding evaluations rival closed flagships' },
    ],
    verdict: 'An MIT-licensed frontier generalist whose compressed KV cache and coding strength make it a top open base model despite its size.',
  },

  // ---------------------------------------------------------------------------
  // Reasoning specialists
  // ---------------------------------------------------------------------------
  'deepseek-r1-671b': {
    slug: 'deepseek-r1-671b',
    scores: {
      generalQuality: 94,
      coding: 92,
      reasoning: 96,
      multimodalOrCreative: 82,
      efficiency: 66,
    },
    highlights: [
      { metric: 'LiveCodeBench', value: '~65.9%', note: 'Frontier open coding reasoning at release' },
      { metric: 'MATH-500', value: '97.3%', note: 'o1-class competition math performance' },
      { metric: 'KV cache', value: '~0.55 GB per 8K', note: 'MLA compression makes long reasoning practical' },
    ],
    verdict: 'The MIT-licensed reasoning flagship that brought transparent long chain-of-thought to open weights, still strong but no longer alone at the top.',
  },
  'deepseek-r1-distill-qwen-32b': {
    slug: 'deepseek-r1-distill-qwen-32b',
    scores: {
      generalQuality: 84,
      coding: 84,
      reasoning: 89,
      multimodalOrCreative: 72,
      efficiency: 84,
    },
    highlights: [
      { metric: 'AIME 2024', value: '~72.6%', note: 'Dramatically ahead of the original Qwen2.5-32B base' },
      { metric: 'MATH-500', value: '~94.3%', note: 'Best open reasoning quality that fits a 24 GB GPU at Q4_K_M' },
      { metric: 'License', value: 'MIT', note: 'Dense 32.8B distill with predictable serving' },
    ],
    verdict: 'The go-to reasoning model for a single 24 GB GPU, strong on competition math and code with a smaller context than full R1.',
  },
  'deepseek-r1-distill-qwen-14b': {
    slug: 'deepseek-r1-distill-qwen-14b',
    scores: {
      generalQuality: 80,
      coding: 78,
      reasoning: 84,
      multimodalOrCreative: 66,
      efficiency: 90,
    },
    highlights: [
      { metric: 'AIME 2024', value: '~69.7%', note: 'Far ahead of its Qwen2.5-14B base on competition math' },
      { metric: 'Memory fit', value: '12-16 GB GPU', note: 'Best reasoning tier for 16 GB laptops' },
      { metric: 'License', value: 'MIT', note: 'Handles common coding-interview problems with visible chains of thought' },
    ],
    verdict: 'The best compact reasoning distill for 12-16 GB hardware, clearly below the 32B sibling on hard problems but far cheaper to run.',
  },
  'qwq-32b': {
    slug: 'qwq-32b',
    scores: {
      generalQuality: 82,
      coding: 86,
      reasoning: 88,
      multimodalOrCreative: 70,
      efficiency: 82,
    },
    highlights: [
      { metric: 'LiveCodeBench', value: '~63.4%', note: 'Strong code reasoning from a 32.8B RL-trained model' },
      { metric: 'Positioning', value: 'Beat R1 on several evals', note: 'Matched or exceeded 671B R1 on select AIME and coding tests' },
      { metric: 'License', value: 'Apache-2.0', note: 'Native tool calling and single 24 GB GPU fit at Q4_K_M' },
    ],
    verdict: 'An Apache-2.0 RL-trained reasoning specialist with stronger tool use than SFT distills, now superseded by newer Qwen3 thinking models.',
  },
  'phi-4-reasoning-plus': {
    slug: 'phi-4-reasoning-plus',
    scores: {
      generalQuality: 81,
      coding: 72,
      reasoning: 86,
      multimodalOrCreative: 66,
      efficiency: 88,
    },
    highlights: [
      { metric: 'STEM accuracy', value: 'Competitive with 32B distills', note: 'Tuned on synthetic STEM data and reinforced thinking' },
      { metric: 'Memory fit', value: '16 GB GPU', note: '14.7B parameter reasoning model under MIT license' },
      { metric: 'Trade-off', value: 'Concise answers', note: 'Limited coding-agent and tool-use capabilities versus generalists' },
    ],
    verdict: 'A concise, STEM-focused MIT reasoner that punches above its 14B weight on textbook math and science but is not a general chat leader.',
  },
  'gpt-oss-20b': {
    slug: 'gpt-oss-20b',
    scores: {
      generalQuality: 83,
      coding: 80,
      reasoning: 86,
      multimodalOrCreative: 70,
      efficiency: 92,
    },
    highlights: [
      { metric: 'Active parameters', value: '3.6B of 21B', note: 'Native MXFP4 weights fit a 16 GB-class machine' },
      { metric: 'Reasoning effort', value: 'Configurable', note: 'Trade latency for accuracy at request time' },
      { metric: 'License', value: 'Apache-2.0', note: 'Polished tool calling with strong math reasoning for its size' },
    ],
    verdict: 'OpenAI\'s fast Apache-2.0 reasoning MoE, offering adjustable effort and tool calling for local 16 GB deployment.',
  },

  // ---------------------------------------------------------------------------
  // Video generation
  // ---------------------------------------------------------------------------
  'wan-2-1-14b': {
    slug: 'wan-2-1-14b',
    scores: {
      generalQuality: 86,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 90,
      efficiency: 64,
    },
    highlights: [
      { metric: 'Positioning', value: 'Top open video model', note: 'Competitive with HunyuanVideo and ahead on large motion and prompt adherence' },
      { metric: 'Modes', value: 'T2V and I2V', note: 'Bilingual Chinese and English prompting with camera control' },
      { metric: 'License', value: 'Apache-2.0', note: '24 GB GPUs run FP8 with low-VRAM workflows' },
    ],
    verdict: 'The leading Apache-2.0 open video generator for motion quality and control, at roughly 10x the memory of tiny video models.',
  },
  'wan-2-1-1-3b': {
    slug: 'wan-2-1-1-3b',
    scores: {
      generalQuality: 72,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 75,
      efficiency: 92,
    },
    highlights: [
      { metric: 'Footprint', value: '8 GB Mac / 12 GB GPU', note: 'Generates 480P 5-second clips on modest hardware' },
      { metric: 'Model size', value: '1.3B DiT', note: 'umT5-XXL conditioning with Apache-2.0 weights' },
      { metric: 'Positioning', value: 'Preview tier', note: 'Stronger prompt adherence than LTX at lower frame rate' },
    ],
    verdict: 'The accessible Apache-2.0 video preview model for small GPUs, best treated as a draft and training tier rather than final delivery.',
  },
  'hunyuan-video-13b': {
    slug: 'hunyuan-video-13b',
    scores: {
      generalQuality: 87,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 90,
      efficiency: 54,
    },
    highlights: [
      { metric: 'VBench', value: 'Led open video at release', note: 'Top quality and motion scores ahead of CogVideoX and Mochi 1' },
      { metric: 'Strength', value: 'Cinematic realism', note: 'Strong human realism and large-motion quality' },
      { metric: 'Compute cost', value: '60-80 GB BF16', note: 'Consumer 24 GB GPUs rely on FP8 with block swap' },
    ],
    verdict: 'A cinematic text-to-video model with excellent realism, limited by heavy memory needs and a regional community license.',
  },
  'ltx-video-2b': {
    slug: 'ltx-video-2b',
    scores: {
      generalQuality: 70,
      coding: null,
      reasoning: null,
      multimodalOrCreative: 74,
      efficiency: 94,
    },
    highlights: [
      { metric: 'Latent compression', value: '1:192', note: 'Extreme compression enables 24 fps clips on consumer GPUs' },
      { metric: 'Speed', value: 'Far faster than 14B models', note: 'Usable on 8-12 GB hardware' },
      { metric: 'Positioning', value: 'Speed over fidelity', note: 'Below Wan 14B and HunyuanVideo on faces and motion complexity' },
    ],
    verdict: 'A fast 2B video DiT for animatics and social drafts, trading fidelity for speed and low-VRAM accessibility.',
  },

  // ---------------------------------------------------------------------------
  // Vision-language models
  // ---------------------------------------------------------------------------
  'qwen2-5-vl-72b': {
    slug: 'qwen2-5-vl-72b',
    scores: {
      generalQuality: 93,
      coding: 82,
      reasoning: 86,
      multimodalOrCreative: 95,
      efficiency: 56,
    },
    highlights: [
      { metric: 'Open vision benchmarks', value: 'Led at release', note: 'Strong DocVQA, ChartQA, MMMU, and Video-MME results' },
      { metric: 'Grounding', value: 'Absolute coordinates', note: 'Reference open choice for GUI agents and screen understanding' },
      { metric: 'Context window', value: '128K tokens', note: 'Long video and multi-image reasoning at 73.4B parameters' },
    ],
    verdict: 'The frontier open document and grounding engine, delivering sharper OCR and video reasoning than smaller siblings at multi-GPU cost.',
  },
  'qwen2-5-vl-7b': {
    slug: 'qwen2-5-vl-7b',
    scores: {
      generalQuality: 84,
      coding: 76,
      reasoning: 78,
      multimodalOrCreative: 88,
      efficiency: 92,
    },
    highlights: [
      { metric: 'Memory fit', value: '~5 GB at Q4_K_M', note: 'Fits 8 GB GPUs with room for KV cache and vision activations' },
      { metric: 'OCR and grounding', value: 'Strong 7B-class', note: 'Ahead of Llama 3.2 11B Vision and Pixtral on OCR and coordinates' },
      { metric: 'Context window', value: '128K tokens', note: 'Apache-2.0 dynamic-resolution vision with JSON-friendly extraction' },
    ],
    verdict: 'The go-to Apache-2.0 local vision model for OCR, chart reading, and screen grounding on 8 GB hardware.',
  },
  'pixtral-12b': {
    slug: 'pixtral-12b',
    scores: {
      generalQuality: 80,
      coding: 78,
      reasoning: 75,
      multimodalOrCreative: 84,
      efficiency: 78,
    },
    highlights: [
      { metric: 'Input flexibility', value: 'Native resolution', note: 'Arbitrary aspect ratios in a single pass with 128K context' },
      { metric: 'Screenshot-to-code', value: 'Strong text backbone', note: 'Mistral-NeMo 12B helps mixed visual and code reasoning' },
      { metric: 'License', value: 'Apache-2.0', note: 'Fits 12 GB GPUs comfortably at Q4_K_M' },
    ],
    verdict: 'A permissively licensed native-resolution VLM that shines on irregular screenshots and code-from-image tasks, though newer rivals lead fine OCR.',
  },
  'internvl3-14b': {
    slug: 'internvl3-14b',
    scores: {
      generalQuality: 85,
      coding: 78,
      reasoning: 81,
      multimodalOrCreative: 88,
      efficiency: 80,
    },
    highlights: [
      { metric: 'MMMU', value: '~72%', note: 'Balanced visual reasoning at 14.8B parameters' },
      { metric: 'DocVQA / ChartQA', value: 'Competitive 14B tier', note: 'Ahead of Llama 3.2 11B Vision and Pixtral 12B' },
      { metric: 'Memory fit', value: '24 GB GPU at FP8', note: 'Strong single-GPU generalist with 32K context' },
    ],
    verdict: 'A balanced Apache-2.0 14B visual generalist that outperforms lighter vision models on diagrams and documents while fitting a 24 GB GPU.',
  },
  'llama-3-2-11b-vision': {
    slug: 'llama-3-2-11b-vision',
    scores: {
      generalQuality: 76,
      coding: 66,
      reasoning: 68,
      multimodalOrCreative: 76,
      efficiency: 78,
    },
    highlights: [
      { metric: 'Positioning', value: 'English photo baseline', note: 'Strong captioning and visual dialogue with 128K context' },
      { metric: 'OCR gap', value: 'Trails Qwen2.5-VL 7B', note: 'Weaker on OCR-heavy documents, charts, and non-English text' },
      { metric: 'Ecosystem', value: 'Broad runtime support', note: 'Ollama, llama.cpp, LM Studio, and MLX builds available' },
    ],
    verdict: 'A mature English photo captioning and visual chat baseline whose ecosystem strength does not make up for weaker OCR and chart accuracy.',
  },
};

export function getModelBenchmarks(slug: string): ModelBenchmarkProfile | undefined {
  return MODEL_BENCHMARKS[slug];
}
