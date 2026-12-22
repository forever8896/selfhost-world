import type { ModelEntry } from '../../types/model';

// Seed model for Milestone 0 — Task 01 replaces this file with the full General LLM catalog.
export const LLM_GENERAL_MODELS: ModelEntry[] = [
  {
    slug: 'qwen3-32b',
    name: 'Qwen3 32B',
    subtitle: 'Hybrid thinking & fast-response 32B dense generalist under Apache-2.0',
    publisher: 'Alibaba Qwen',
    family: 'Qwen3',
    releaseDate: '2025-04',
    modality: 'llm',
    secondaryModalities: ['reasoning', 'coding'],
    architecture: 'dense',
    architectureDetail: 'Dense Transformer (GQA, 64 layers, QK-Norm)',
    totalParamsB: 32.8,
    activeParamsB: 32.8,
    contextLength: 131072,
    defaultContextLength: 16384,
    kvCacheGbPer8k: 2.0,
    license: 'Apache-2.0',
    licenseCategory: 'permissive',
    commercialUse: 'Fully permitted for commercial self-hosting, fine-tuning, and redistribution.',
    runtimes: ['ollama', 'llamacpp', 'mlx', 'vllm', 'lmstudio', 'sglang', 'openwebui'],
    runtimeSpec: {
      ollamaTag: 'qwen3:32b',
      hfRepo: 'Qwen/Qwen3-32B',
      hfGgufRepo: 'Qwen/Qwen3-32B-GGUF',
      mlxRepo: 'mlx-community/Qwen3-32B-4bit',
      vllmExtraFlags: '--enable-reasoning --reasoning-parser deepseek_r1',
      llamaCppExtraFlags: '--jinja',
    },
    quants: [
      {
        format: 'BF16',
        bitsPerWeight: 16,
        vramGb: 65.6,
        diskGb: 65.5,
        qualityNote: 'Full reference precision; best on H100 80 GB or 128 GB Mac.',
      },
      {
        format: 'Q8_0',
        bitsPerWeight: 8.5,
        vramGb: 34.8,
        diskGb: 34.8,
        qualityNote: 'Virtually indistinguishable from BF16.',
        ollamaTag: 'qwen3:32b-q8_0',
      },
      {
        format: 'Q6_K',
        bitsPerWeight: 6.6,
        vramGb: 26.9,
        diskGb: 26.9,
        qualityNote: 'Near-lossless for 32 GB RTX 5090 or 48 GB Mac.',
      },
      {
        format: 'Q4_K_M',
        bitsPerWeight: 4.85,
        vramGb: 19.8,
        diskGb: 19.8,
        qualityNote: 'Daily-driver sweet spot for 24 GB GPUs and 36 GB+ Macs.',
        recommended: true,
        ollamaTag: 'qwen3:32b-q4_K_M',
      },
      {
        format: 'MLX-4bit',
        bitsPerWeight: 4.5,
        vramGb: 18.5,
        diskGb: 18.4,
        qualityNote: 'Fastest native Apple Silicon format.',
        mlxRepo: 'mlx-community/Qwen3-32B-4bit',
      },
    ],
    summary:
      'Apache-2.0 32.8B dense flagship with toggleable thinking/non-thinking modes that fits a single 24 GB GPU at Q4_K_M.',
    goodFor: [
      'Single-GPU (RTX 3090/4090/5090 or 36 GB+ Mac) all-rounder covering chat, writing, coding, and reasoning',
      'Switching dynamically between fast direct replies (/no_think) and deep chain-of-thought (/think)',
      'Structured tool calling and agent loops with 119-language multilingual fluency',
    ],
    tradeOffs: [
      'Needs ~20 GB VRAM at Q4_K_M before KV cache — too big for 16 GB laptops without slow CPU offload',
      'Thinking mode can be verbose on simple questions unless /no_think is used',
    ],
    article: {
      overview: [
        'Qwen3 32B is the largest dense release in Alibaba Qwen’s third-generation open-weights series. It unifies fast instruction following and extended chain-of-thought reasoning inside a single set of weights.',
      ],
      benchmarksAndPositioning: [
        'At 32.8B parameters, Qwen3 32B competes directly with much larger 70B dense models from the previous generation while fitting comfortably inside a single 24 GB consumer GPU at Q4_K_M.',
      ],
      deploymentNotes: [
        'Enable Flash Attention (-fa) and Q8_0 KV cache when pushing past 16K context on 24 GB VRAM cards.',
      ],
    },
    tags: ['apache-2.0', 'hybrid-thinking', 'tool-calling', 'multilingual', '24gb-sweet-spot'],
    relatedSlugs: ['qwen2.5-coder-32b'],
    featured: true,
    popularity: 1,
  },
];
