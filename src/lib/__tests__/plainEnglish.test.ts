import { describe, expect, it } from 'vitest';
import type { ModelEntry } from '../../types/model';
import type { QuantFitEvaluation } from '../../types/hardware';
import { ALL_MODELS, getModelBySlug } from '../../data/models';
import { DEFAULT_PAIRING_PREFS, getPresetById } from '../hardwarePresets';
import {
  findFittingAlternatives,
  getFriendlyDownloadSize,
  getFriendlyFitSummary,
  getFriendlyLicense,
  getFriendlySpeedText,
  getOneLineRunCommand,
} from '../plainEnglish';

function makeEval(overrides: Partial<QuantFitEvaluation> = {}): QuantFitEvaluation {
  return {
    format: 'Q4_K_M',
    vramGb: 5,
    diskGb: 5,
    qualityNote: 'Sweet spot',
    status: 'runs-great',
    speedLabel: '~40 tok/s',
    estimatedTokPerSec: 40,
    reason: 'Fits cleanly',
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
    ...overrides,
  };
}

const mac16 = getPresetById('apple-m2-16gb')!;
const rtx3060 = getPresetById('nvidia-rtx-3060-12gb')!;
const rtx4090 = getPresetById('nvidia-rtx-4090-24gb')!;
const cpu16 = getPresetById('cpu-laptop-16gb')!;

describe('getFriendlySpeedText', () => {
  it('maps LLM token speeds into plain-English tiers', () => {
    expect(getFriendlySpeedText(makeEval({ status: 'wont-fit', estimatedTokPerSec: 0 }), 'llm')).toBe(
      'Too large for this device'
    );
    expect(getFriendlySpeedText(makeEval({ estimatedTokPerSec: 42 }), 'llm')).toContain(
      'Instant — faster than reading (~42 tok/s)'
    );
    expect(getFriendlySpeedText(makeEval({ estimatedTokPerSec: 22 }), 'coding')).toContain(
      'Smooth reading speed (~22 tok/s)'
    );
    expect(getFriendlySpeedText(makeEval({ estimatedTokPerSec: 10 }), 'reasoning')).toContain(
      'Comfortable pace (~10 tok/s)'
    );
    expect(getFriendlySpeedText(makeEval({ estimatedTokPerSec: 4 }), 'vision')).toContain(
      'Slow but usable (~4 tok/s)'
    );
    expect(getFriendlySpeedText(makeEval({ estimatedTokPerSec: 1.5 }), 'edge')).toContain(
      'Very slow (~2 tok/s)'
    );
  });

  it('maps non-token modalities cleanly', () => {
    expect(
      getFriendlySpeedText(makeEval({ speedLabel: 'Fast (~2–8s / image)' }), 'image')
    ).toBe('Fast — a few seconds per image');
    expect(
      getFriendlySpeedText(makeEval({ status: 'partial-offload' }), 'image')
    ).toContain('minute or two');
    expect(getFriendlySpeedText(makeEval(), 'audio')).toBe('Real-time speech');
    expect(getFriendlySpeedText(makeEval(), 'embedding')).toBe('Instant document indexing');
    expect(getFriendlySpeedText(makeEval(), 'video')).toContain('couple minutes');
  });
});

describe('getFriendlyDownloadSize', () => {
  it('formats MB and GB tiers with plain-English hints', () => {
    expect(getFriendlyDownloadSize(0.57)).toBe('~570 MB download');
    expect(getFriendlyDownloadSize(2.5)).toBe('~2.5 GB download (tiny)');
    expect(getFriendlyDownloadSize(9.0)).toBe('~9 GB download');
    expect(getFriendlyDownloadSize(42.4)).toBe('~42 GB download (large)');
  });
});

describe('getFriendlyLicense', () => {
  it('explains all four license categories plainly', () => {
    const perm = getFriendlyLicense('permissive', 'Apache-2.0');
    expect(perm.label).toBe('Free & Commercial OK');
    expect(perm.detail).toContain('Apache-2.0');

    expect(getFriendlyLicense('community', 'Llama 3.3 Community').label).toBe(
      'Free with Conditions'
    );
    expect(getFriendlyLicense('non-commercial', 'FLUX.1-dev Non-Commercial').label).toBe(
      'Personal / Non-Commercial Only'
    );
    expect(getFriendlyLicense('research', 'CC-BY-NC').label).toBe(
      'Research & Evaluation Only'
    );
  });
});

describe('getFriendlyFitSummary', () => {
  const sampleModel = getModelBySlug('qwen3-8b')!;

  it('produces clear headline and memory comparison for every fit status', () => {
    const great = getFriendlyFitSummary(sampleModel, makeEval({ status: 'runs-great' }), mac16);
    expect(great.headline).toContain('Runs smoothly');
    expect(great.subtext).toContain('~6.5 GB');

    const tight = getFriendlyFitSummary(sampleModel, makeEval({ status: 'tight-fit' }), mac16);
    expect(tight.headline).toContain('Fits tightly');

    const partial = getFriendlyFitSummary(
      sampleModel,
      makeEval({
        status: 'partial-offload',
        memory: {
          weightsGb: 18,
          kvCacheGb: 2,
          overheadGb: 1,
          totalNeededGb: 21,
          usableVramGb: 11.6,
          totalAddressableGb: 37.2,
          gpuOffloadRatio: 0.55,
          effectiveContext: 8192,
        },
      }),
      rtx3060
    );
    expect(partial.headline).toContain('spills into RAM');
    expect(partial.subtext).toContain('~21 GB');

    const nope = getFriendlyFitSummary(
      sampleModel,
      makeEval({ status: 'wont-fit' }),
      mac16
    );
    expect(nope.headline).toContain('Too large');
  });
});

describe('findFittingAlternatives', () => {
  it('suggests smaller fitting LLMs for qwen3-32b on a 16 GB Mac', () => {
    const qwen32b = getModelBySlug('qwen3-32b');
    expect(qwen32b).toBeDefined();

    const alts = findFittingAlternatives(
      qwen32b!,
      ALL_MODELS,
      mac16,
      DEFAULT_PAIRING_PREFS,
      3
    );

    expect(alts.length).toBeGreaterThan(0);
    expect(alts.length).toBeLessThanOrEqual(3);
    expect(alts.some((a) => a.model.slug === 'qwen3-32b')).toBe(false);
    expect(alts.every((a) => a.model.modality === 'llm')).toBe(true);
    expect(
      alts.every(
        (a) => a.pairing.bestStatus === 'runs-great' || a.pairing.bestStatus === 'tight-fit'
      )
    ).toBe(true);
    expect(alts.some((a) => a.model.slug === 'qwen3-8b')).toBe(true);
  });
});

describe('getOneLineRunCommand', () => {
  it('prefers Ollama for LLMs, ComfyUI for image/video, and MLX on Metal when no Ollama tag exists', () => {
    const qwen8 = getModelBySlug('qwen3-8b')!;
    const qwenCmd = getOneLineRunCommand(qwen8, qwen8.quants[0], mac16);
    expect(qwenCmd.runtimeLabel).toBe('Ollama');
    expect(qwenCmd.command).toContain('ollama run ');

    const flux = getModelBySlug('flux-1-dev')!;
    const fluxCmd = getOneLineRunCommand(flux, flux.quants[0], rtx4090);
    expect(fluxCmd.runtimeLabel).toBe('ComfyUI');
    expect(fluxCmd.command).toContain('python main.py');

    const fluxCpuCmd = getOneLineRunCommand(flux, flux.quants[0], cpu16);
    expect(fluxCpuCmd.command).toContain('--cpu');

    const mlxOnlyModel: ModelEntry = {
      ...qwen8,
      slug: 'mlx-only-demo',
      runtimes: ['mlx'],
      runtimeSpec: {
        hfRepo: 'Org/MLX-Only',
        mlxRepo: 'mlx-community/MLX-Only-4bit',
      },
      quants: [{ format: 'MLX-4bit', bitsPerWeight: 4.5, vramGb: 4.5, diskGb: 4.5, qualityNote: 'MLX' }],
    };
    const mlxCmd = getOneLineRunCommand(mlxOnlyModel, mlxOnlyModel.quants[0], mac16);
    expect(mlxCmd.runtimeLabel).toBe('MLX');
    expect(mlxCmd.command).toContain('mlx_lm.server --model mlx-community/MLX-Only-4bit');
  });
});
