import { describe, expect, it } from 'vitest';
import { GLOSSARY_ENTRIES } from '../glossary';
import { HARDWARE_BENCHMARK_NOTES } from '../hardwareBenchmarks';
import { HARDWARE_PRESETS } from '../../lib/hardwarePresets';

const VALID_GUIDE_SLUGS = new Set([
  'quantization-explained',
  'vram-kv-cache-math',
  'choosing-a-runtime',
  'local-coding-agents',
  'local-rag-and-privacy',
  'multi-gpu-and-offloading',
]);

const CANONICAL_MODEL_SLUGS = new Set([
  'qwen3-32b',
  'qwen3-30b-a3b',
  'qwen3-235b-a22b',
  'qwen3-8b',
  'llama-3-3-70b',
  'llama-4-scout',
  'gemma-3-27b',
  'gemma-3-12b',
  'mistral-small-3-1-24b',
  'deepseek-v3-0324',
  'qwen2-5-coder-32b',
  'qwen2-5-coder-14b',
  'qwen2-5-coder-7b',
  'devstral-small-24b',
  'codestral-22b',
  'deepseek-coder-v2-lite',
  'qwen3-coder-30b-a3b',
  'deepseek-r1-671b',
  'deepseek-r1-distill-qwen-32b',
  'deepseek-r1-distill-qwen-14b',
  'qwq-32b',
  'phi-4-reasoning-plus',
  'gpt-oss-20b',
  'qwen3-4b',
  'qwen3-1-7b',
  'gemma-3-4b',
  'llama-3-2-3b',
  'smollm2-1-7b',
  'qwen2-5-vl-72b',
  'qwen2-5-vl-7b',
  'pixtral-12b',
  'internvl3-14b',
  'llama-3-2-11b-vision',
  'flux-1-dev',
  'flux-1-schnell',
  'flux-1-kontext-dev',
  'sdxl-1-0',
  'sd-3-5-large',
  'hidream-i1-full',
  'whisper-large-v3-turbo',
  'whisper-large-v3',
  'kokoro-82m',
  'chatterbox-tts',
  'orpheus-3b-tts',
  'ace-step-3-5b',
  'wan-2-1-14b',
  'wan-2-1-1-3b',
  'hunyuan-video-13b',
  'ltx-video-2b',
  'bge-m3',
  'nomic-embed-text-v1-5',
  'qwen3-embedding-8b',
  'qwen3-embedding-0-6b',
  'bge-reranker-v2-m3',
]);

const REQUIRED_BENCHMARK_PRESETS = [
  'apple-m2-16gb',
  'apple-m4-pro-24gb',
  'apple-m3-max-64gb',
  'apple-m4-max-128gb',
  'apple-m3-ultra-512gb',
  'nvidia-rtx-3060-12gb',
  'nvidia-rtx-4060ti-16gb',
  'nvidia-rtx-3090-24gb',
  'nvidia-rtx-4090-24gb',
  'nvidia-rtx-5090-32gb',
  'nvidia-2x-3090-48gb',
  'amd-rx-7900-xtx-24gb',
  'amd-strix-halo-128gb',
  'cpu-laptop-16gb',
];

describe('GLOSSARY_ENTRIES', () => {
  it('contains at least 20 unique glossary terms with complete definitions', () => {
    expect(GLOSSARY_ENTRIES.length).toBeGreaterThanOrEqual(20);

    const slugs = new Set<string>();
    const terms = new Set<string>();

    for (const entry of GLOSSARY_ENTRIES) {
      expect(slugs.has(entry.slug), `Duplicate slug: ${entry.slug}`).toBe(false);
      expect(terms.has(entry.term.toLowerCase()), `Duplicate term: ${entry.term}`).toBe(false);
      slugs.add(entry.slug);
      terms.add(entry.term.toLowerCase());

      expect(entry.slug).toMatch(/^[a-z0-9-]+$/);
      expect(entry.term.trim().length).toBeGreaterThan(0);
      expect(entry.category.trim().length).toBeGreaterThan(0);
      expect(entry.shortDef.trim().length).toBeGreaterThan(20);
      expect(entry.explanation.trim().length).toBeGreaterThan(60);
    }
  });

  it('references only valid guide slugs and canonical model slugs', () => {
    for (const entry of GLOSSARY_ENTRIES) {
      if (entry.relatedGuideSlug !== undefined) {
        expect(
          VALID_GUIDE_SLUGS.has(entry.relatedGuideSlug),
          `${entry.slug} has invalid guide slug: ${entry.relatedGuideSlug}`
        ).toBe(true);
      }

      expect(entry.relatedModelSlugs.length).toBeGreaterThan(0);
      for (const modelSlug of entry.relatedModelSlugs) {
        expect(
          CANONICAL_MODEL_SLUGS.has(modelSlug),
          `${entry.slug} has invalid model slug: ${modelSlug}`
        ).toBe(true);
      }
    }
  });
});

describe('HARDWARE_BENCHMARK_NOTES', () => {
  it('covers all required hardware presets with unique, valid preset IDs matching HARDWARE_PRESETS', () => {
    const presetMap = new Map(HARDWARE_PRESETS.map((p) => [p.id, p]));
    const seen = new Set<string>();

    for (const note of HARDWARE_BENCHMARK_NOTES) {
      expect(seen.has(note.presetId), `Duplicate presetId: ${note.presetId}`).toBe(false);
      seen.add(note.presetId);

      const preset = presetMap.get(note.presetId);
      expect(preset, `Unknown presetId: ${note.presetId}`).toBeDefined();
      expect(note.memoryBandwidthGBs).toBe(preset!.memoryBandwidthGBs);
      expect(note.typicalLoadWatts).toBeGreaterThan(note.idleWatts);
      expect(note.idleWatts).toBeGreaterThan(0);
      expect(note.acousticsAndThermals.trim().length).toBeGreaterThan(10);
      expect(note.sweetSpotModels.trim().length).toBeGreaterThan(10);
      expect(note.estimatedSpeedNotes.trim().length).toBeGreaterThan(10);
      expect(note.verdict.trim().length).toBeGreaterThan(10);
    }

    for (const requiredId of REQUIRED_BENCHMARK_PRESETS) {
      expect(seen.has(requiredId), `Missing required benchmark preset: ${requiredId}`).toBe(true);
    }
  });
});
