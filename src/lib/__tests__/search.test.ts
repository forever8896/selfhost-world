import { describe, expect, it } from 'vitest';
import type { ModelEntry } from '../../types/model';
import type { GuideEntry } from '../../types/guide';
import type { ModelPairingResult } from '../../types/hardware';
import { CURATED_STACKS } from '../../data/stacks';
import { HARDWARE_PRESETS } from '../hardwarePresets';
import {
  filterModels,
  scoreModel,
  searchAll,
  searchGuides,
  searchModels,
  searchModelsScored,
} from '../search';

function makeModel(overrides: Partial<ModelEntry> = {}): ModelEntry {
  return {
    slug: 'base-model',
    name: 'Base Model',
    subtitle: 'General assistant',
    publisher: 'OpenOrg',
    family: 'BaseFamily',
    releaseDate: '2025-01',
    modality: 'llm',
    architecture: 'dense',
    architectureDetail: 'Dense Transformer',
    totalParamsB: 8,
    activeParamsB: 8,
    contextLength: 32768,
    defaultContextLength: 8192,
    kvCacheGbPer8k: 1.0,
    license: 'Apache-2.0',
    licenseCategory: 'permissive',
    commercialUse: 'Permitted',
    runtimes: ['ollama', 'llamacpp'],
    runtimeSpec: {
      hfRepo: 'OpenOrg/Base-Model',
    },
    quants: [
      { format: 'Q8_0', bitsPerWeight: 8.5, vramGb: 8.5, diskGb: 8.5, qualityNote: 'High' },
      { format: 'Q4_K_M', bitsPerWeight: 4.85, vramGb: 4.9, diskGb: 4.9, qualityNote: 'Sweet spot', recommended: true },
    ],
    summary: 'A dependable baseline open-weights model.',
    goodFor: ['General chat'],
    tradeOffs: ['None'],
    article: { overview: ['o'], benchmarksAndPositioning: ['b'], deploymentNotes: ['d'] },
    tags: ['general'],
    relatedSlugs: [],
    ...overrides,
  };
}

function makeGuide(overrides: Partial<GuideEntry> = {}): GuideEntry {
  return {
    slug: 'base-guide',
    title: 'Base Guide',
    subtitle: 'Practical walkthrough',
    category: 'Fundamentals',
    readingTimeMin: 6,
    updatedDate: '2025-03',
    summary: 'An introduction to running models locally.',
    keyTakeaways: ['Keep weights in VRAM'],
    sections: [
      {
        id: 'intro',
        heading: 'Getting Started',
        paragraphs: ['Start with a clean quantization choice.'],
      },
    ],
    relatedModelSlugs: [],
    relatedGuideSlugs: [],
    ...overrides,
  };
}

function makePairing(bestStatus: ModelPairingResult['bestStatus']): ModelPairingResult {
  return {
    bestStatus,
    fitScore: bestStatus === 'runs-great' ? 95 : bestStatus === 'tight-fit' ? 75 : 40,
    allQuants: [],
    bestQuant: {
      format: 'Q4_K_M',
      vramGb: 5,
      diskGb: 5,
      qualityNote: 'Sweet spot',
      status: bestStatus,
      estimatedTokPerSec: 40,
      speedLabel: '~40 tok/s',
      reason: 'Fixture',
      memory: {
        weightsGb: 5,
        kvCacheGb: 1,
        overheadGb: 0.5,
        totalNeededGb: 6.5,
        usableVramGb: 12,
        totalAddressableGb: 12,
        gpuOffloadRatio: 1,
        effectiveContext: 8192,
      },
    },
  };
}

const CANONICAL_SLUGS = new Set([
  'qwen3-32b', 'qwen3-30b-a3b', 'qwen3-235b-a22b', 'qwen3-8b', 'llama-3-3-70b', 'llama-4-scout', 'gemma-3-27b', 'gemma-3-12b', 'mistral-small-3-1-24b', 'deepseek-v3-0324',
  'qwen2-5-coder-32b', 'qwen2-5-coder-14b', 'qwen2-5-coder-7b', 'devstral-small-24b', 'codestral-22b', 'deepseek-coder-v2-lite', 'qwen3-coder-30b-a3b',
  'deepseek-r1-671b', 'deepseek-r1-distill-qwen-32b', 'deepseek-r1-distill-qwen-14b', 'qwq-32b', 'phi-4-reasoning-plus', 'gpt-oss-20b',
  'qwen3-4b', 'qwen3-1-7b', 'gemma-3-4b', 'llama-3-2-3b', 'smollm2-1-7b',
  'qwen2-5-vl-72b', 'qwen2-5-vl-7b', 'pixtral-12b', 'internvl3-14b', 'llama-3-2-11b-vision',
  'flux-1-dev', 'flux-1-schnell', 'flux-1-kontext-dev', 'sdxl-1-0', 'sd-3-5-large', 'hidream-i1-full',
  'whisper-large-v3-turbo', 'whisper-large-v3', 'kokoro-82m', 'chatterbox-tts', 'orpheus-3b-tts', 'ace-step-3-5b',
  'wan-2-1-14b', 'wan-2-1-1-3b', 'hunyuan-video-13b', 'ltx-video-2b',
  'bge-m3', 'nomic-embed-text-v1-5', 'qwen3-embedding-8b', 'qwen3-embedding-0-6b', 'bge-reranker-v2-m3',
]);

describe('searchModels', () => {
  const models: ModelEntry[] = [
    makeModel({
      slug: 'qwen2-5-coder-32b',
      name: 'Qwen2.5-Coder 32B Instruct',
      publisher: 'Alibaba Qwen',
      family: 'Qwen2.5',
      modality: 'coding',
      secondaryModalities: ['llm'],
      architecture: 'dense',
      totalParamsB: 32.8,
      activeParamsB: 32.8,
      contextLength: 131072,
      license: 'Apache-2.0',
      licenseCategory: 'permissive',
      runtimes: ['ollama', 'llamacpp', 'mlx', 'vllm'],
      tags: ['fim', 'repository-editing', 'agentic'],
      summary: 'Strong dense coding model for single 24 GB GPUs.',
      goodFor: ['Refactoring TypeScript and Python repositories'],
      featured: true,
      popularity: 1,
    }),
    makeModel({
      slug: 'deepseek-r1-distill-qwen-32b',
      name: 'DeepSeek-R1 Distill 32B',
      publisher: 'DeepSeek',
      family: 'DeepSeek-R1',
      modality: 'reasoning',
      architecture: 'dense',
      totalParamsB: 32.8,
      activeParamsB: 32.8,
      contextLength: 131072,
      license: 'MIT',
      licenseCategory: 'permissive',
      runtimes: ['ollama', 'llamacpp', 'vllm', 'sglang'],
      tags: ['chain-of-thought', 'math'],
      summary: 'Distilled reasoning model built on Qwen.',
      goodFor: ['Logic proofs and step-by-step analysis'],
      featured: true,
      popularity: 2,
    }),
    makeModel({
      slug: 'flux-1-dev',
      name: 'FLUX.1 [dev]',
      publisher: 'Black Forest Labs',
      family: 'FLUX.1',
      modality: 'image',
      architecture: 'dit',
      totalParamsB: 12,
      activeParamsB: 12,
      contextLength: 0,
      defaultContextLength: 0,
      kvCacheGbPer8k: 0,
      license: 'FLUX.1-dev Non-Commercial',
      licenseCategory: 'non-commercial',
      runtimes: ['comfyui'],
      tags: ['photorealism', 'typography'],
      summary: 'High-fidelity text-to-image diffusion transformer.',
      goodFor: ['Product mockups and crisp text rendering'],
      popularity: 3,
    }),
    makeModel({
      slug: 'alpha-summary-only',
      name: 'Alpha Utility',
      publisher: 'OtherLab',
      family: 'Alpha',
      modality: 'llm',
      runtimes: ['ollama'],
      tags: ['chat'],
      summary: 'Inspired by nebula workflows.',
      goodFor: ['Testing nebula prompts'],
      popularity: 4,
    }),
    makeModel({
      slug: 'beta-meta-only',
      name: 'Beta Utility',
      publisher: 'OtherLab',
      family: 'Beta',
      modality: 'vision',
      runtimes: ['vllm'],
      tags: ['ocr'],
      summary: 'Vision model with strong OCR.',
      goodFor: ['Reading invoices'],
      popularity: 5,
    }),
    makeModel({
      slug: 'gamma-tag-hit',
      name: 'Gamma Utility',
      publisher: 'OtherLab',
      family: 'Gamma',
      modality: 'llm',
      runtimes: ['ollama'],
      tags: ['nebula'],
      summary: 'Tagged for testing.',
      goodFor: ['Chat'],
      popularity: 6,
    }),
    makeModel({
      slug: 'delta-publisher-hit',
      name: 'Delta Utility',
      publisher: 'Nebula Labs',
      family: 'Delta',
      modality: 'llm',
      runtimes: ['ollama'],
      tags: ['chat'],
      summary: 'Published by a specialist lab.',
      goodFor: ['Chat'],
      popularity: 7,
    }),
    makeModel({
      slug: 'nebula-exact',
      name: 'Nebula Exact',
      publisher: 'OtherLab',
      family: 'Other',
      modality: 'llm',
      runtimes: ['ollama'],
      tags: ['chat'],
      summary: 'Top-ranked exact match fixture.',
      goodFor: ['Chat'],
      popularity: 99,
    }),
  ];

  it('returns all models in original order for empty or whitespace queries without mutating input', () => {
    const snapshot = models.map((m) => m.slug);
    expect(searchModels(models, '').map((m) => m.slug)).toEqual(snapshot);
    expect(searchModels(models, '   \t\n  ').map((m) => m.slug)).toEqual(snapshot);
    expect(searchModels(models, '')).not.toBe(models);
  });

  it('enforces weighting hierarchy: slug/name > publisher/family > tags > modality/runtimes > summary/goodFor', () => {
    const ranked = searchModels(models, 'nebula');
    expect(ranked.map((m) => m.slug)).toEqual([
      'nebula-exact',
      'delta-publisher-hit',
      'gamma-tag-hit',
      'alpha-summary-only',
    ]);

    const exact = scoreModel(models.find((m) => m.slug === 'nebula-exact')!, 'nebula');
    const pub = scoreModel(models.find((m) => m.slug === 'delta-publisher-hit')!, 'nebula');
    const tag = scoreModel(models.find((m) => m.slug === 'gamma-tag-hit')!, 'nebula');
    const summary = scoreModel(models.find((m) => m.slug === 'alpha-summary-only')!, 'nebula');

    expect(exact).toBeGreaterThan(pub);
    expect(pub).toBeGreaterThan(tag);
    expect(tag).toBeGreaterThan(summary);
  });

  it('boosts exact slug match above partial match even with lower popularity', () => {
    const results = searchModelsScored(models, 'qwen2-5-coder-32b');
    expect(results[0]?.item.slug).toBe('qwen2-5-coder-32b');
    expect(results[0]?.score).toBeGreaterThan(200);
  });

  it('supports case-insensitive and dot/hyphen-normalized matching', () => {
    expect(searchModels(models, 'QWEN2.5').map((m) => m.slug)).toContain('qwen2-5-coder-32b');
    expect(searchModels(models, 'qwen2-5').map((m) => m.slug)).toContain('qwen2-5-coder-32b');
    expect(searchModels(models, 'FLUX.1').map((m) => m.slug)).toEqual(['flux-1-dev']);
  });

  it('uses AND semantics for multi-word queries across different fields', () => {
    expect(searchModels(models, 'deepseek vllm mit').map((m) => m.slug)).toEqual([
      'deepseek-r1-distill-qwen-32b',
    ]);
    expect(searchModels(models, 'coding typescript mlx').map((m) => m.slug)).toEqual([
      'qwen2-5-coder-32b',
    ]);
    // One unmatched token eliminates the result
    expect(searchModels(models, 'deepseek comfyui')).toEqual([]);
  });

  it('returns empty array when no models match', () => {
    expect(searchModels(models, 'nonexistent-xyz-9999')).toEqual([]);
  });

  it('breaks score ties by popularity ascending', () => {
    const tied = [
      makeModel({ slug: 'low-pop', name: 'Tied Model', popularity: 10 }),
      makeModel({ slug: 'high-pop', name: 'Tied Model', popularity: 2 }),
    ];
    expect(searchModels(tied, 'tied').map((m) => m.slug)).toEqual(['high-pop', 'low-pop']);
  });

  it('filters by modality (including secondaryModalities), runtime, license, architecture, size, context, featured, and tag', () => {
    expect(filterModels(models, { modality: 'llm' }).map((m) => m.slug)).toContain('qwen2-5-coder-32b');
    expect(filterModels(models, { modality: 'image' }).map((m) => m.slug)).toEqual(['flux-1-dev']);
    expect(filterModels(models, { runtime: 'sglang' }).map((m) => m.slug)).toEqual(['deepseek-r1-distill-qwen-32b']);
    expect(filterModels(models, { runtime: ['comfyui', 'sglang'] }).map((m) => m.slug)).toEqual([
      'deepseek-r1-distill-qwen-32b',
      'flux-1-dev',
    ]);
    expect(filterModels(models, { licenseCategory: 'non-commercial' }).map((m) => m.slug)).toEqual(['flux-1-dev']);
    expect(filterModels(models, { architecture: 'dit' }).map((m) => m.slug)).toEqual(['flux-1-dev']);
    expect(filterModels(models, { minParamsB: 30 }).map((m) => m.slug)).toEqual([
      'qwen2-5-coder-32b',
      'deepseek-r1-distill-qwen-32b',
    ]);
    expect(filterModels(models, { maxParamsB: 8 }).every((m) => m.totalParamsB <= 8)).toBe(true);
    expect(filterModels(models, { minContextLength: 100000 }).map((m) => m.slug)).toEqual([
      'qwen2-5-coder-32b',
      'deepseek-r1-distill-qwen-32b',
    ]);
    expect(filterModels(models, { featuredOnly: true }).map((m) => m.slug)).toEqual([
      'qwen2-5-coder-32b',
      'deepseek-r1-distill-qwen-32b',
    ]);
    expect(filterModels(models, { tag: 'TYPOGRAPHY' }).map((m) => m.slug)).toEqual(['flux-1-dev']);
  });

  it('filters by hardware fit status using pairingBySlug', () => {
    const pairingBySlug: Record<string, ModelPairingResult> = {
      'qwen2-5-coder-32b': makePairing('tight-fit'),
      'deepseek-r1-distill-qwen-32b': makePairing('wont-fit'),
      'flux-1-dev': makePairing('runs-great'),
    };
    const playable = searchModels(models, '', {
      fitStatuses: ['runs-great', 'tight-fit'],
      pairingBySlug,
    });
    expect(playable.map((m) => m.slug)).toEqual(['qwen2-5-coder-32b', 'flux-1-dev']);

    const combo = searchModels(models, '32b', {
      runtime: 'ollama',
      licenseCategory: 'permissive',
      fitStatuses: ['tight-fit'],
      pairingBySlug,
    });
    expect(combo.map((m) => m.slug)).toEqual(['qwen2-5-coder-32b']);
  });
});

describe('searchGuides and searchAll', () => {
  const guides: GuideEntry[] = [
    makeGuide({
      slug: 'quantization-explained',
      title: 'Quantization Explained',
      category: 'Hardware & Math',
      summary: 'How Q4_K_M, FP8, and MLX-4bit trade precision for VRAM savings.',
      keyTakeaways: ['Q4_K_M is the everyday sweet spot'],
      sections: [
        {
          id: 'kv',
          heading: 'KV Cache Overhead',
          paragraphs: ['Long context windows grow VRAM linearly.'],
          callout: {
            kind: 'tip',
            title: 'Flash Attention',
            body: 'Enable q8_0 KV cache quantization on tight cards.',
          },
        },
      ],
    }),
    makeGuide({
      slug: 'ollama-vs-llamacpp',
      title: 'Ollama vs llama.cpp',
      category: 'Runtimes',
      summary: 'Choosing between one-command ergonomics and raw control.',
      keyTakeaways: ['Use llama-server for custom offload flags'],
      sections: [
        {
          id: 'perf',
          heading: 'Layer Offloading',
          paragraphs: ['Set -ngl explicitly when splitting between VRAM and RAM.'],
        },
      ],
    }),
  ];

  const models: ModelEntry[] = [
    makeModel({
      slug: 'qwen3-8b',
      name: 'Qwen3 8B',
      summary: 'Balanced 8B model with Flash Attention friendly KV cache.',
      tags: ['quantization'],
    }),
  ];

  it('returns all guides on empty query and supports category filter', () => {
    expect(searchGuides(guides, '').length).toBe(2);
    expect(searchGuides(guides, '   ', 'Runtimes').map((g) => g.slug)).toEqual([
      'ollama-vs-llamacpp',
    ]);
  });

  it('ranks exact guide title/slug match first and searches inside sections and callouts', () => {
    expect(searchGuides(guides, 'quantization-explained').map((g) => g.slug)).toEqual([
      'quantization-explained',
    ]);
    expect(searchGuides(guides, 'flash attention q8_0').map((g) => g.slug)).toEqual([
      'quantization-explained',
    ]);
    expect(searchGuides(guides, 'offloading -ngl').map((g) => g.slug)).toEqual([
      'ollama-vs-llamacpp',
    ]);
    expect(searchGuides(guides, 'quantization', 'Runtimes')).toEqual([]);
  });

  it('searchAll returns matching models and guides together', () => {
    const all = searchAll(models, guides, '');
    expect(all.models).toHaveLength(1);
    expect(all.guides).toHaveLength(2);

    const hit = searchAll(models, guides, 'flash attention');
    expect(hit.models.map((m) => m.slug)).toEqual(['qwen3-8b']);
    expect(hit.guides.map((g) => g.slug)).toEqual(['quantization-explained']);

    const miss = searchAll(models, guides, 'does-not-exist');
    expect(miss).toEqual({ models: [], guides: [] });
  });
});

describe('CURATED_STACKS integrity', () => {
  it('has 6-8 unique stacks referencing valid hardware presets and canonical model slugs', () => {
    expect(CURATED_STACKS.length).toBeGreaterThanOrEqual(6);
    expect(CURATED_STACKS.length).toBeLessThanOrEqual(8);

    const ids = new Set<string>();
    const validPresetIds = new Set(HARDWARE_PRESETS.map((p) => p.id));

    for (const stack of CURATED_STACKS) {
      expect(ids.has(stack.id)).toBe(false);
      ids.add(stack.id);
      expect(validPresetIds.has(stack.targetPresetId)).toBe(true);
      expect(stack.slots.length).toBeGreaterThan(0);
      expect(stack.quickStartCmd.trim().length).toBeGreaterThan(0);
      expect(stack.totalVramNote.trim().length).toBeGreaterThan(0);

      for (const slot of stack.slots) {
        expect(CANONICAL_SLUGS.has(slot.modelSlug)).toBe(true);
        expect(slot.role.trim().length).toBeGreaterThan(0);
        expect(slot.quantHint.trim().length).toBeGreaterThan(0);
        expect(slot.why.trim().length).toBeGreaterThan(0);
      }
    }
  });
});
