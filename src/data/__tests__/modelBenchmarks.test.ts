import { describe, expect, it } from 'vitest';
import { ALL_MODELS } from '../models';
import {
  MODEL_BENCHMARKS,
  getModelBenchmarks,
  type ModelBenchmarkProfile,
} from '../modelBenchmarks';

const EMOJI_REGEX = /\p{Extended_Pictographic}/u;

const profiles = Object.entries(MODEL_BENCHMARKS);

const SCORE_KEYS = [
  'generalQuality',
  'efficiency',
] as const;

const NULLABLE_SCORE_KEYS = [
  'coding',
  'reasoning',
  'multimodalOrCreative',
] as const;

describe('modelBenchmarks dataset', () => {
  it('covers every model slug in ALL_MODELS with zero missing entries', () => {
    const expectedSlugs = ALL_MODELS.map((m) => m.slug);
    expect(expectedSlugs.length).toBeGreaterThanOrEqual(54);
    const missing = expectedSlugs.filter((slug) => !MODEL_BENCHMARKS[slug]);
    expect(missing).toEqual([]);
  });

  it('has no orphaned or duplicate profile keys', () => {
    const expectedSlugs = new Set(ALL_MODELS.map((m) => m.slug));
    const unknown = Object.keys(MODEL_BENCHMARKS).filter((slug) => !expectedSlugs.has(slug));
    expect(unknown).toEqual([]);
    expect(new Set(ALL_MODELS.map((m) => m.slug)).size).toBe(expectedSlugs.size);
    expect(profiles.length).toBe(expectedSlugs.size);
  });

  it('keeps every profile slug aligned with its record key', () => {
    for (const [key, profile] of profiles) {
      expect(profile.slug).toBe(key);
    }
  });

  it('keeps all required scores within 0-100 and nullable modality scores valid', () => {
    for (const [, profile] of profiles) {
      for (const key of SCORE_KEYS) {
        const value = profile.scores[key];
        expect(Number.isFinite(value), `${profile.slug} ${key} must be finite`).toBe(true);
        expect(value, `${profile.slug} ${key}`).toBeGreaterThanOrEqual(0);
        expect(value, `${profile.slug} ${key}`).toBeLessThanOrEqual(100);
      }
      for (const key of NULLABLE_SCORE_KEYS) {
        const value = profile.scores[key];
        if (value !== null) {
          expect(Number.isFinite(value), `${profile.slug} ${key} must be finite`).toBe(true);
          expect(value, `${profile.slug} ${key}`).toBeGreaterThanOrEqual(0);
          expect(value, `${profile.slug} ${key}`).toBeLessThanOrEqual(100);
        }
      }
    }
  });

  it('provides at least 2 concrete highlights per model', () => {
    for (const [, profile] of profiles) {
      expect(profile.highlights.length, `${profile.slug} highlights`).toBeGreaterThanOrEqual(2);
      expect(profile.highlights.length, `${profile.slug} highlights`).toBeLessThanOrEqual(3);
      for (const highlight of profile.highlights) {
        expect(highlight.metric.trim().length, `${profile.slug} metric`).toBeGreaterThan(0);
        expect(highlight.value.trim().length, `${profile.slug} value`).toBeGreaterThan(0);
        expect(highlight.note.trim().length, `${profile.slug} note`).toBeGreaterThan(0);
      }
    }
  });

  it('provides a non-empty one-sentence verdict for every model', () => {
    for (const [, profile] of profiles) {
      const verdict = profile.verdict.trim();
      expect(verdict.length, `${profile.slug} verdict`).toBeGreaterThan(20);
      expect(verdict.endsWith('.'), `${profile.slug} verdict should end with a period`).toBe(true);
    }
  });

  it('contains zero emojis anywhere in the dataset', () => {
    for (const [key, profile] of profiles) {
      expect(EMOJI_REGEX.test(key), `emoji in key ${key}`).toBe(false);
      expect(EMOJI_REGEX.test(profile.slug), `emoji in slug ${profile.slug}`).toBe(false);
      expect(EMOJI_REGEX.test(profile.verdict), `emoji in verdict ${profile.slug}`).toBe(false);
      for (const highlight of profile.highlights) {
        expect(EMOJI_REGEX.test(highlight.metric), `emoji in metric ${profile.slug}`).toBe(false);
        expect(EMOJI_REGEX.test(highlight.value), `emoji in value ${profile.slug}`).toBe(false);
        expect(EMOJI_REGEX.test(highlight.note), `emoji in note ${profile.slug}`).toBe(false);
      }
    }
    expect(EMOJI_REGEX.test(JSON.stringify(MODEL_BENCHMARKS))).toBe(false);
  });

  it('marks coding and reasoning null only for non-LLM modalities', () => {
    const nonTextModalities = new Set(['audio', 'image', 'video', 'embedding']);
    for (const model of ALL_MODELS) {
      const profile = MODEL_BENCHMARKS[model.slug] as ModelBenchmarkProfile;
      if (nonTextModalities.has(model.modality)) {
        expect(profile.scores.coding, `${model.slug} coding`).toBeNull();
        expect(profile.scores.reasoning, `${model.slug} reasoning`).toBeNull();
      } else {
        expect(profile.scores.coding, `${model.slug} coding`).not.toBeNull();
        expect(profile.scores.reasoning, `${model.slug} reasoning`).not.toBeNull();
      }
    }
  });

  it('exposes profiles through getModelBenchmarks and returns undefined for unknown slugs', () => {
    for (const model of ALL_MODELS) {
      const profile = getModelBenchmarks(model.slug);
      expect(profile).toBeDefined();
      expect(profile?.slug).toBe(model.slug);
      expect(profile).toBe(MODEL_BENCHMARKS[model.slug]);
    }
    expect(getModelBenchmarks('not-a-real-model')).toBeUndefined();
  });
});
