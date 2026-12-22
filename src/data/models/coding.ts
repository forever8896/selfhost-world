import type { ModelEntry } from '../../types/model';

// Seed model for Milestone 0 — Task 01 replaces this file with the full Coding & Agentic catalog.
export const CODING_MODELS: ModelEntry[] = [
  {
    slug: 'qwen2.5-coder-32b',
    name: 'Qwen2.5-Coder 32B Instruct',
    subtitle: 'Battle-tested 32B local coding workhorse with strong FIM and refactoring accuracy',
    publisher: 'Alibaba Qwen',
    family: 'Qwen2.5-Coder',
    releaseDate: '2024-11',
    modality: 'coding',
    secondaryModalities: ['llm'],
    architecture: 'dense',
    architectureDetail: 'Dense Transformer (GQA, 64 layers)',
    totalParamsB: 32.5,
    activeParamsB: 32.5,
    contextLength: 131072,
    defaultContextLength: 16384,
    kvCacheGbPer8k: 2.0,
    license: 'Apache-2.0',
    licenseCategory: 'permissive',
    commercialUse: 'Fully permitted under Apache-2.0.',
    runtimes: ['ollama', 'llamacpp', 'mlx', 'vllm', 'lmstudio', 'sglang', 'openwebui'],
    runtimeSpec: {
      ollamaTag: 'qwen2.5-coder:32b',
      hfRepo: 'Qwen/Qwen2.5-Coder-32B-Instruct',
      hfGgufRepo: 'Qwen/Qwen2.5-Coder-32B-Instruct-GGUF',
      mlxRepo: 'mlx-community/Qwen2.5-Coder-32B-Instruct-4bit',
    },
    quants: [
      {
        format: 'Q8_0',
        bitsPerWeight: 8.5,
        vramGb: 34.8,
        diskGb: 34.8,
        qualityNote: 'Highest coding precision for 48 GB+ setups.',
        ollamaTag: 'qwen2.5-coder:32b-instruct-q8_0',
      },
      {
        format: 'Q4_K_M',
        bitsPerWeight: 4.85,
        vramGb: 19.9,
        diskGb: 19.9,
        qualityNote: 'Best balance of syntax reliability and 24 GB GPU fit.',
        recommended: true,
        ollamaTag: 'qwen2.5-coder:32b-instruct-q4_K_M',
      },
      {
        format: 'MLX-4bit',
        bitsPerWeight: 4.5,
        vramGb: 18.4,
        diskGb: 18.3,
        qualityNote: 'Crisp Apple Silicon native inference.',
        mlxRepo: 'mlx-community/Qwen2.5-Coder-32B-Instruct-4bit',
      },
    ],
    summary:
      'Apache-2.0 32.5B coding specialist widely used in local Continue.dev, Aider, and OpenCode workflows.',
    goodFor: [
      'Local IDE chat, refactoring, and multi-file edits on 24 GB GPUs or 36–64 GB Macs',
      'Clean syntax generation across Python, TypeScript, Rust, Go, C++, and SQL',
    ],
    tradeOffs: [
      'Older pre-thinking generation — complex multi-step architecture planning trails newer reasoning models',
      'Heavy quantization below Q4_K_M noticeably increases subtle code bugs',
    ],
    article: {
      overview: [
        'Qwen2.5-Coder 32B Instruct was trained on 5.5 trillion tokens of source code, text-code grounding, and synthetic code data, establishing the benchmark for single-GPU local coding assistants.',
      ],
      benchmarksAndPositioning: [
        'Remains a favorite for deterministic, fast code completion without long chain-of-thought latency.',
      ],
      deploymentNotes: [
        'Avoid quantizing below Q4_K_M for coding tasks; keep temperature low (0.0–0.2) for edits and diffs.',
      ],
    },
    tags: ['apache-2.0', 'coding', 'fim', 'ide-assistant', '24gb-sweet-spot'],
    relatedSlugs: ['qwen3-32b'],
    featured: true,
    popularity: 2,
  },
];
