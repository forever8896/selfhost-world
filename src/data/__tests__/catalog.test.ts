import { describe, expect, it } from 'vitest';
import { ALL_MODELS, MODEL_BY_SLUG } from '../models';
import { ALL_GUIDES, GUIDE_BY_SLUG } from '../guides';
import { MODALITIES } from '../../types/model';

const REQUIRED_GUIDE_SLUGS = [
  'quantization-explained',
  'vram-kv-cache-math',
  'choosing-a-runtime',
  'local-coding-agents',
  'local-rag-and-privacy',
  'multi-gpu-and-offloading',
];

describe('OpenWeights Encyclopedia Catalog Integrity', () => {
  it('contains at least 48 unique models with valid required fields', () => {
    expect(ALL_MODELS.length).toBeGreaterThanOrEqual(48);

    const slugs = new Set<string>();
    for (const model of ALL_MODELS) {
      expect(slugs.has(model.slug), `Duplicate model slug: ${model.slug}`).toBe(false);
      slugs.add(model.slug);

      expect(model.name.length).toBeGreaterThan(2);
      expect(model.publisher.length).toBeGreaterThan(1);
      expect(model.summary.length).toBeGreaterThan(20);
      expect(model.totalParamsB).toBeGreaterThan(0);
      expect(model.activeParamsB).toBeGreaterThan(0);
      expect(model.activeParamsB).toBeLessThanOrEqual(model.totalParamsB + 0.01);
      expect(model.quants.length, `${model.slug} needs >= 2 quant tiers`).toBeGreaterThanOrEqual(2);
      expect(model.goodFor.length, `${model.slug} needs >= 2 goodFor bullets`).toBeGreaterThanOrEqual(2);
      expect(model.tradeOffs.length, `${model.slug} needs >= 1 tradeOff`).toBeGreaterThanOrEqual(1);
      expect(model.runtimes.length, `${model.slug} needs >= 1 runtime`).toBeGreaterThanOrEqual(1);
      expect(model.runtimeSpec.hfRepo.length).toBeGreaterThan(3);
      expect(model.article.overview.length).toBeGreaterThanOrEqual(1);
      expect(model.article.benchmarksAndPositioning.length).toBeGreaterThanOrEqual(1);
      expect(model.article.deploymentNotes.length).toBeGreaterThanOrEqual(1);

      for (const q of model.quants) {
        expect(q.vramGb, `${model.slug} ${q.format} vramGb`).toBeGreaterThan(0);
        expect(q.diskGb, `${model.slug} ${q.format} diskGb`).toBeGreaterThan(0);
        expect(q.bitsPerWeight).toBeGreaterThan(0);
      }
    }
  });

  it('covers every one of the 9 modalities with at least 3 primary models each', () => {
    for (const mod of MODALITIES) {
      const primaryCount = ALL_MODELS.filter((m) => m.modality === mod.id).length;
      expect(
        primaryCount,
        `Modality "${mod.id}" has only ${primaryCount} primary models (expected >= 3)`
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it('contains all 6 complete self-hosting guides with valid model cross-links', () => {
    expect(ALL_GUIDES.length).toBeGreaterThanOrEqual(6);
    for (const slug of REQUIRED_GUIDE_SLUGS) {
      const guide = GUIDE_BY_SLUG[slug];
      expect(guide, `Missing required guide: ${slug}`).toBeDefined();
      expect(guide.sections.length, `Guide ${slug} needs >= 4 sections`).toBeGreaterThanOrEqual(4);
      expect(guide.keyTakeaways.length).toBeGreaterThanOrEqual(3);
      for (const modelSlug of guide.relatedModelSlugs) {
        expect(
          MODEL_BY_SLUG[modelSlug],
          `Guide "${slug}" references unknown model slug "${modelSlug}"`
        ).toBeDefined();
      }
    }
  });
});
