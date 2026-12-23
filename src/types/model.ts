export type Modality =
  | 'llm'
  | 'coding'
  | 'reasoning'
  | 'vision'
  | 'image'
  | 'audio'
  | 'video'
  | 'embedding'
  | 'edge';

export type ArchitectureKind =
  | 'dense'
  | 'moe'
  | 'vlm'
  | 'diffusion'
  | 'dit'
  | 'encoder'
  | 'encoder-decoder'
  | 'audio-codec'
  | 'hybrid';

export type LicenseCategory = 'permissive' | 'community' | 'non-commercial' | 'research';

export type RuntimeId =
  | 'ollama'
  | 'llamacpp'
  | 'vllm'
  | 'lmstudio'
  | 'mlx'
  | 'sglang'
  | 'comfyui'
  | 'openwebui';

export type QuantFormat =
  | 'FP16'
  | 'BF16'
  | 'FP8'
  | 'Q8_0'
  | 'Q6_K'
  | 'Q5_K_M'
  | 'Q4_K_M'
  | 'IQ4_XS'
  | 'Q3_K_M'
  | 'MLX-8bit'
  | 'MLX-4bit'
  | 'AWQ-4bit'
  | 'NF4'
  | 'GGUF-Q4'
  | 'GGUF-Q8';

export interface QuantTier {
  /** Quantization format label, e.g., "Q4_K_M", "FP8", "MLX-4bit" */
  format: QuantFormat;
  /** Approximate bits per parameter (e.g., 4.85 for Q4_K_M, 16 for BF16) */
  bitsPerWeight: number;
  /** Measured or well-established weights + base runtime footprint in GB */
  vramGb: number;
  /** Download size on disk in GB */
  diskGb: number;
  /** Quality note vs full precision (e.g., "Near-lossless", "Sweet spot", "Noticeable coding loss") */
  qualityNote: string;
  /** True if this is the recommended everyday quantization for most self-hosters */
  recommended?: boolean;
  /** Optional runtime-specific model tag or repo override for this quant */
  ollamaTag?: string;
  hfGgufRepo?: string;
  hfGgufFile?: string;
  mlxRepo?: string;
}

export interface ModelRuntimeSpec {
  /** Official or widely used Ollama library tag (e.g. "qwen2.5-coder:32b") */
  ollamaTag?: string;
  /** Canonical Hugging Face base model repo (e.g. "Qwen/Qwen2.5-Coder-32B-Instruct") */
  hfRepo: string;
  /** Popular GGUF Hugging Face repo (e.g. "bartowski/Qwen2.5-Coder-32B-Instruct-GGUF") */
  hfGgufRepo?: string;
  /** MLX community Hugging Face repo for Apple Silicon (e.g. "mlx-community/Qwen2.5-Coder-32B-Instruct-4bit") */
  mlxRepo?: string;
  /** vLLM / SGLang extra CLI flags if required (e.g. "--enable-auto-tool-choice --tool-call-parser hermes") */
  vllmExtraFlags?: string;
  /** llama-server extra flags if needed (e.g. "--jinja -fa") */
  llamaCppExtraFlags?: string;
  /** ComfyUI workflow / checkpoint notes for image/video/audio models */
  comfyuiNotes?: string;
  /** Direct Python / CLI snippet for audio/embedding/video models outside standard LLM servers */
  customCli?: string;
}

export interface ModelArticleSection {
  heading: string;
  body: string[];
}

export interface ModelEntry {
  /** URL-safe unique slug (e.g., "qwen2.5-coder-32b") */
  slug: string;
  /** Display name (e.g., "Qwen2.5-Coder 32B Instruct") */
  name: string;
  /** Short subtitle summarizing its niche */
  subtitle: string;
  /** Publisher / organization (e.g., "Alibaba Qwen", "DeepSeek", "Meta", "Black Forest Labs") */
  publisher: string;
  /** Model family (e.g., "Qwen2.5", "DeepSeek-R1", "Llama 3.3", "FLUX.1") */
  family: string;
  /** ISO release month or date (e.g., "2024-11", "2025-01", "2025-04") */
  releaseDate: string;
  /** Primary modality */
  modality: Modality;
  /** Additional modalities supported (e.g., vision model that also chats) */
  secondaryModalities?: Modality[];
  /** Architecture kind */
  architecture: ArchitectureKind;
  /** Short technical architecture label (e.g., "Dense Transformer (GQA)", "MoE (256 experts, 8 active + MLA)") */
  architectureDetail: string;
  /** Total parameters in billions (e.g., 32.5, 671, 0.082 for 82M) */
  totalParamsB: number;
  /** Active parameters per token/step in billions (equals totalParamsB for dense models) */
  activeParamsB: number;
  /** Maximum context length in tokens (0 for non-token diffusion/audio models) */
  contextLength: number;
  /** Default practical context window for typical local runs (e.g., 8192, 16384, 32768; 0 if non-LLM) */
  defaultContextLength: number;
  /**
   * Approximate FP16 KV cache footprint in GB per 8,192 tokens of context.
   * Set 0 for non-autoregressive diffusion/embedding/STT models.
   */
  kvCacheGbPer8k: number;
  /** License name (e.g., "Apache-2.0", "MIT", "Llama 3.3 Community", "Gemma Terms", "FLUX.1-dev Non-Commercial") */
  license: string;
  /** License category for filtering */
  licenseCategory: LicenseCategory;
  /** Short 1-sentence commercial usage note */
  commercialUse: string;
  /** Supported self-hosting runtimes */
  runtimes: RuntimeId[];
  /** Runtime identifiers and repo pointers */
  runtimeSpec: ModelRuntimeSpec;
  /** Available quantization tiers from highest to lowest precision (minimum 2 tiers) */
  quants: QuantTier[];
  /** One-sentence encyclopedic summary for cards and search */
  summary: string;
  /** Concrete "What it's actually good for" bullets */
  goodFor: string[];
  /** Honest trade-offs, limitations, or gotchas */
  tradeOffs: string[];
  /** Detailed encyclopedic article sections */
  article: {
    overview: string[];
    benchmarksAndPositioning: string[];
    deploymentNotes: string[];
  };
  /** Capability and use-case tags for search & cross-linking */
  tags: string[];
  /** Slugs of closely related or alternative models */
  relatedSlugs: string[];
  /** Highlight on homepage featured collections */
  featured?: boolean;
  /** Optional relative popularity rank (1 = highest) for default sorting */
  popularity?: number;
  /** Optional deprecation or retirement warning shown on the model page */
  deprecatedNote?: string;
  /** Optional external benchmark / source citations */
  sourceCitations?: Array<{ label: string; metric: string; url: string }>;
}

export interface ModalityMeta {
  id: Modality;
  label: string;
  shortLabel: string;
  description: string;
}

export const MODALITIES: ModalityMeta[] = [
  {
    id: 'llm',
    label: 'General LLMs & Chat',
    shortLabel: 'LLMs',
    description: 'General-purpose instruction, writing, summarization, and assistant models.',
  },
  {
    id: 'coding',
    label: 'Coding & Agentic',
    shortLabel: 'Coding',
    description: 'Models trained for code generation, repository editing, FIM, and tool use.',
  },
  {
    id: 'reasoning',
    label: 'Reasoning & Thinking',
    shortLabel: 'Reasoning',
    description: 'Chain-of-thought models optimized for math, logic, planning, and deep analysis.',
  },
  {
    id: 'vision',
    label: 'Vision & Multimodal',
    shortLabel: 'Vision',
    description: 'Vision-language models for OCR, UI/screenshot analysis, charts, and document understanding.',
  },
  {
    id: 'image',
    label: 'Image Generation',
    shortLabel: 'Image Gen',
    description: 'Text-to-image, editing, and photorealistic diffusion/flow-matching models.',
  },
  {
    id: 'audio',
    label: 'Audio (TTS, STT & Music)',
    shortLabel: 'Audio',
    description: 'Speech recognition (Whisper), expressive text-to-speech, and music generation.',
  },
  {
    id: 'video',
    label: 'Video Generation',
    shortLabel: 'Video',
    description: 'Open-weights text-to-video and image-to-video diffusion transformers.',
  },
  {
    id: 'embedding',
    label: 'Embeddings & Rerankers',
    shortLabel: 'Embeddings',
    description: 'Dense/sparse vector encoders and cross-encoder rerankers for local RAG.',
  },
  {
    id: 'edge',
    label: 'Small & Edge Models',
    shortLabel: 'Edge',
    description: 'Compact 0.5B–4B models built for thin laptops, phones, and offline CPU inference.',
  },
];
