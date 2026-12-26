import { describe, expect, it } from 'vitest';
import type { ModelEntry } from '../../types/model';
import { getPresetById, DEFAULT_PAIRING_PREFS } from '../hardwarePresets';
import {
  calculateKvCacheGb,
  evaluateModelPairing,
  evaluateQuantFit,
  getUsableVramGb,
} from '../pairing';
import { matchDetectedSignals } from '../detectHardware';
import { generateRuntimeRecipes } from '../commands';

function makeLlm(overrides: Partial<ModelEntry> = {}): ModelEntry {
  return {
    slug: 'test-model',
    name: 'Test LLM',
    subtitle: 'Fixture',
    publisher: 'Test',
    family: 'Test',
    releaseDate: '2025-01',
    modality: 'llm',
    architecture: 'dense',
    architectureDetail: 'Dense Transformer',
    totalParamsB: 8,
    activeParamsB: 8,
    contextLength: 131072,
    defaultContextLength: 8192,
    kvCacheGbPer8k: 1.0,
    license: 'Apache-2.0',
    licenseCategory: 'permissive',
    commercialUse: 'Permitted',
    runtimes: ['ollama', 'llamacpp', 'mlx', 'vllm', 'lmstudio'],
    runtimeSpec: {
      ollamaTag: 'test:8b',
      hfRepo: 'TestOrg/Test-8B',
      hfGgufRepo: 'TestOrg/Test-8B-GGUF',
      mlxRepo: 'mlx-community/Test-8B-4bit',
    },
    quants: [
      { format: 'BF16', bitsPerWeight: 16, vramGb: 16.0, diskGb: 16.0, qualityNote: 'Full' },
      { format: 'Q8_0', bitsPerWeight: 8.5, vramGb: 8.5, diskGb: 8.5, qualityNote: 'Near lossless' },
      { format: 'Q4_K_M', bitsPerWeight: 4.85, vramGb: 4.9, diskGb: 4.9, qualityNote: 'Sweet spot', recommended: true },
      { format: 'MLX-4bit', bitsPerWeight: 4.5, vramGb: 4.6, diskGb: 4.6, qualityNote: 'Apple Silicon' },
    ],
    summary: 'Fixture model.',
    goodFor: ['General chat'],
    tradeOffs: ['None'],
    article: { overview: ['a'], benchmarksAndPositioning: ['b'], deploymentNotes: ['c'] },
    tags: ['test'],
    relatedSlugs: [],
    ...overrides,
  };
}

const model8b = makeLlm();
const model14b = makeLlm({
  slug: 'test-14b',
  totalParamsB: 14.8,
  activeParamsB: 14.8,
  kvCacheGbPer8k: 1.5,
  quants: [
    { format: 'Q8_0', bitsPerWeight: 8.5, vramGb: 15.7, diskGb: 15.7, qualityNote: 'Near lossless' },
    { format: 'Q4_K_M', bitsPerWeight: 4.85, vramGb: 9.0, diskGb: 9.0, qualityNote: 'Sweet spot', recommended: true },
  ],
});
const model32b = makeLlm({
  slug: 'test-32b',
  totalParamsB: 32.8,
  activeParamsB: 32.8,
  kvCacheGbPer8k: 2.0,
  quants: [
    { format: 'BF16', bitsPerWeight: 16, vramGb: 65.6, diskGb: 65.6, qualityNote: 'Full' },
    { format: 'Q8_0', bitsPerWeight: 8.5, vramGb: 34.8, diskGb: 34.8, qualityNote: 'High' },
    { format: 'Q4_K_M', bitsPerWeight: 4.85, vramGb: 19.8, diskGb: 19.8, qualityNote: 'Sweet spot', recommended: true },
  ],
});
const model70b = makeLlm({
  slug: 'test-70b',
  totalParamsB: 70.6,
  activeParamsB: 70.6,
  kvCacheGbPer8k: 2.5,
  quants: [
    { format: 'Q8_0', bitsPerWeight: 8.5, vramGb: 75.0, diskGb: 75.0, qualityNote: 'High' },
    { format: 'Q4_K_M', bitsPerWeight: 4.85, vramGb: 42.5, diskGb: 42.5, qualityNote: 'Sweet spot', recommended: true },
  ],
});
const model30bMoe = makeLlm({
  slug: 'test-30b-moe',
  architecture: 'moe',
  totalParamsB: 30.5,
  activeParamsB: 3.3,
  kvCacheGbPer8k: 1.0,
  quants: [
    { format: 'Q4_K_M', bitsPerWeight: 4.85, vramGb: 18.6, diskGb: 18.6, qualityNote: 'Sweet spot', recommended: true },
  ],
});
const modelEdge3b = makeLlm({
  slug: 'test-3b',
  modality: 'edge',
  totalParamsB: 3.2,
  activeParamsB: 3.2,
  kvCacheGbPer8k: 0.4,
  quants: [
    { format: 'Q4_K_M', bitsPerWeight: 4.85, vramGb: 2.0, diskGb: 2.0, qualityNote: 'Tiny', recommended: true },
  ],
});
const modelImage = makeLlm({
  slug: 'test-flux',
  modality: 'image',
  architecture: 'dit',
  totalParamsB: 12,
  activeParamsB: 12,
  contextLength: 0,
  defaultContextLength: 0,
  kvCacheGbPer8k: 0,
  runtimes: ['comfyui'],
  quants: [
    { format: 'FP8', bitsPerWeight: 8, vramGb: 13.5, diskGb: 11.9, qualityNote: 'Standard', recommended: true },
    { format: 'GGUF-Q4', bitsPerWeight: 4.5, vramGb: 8.8, diskGb: 6.8, qualityNote: '12GB GPU' },
  ],
});

describe('Hardware Pairing Engine (Eval Set >= 18 cases)', () => {
  const mac8 = getPresetById('apple-m1-8gb')!;
  const mac16 = getPresetById('apple-m2-16gb')!;
  const mac64 = getPresetById('apple-m3-max-64gb')!;
  const rtx3060 = getPresetById('nvidia-rtx-3060-12gb')!;
  const rtx4090 = getPresetById('nvidia-rtx-4090-24gb')!;
  const dual3090 = getPresetById('nvidia-2x-3090-48gb')!;
  const amd7900 = getPresetById('amd-rx-7900-xtx-24gb')!;
  const cpu16 = getPresetById('cpu-laptop-16gb')!;

  it('01: computes usable VRAM correctly for Apple Silicon unified memory (default 75% vs high 85%)', () => {
    expect(getUsableVramGb(mac16, DEFAULT_PAIRING_PREFS)).toBe(12);
    expect(getUsableVramGb(mac64, DEFAULT_PAIRING_PREFS)).toBe(48);
    expect(getUsableVramGb(mac64, { ...DEFAULT_PAIRING_PREFS, highUnifiedLimit: true })).toBe(54.4);
  });

  it('02: computes usable VRAM correctly for single and multi-GPU discrete rigs', () => {
    expect(getUsableVramGb(rtx4090)).toBeGreaterThan(22.5);
    expect(getUsableVramGb(dual3090)).toBeGreaterThan(46);
    expect(getUsableVramGb(cpu16)).toBe(0);
  });

  it('03: Apple 16 GB runs 8B Q4 great and picks MLX/Q8/Q4 appropriately', () => {
    const res = evaluateModelPairing(model8b, mac16, DEFAULT_PAIRING_PREFS);
    expect(res.bestStatus).toBe('runs-great');
    expect(res.bestQuant.memory.totalNeededGb).toBeLessThanOrEqual(12);
  });

  it('04: Apple 16 GB rates 14B Q4 as tight-fit', () => {
    const res = evaluateModelPairing(model14b, mac16, DEFAULT_PAIRING_PREFS);
    expect(res.bestStatus).toBe('tight-fit');
  });

  it('05: Apple 16 GB rates 70B Q4 as wont-fit', () => {
    const res = evaluateModelPairing(model70b, mac16, DEFAULT_PAIRING_PREFS);
    expect(res.bestStatus).toBe('wont-fit');
  });

  it('06: Apple 8 GB runs 3B edge model great and rejects 32B', () => {
    expect(evaluateModelPairing(modelEdge3b, mac8).bestStatus).toBe('runs-great');
    expect(evaluateModelPairing(model32b, mac8).bestStatus).toBe('wont-fit');
  });

  it('07: Apple 64 GB runs 32B great (preferring Q8_0 over Q4_K_M since Q8 fits cleanly)', () => {
    const res = evaluateModelPairing(model32b, mac64, DEFAULT_PAIRING_PREFS);
    expect(res.bestStatus).toBe('runs-great');
    expect(res.bestQuant.format).toBe('Q8_0');
  });

  it('08: Apple 64 GB fits 70B Q4_K_M', () => {
    const res = evaluateModelPairing(model70b, mac64, DEFAULT_PAIRING_PREFS);
    expect(['runs-great', 'tight-fit']).toContain(res.bestStatus);
  });

  it('09: RTX 4090 24 GB runs 32B Q4_K_M at 8K context cleanly on GPU', () => {
    const res = evaluateModelPairing(model32b, rtx4090, DEFAULT_PAIRING_PREFS);
    expect(['runs-great', 'tight-fit']).toContain(res.bestStatus);
    expect(res.bestQuant.memory.gpuOffloadRatio).toBe(1);
  });

  it('10: RTX 4090 24 GB + 64 GB RAM rates 70B Q4_K_M as partial-offload', () => {
    const res = evaluateModelPairing(model70b, rtx4090, DEFAULT_PAIRING_PREFS);
    expect(res.bestStatus).toBe('partial-offload');
    expect(res.bestQuant.memory.gpuOffloadRatio).toBeGreaterThan(0.2);
    expect(res.bestQuant.memory.gpuOffloadRatio).toBeLessThan(0.95);
  });

  it('11: Dual RTX 3090 48 GB fits 70B Q4_K_M completely on GPU', () => {
    const res = evaluateModelPairing(model70b, dual3090, DEFAULT_PAIRING_PREFS);
    expect(['runs-great', 'tight-fit']).toContain(res.bestStatus);
    expect(res.bestQuant.memory.gpuOffloadRatio).toBe(1);
  });

  it('12: RTX 3060 12 GB runs 14B Q4 on GPU and partially offloads 32B Q4', () => {
    const res14 = evaluateModelPairing(model14b, rtx3060, DEFAULT_PAIRING_PREFS);
    expect(['runs-great', 'tight-fit']).toContain(res14.bestStatus);
    const res32 = evaluateModelPairing(model32b, rtx3060, DEFAULT_PAIRING_PREFS);
    expect(res32.bestStatus).toBe('partial-offload');
  });

  it('13: CPU-only 16 GB laptop runs 3B edge model great, 8B on CPU RAM, and rejects 70B', () => {
    expect(evaluateModelPairing(modelEdge3b, cpu16).bestStatus).toBe('runs-great');
    expect(['runs-great', 'tight-fit']).toContain(evaluateModelPairing(model8b, cpu16).bestStatus);
    expect(evaluateModelPairing(model70b, cpu16).bestStatus).toBe('wont-fit');
  });

  it('14: MoE active parameters drive much higher tok/s than equivalent total-param dense model', () => {
    const denseEval = evaluateQuantFit(model32b, model32b.quants[2], rtx4090, DEFAULT_PAIRING_PREFS);
    const moeEval = evaluateQuantFit(model30bMoe, model30bMoe.quants[0], rtx4090, DEFAULT_PAIRING_PREFS);
    expect(moeEval.estimatedTokPerSec).toBeGreaterThan(denseEval.estimatedTokPerSec * 3);
  });

  it('15: KV cache scales with context length and shrinks with Q8_0 / Q4_0 KV quantization', () => {
    const fp16_8k = calculateKvCacheGb(model32b, 8192, 'fp16');
    const fp16_32k = calculateKvCacheGb(model32b, 32768, 'fp16');
    const q4_32k = calculateKvCacheGb(model32b, 32768, 'q4_0');
    expect(fp16_32k).toBeCloseTo(fp16_8k * 4, 1);
    expect(q4_32k).toBeLessThan(fp16_32k * 0.35);
  });

  it('16: Diffusion image models report image speed tiers and zero KV cache', () => {
    const res = evaluateModelPairing(modelImage, rtx4090, DEFAULT_PAIRING_PREFS);
    expect(res.bestStatus).toBe('runs-great');
    expect(res.bestQuant.memory.kvCacheGb).toBe(0);
    expect(res.bestQuant.speedLabel).toContain('image');
  });

  it('17: Browser signal matcher accurately maps Apple, NVIDIA, AMD, and hidden/offline fallbacks', () => {
    const nvidia = matchDetectedSignals({
      gpuRenderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 Direct3D11)',
      webgpuAvailable: true,
      os: 'windows',
      hardwareConcurrency: 16,
    });
    expect(nvidia.profile.id).toBe('nvidia-rtx-4090-24gb');
    expect(nvidia.profile.os).toBe('windows');

    const apple = matchDetectedSignals({
      gpuRenderer: 'Apple M3 Max',
      webgpuAvailable: true,
      os: 'macos',
      hardwareConcurrency: 16,
    });
    expect(apple.profile.backend).toBe('metal');
    expect(apple.profile.unifiedMemory).toBe(true);

    const hidden = matchDetectedSignals({
      webgpuAvailable: false,
      os: 'linux',
      hardwareConcurrency: 8,
    });
    expect(hidden.confidence).toBe('low');
    expect(hidden.profile.backend).toBe('cpu');
  });

  it('18: Dynamic command generator adapts to Apple Metal (MLX), Dual-GPU vLLM TP, ROCm, and CPU offload', () => {
    const appleRecipes = generateRuntimeRecipes(model8b, model8b.quants[3], mac16, DEFAULT_PAIRING_PREFS);
    expect(appleRecipes[0].runtime).toBe('mlx');
    expect(appleRecipes[0].runCmd).toContain('mlx_lm.server');

    const dualRecipes = generateRuntimeRecipes(model70b, model70b.quants[1], dual3090, DEFAULT_PAIRING_PREFS);
    const vllm = dualRecipes.find((r) => r.runtime === 'vllm')!;
    expect(vllm.runCmd).toContain('--tensor-parallel-size 2');

    const rocmRecipes = generateRuntimeRecipes(model32b, model32b.quants[2], amd7900, DEFAULT_PAIRING_PREFS);
    const rocmOllama = rocmRecipes.find((r) => r.runtime === 'ollama')!;
    expect(rocmOllama.runCmd).toContain('HSA_OVERRIDE_GFX_VERSION');

    const cpuRecipes = generateRuntimeRecipes(model8b, model8b.quants[2], cpu16, DEFAULT_PAIRING_PREFS);
    const llama = cpuRecipes.find((r) => r.runtime === 'llamacpp')!;
    expect(llama.runCmd).toContain('-ngl 0');
  });

  it('19: Non-Apple hardware never picks Apple-only MLX quantization when GGUF/FP quants exist', () => {
    const cpuRes = evaluateModelPairing(model8b, cpu16, DEFAULT_PAIRING_PREFS);
    expect(cpuRes.bestQuant.format.startsWith('MLX')).toBe(false);

    const cudaRes = evaluateModelPairing(model8b, rtx4090, DEFAULT_PAIRING_PREFS);
    expect(cudaRes.bestQuant.format.startsWith('MLX')).toBe(false);

    const amdRes = evaluateModelPairing(model8b, amd7900, DEFAULT_PAIRING_PREFS);
    expect(amdRes.bestQuant.format.startsWith('MLX')).toBe(false);
  });

  it('20: CPU-only never produces partial-offload for any model (P1-5)', () => {
    for (const m of [modelEdge3b, model8b, model14b, model32b, model70b, model30bMoe, modelImage]) {
      for (const q of m.quants) {
        expect(evaluateQuantFit(m, q, cpu16, DEFAULT_PAIRING_PREFS).status).not.toBe('partial-offload');
      }
    }
    expect(evaluateModelPairing(model14b, cpu16).bestStatus).not.toBe('partial-offload');
  });

  it('21: bandwidth-bound CPU prefers Q4_K_M over BF16/Q8_0 (P1-6)', () => {
    const llama3b = makeLlm({
      slug: 'llama-3-2-3b',
      modality: 'edge',
      totalParamsB: 3.2,
      activeParamsB: 3.2,
      kvCacheGbPer8k: 0.7,
      quants: [
        { format: 'BF16', bitsPerWeight: 16, vramGb: 6.6, diskGb: 6.6, qualityNote: 'Reference' },
        { format: 'Q8_0', bitsPerWeight: 8.5, vramGb: 3.4, diskGb: 3.4, qualityNote: 'Near lossless' },
        { format: 'Q4_K_M', bitsPerWeight: 4.85, vramGb: 2.0, diskGb: 2.0, qualityNote: 'Sweet spot', recommended: true },
      ],
    });
    const res = evaluateModelPairing(llama3b, cpu16);
    expect(res.bestQuant.format).toBe('Q4_K_M');
    expect(res.bestQuant.diskGb).toBe(2.0);
    expect(res.bestQuant.status).toBe('runs-great');
  });

  it('22: tiny audio/embedding models keep their only (FP16) quant on CPU', () => {
    const kokoro = makeLlm({
      slug: 'kokoro-82m',
      modality: 'audio',
      contextLength: 0,
      kvCacheGbPer8k: 0,
      totalParamsB: 0.082,
      activeParamsB: 0.082,
      quants: [{ format: 'FP16', bitsPerWeight: 16, vramGb: 0.2, diskGb: 0.3, qualityNote: 'Only build' }],
    });
    const res = evaluateModelPairing(kokoro, cpu16);
    expect(res.bestQuant.format).toBe('FP16');
    expect(res.bestStatus).toBe('runs-great');
  });
});
