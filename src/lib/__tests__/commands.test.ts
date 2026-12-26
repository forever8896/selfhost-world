import { describe, expect, it } from 'vitest';
import type { ModelEntry, QuantTier, RuntimeId } from '../../types/model';
import type { HardwareProfile } from '../../types/hardware';
import { getPresetById, DEFAULT_PAIRING_PREFS } from '../hardwarePresets';
import { generateRuntimeRecipes } from '../commands';

const ALL_RUNTIMES: RuntimeId[] = [
  'ollama',
  'llamacpp',
  'vllm',
  'lmstudio',
  'mlx',
  'sglang',
  'comfyui',
  'openwebui',
];

function makeModel(overrides: Partial<ModelEntry> = {}): ModelEntry {
  return {
    slug: 'test-llm-8b',
    name: 'Test LLM 8B',
    subtitle: 'Fixture',
    publisher: 'TestOrg',
    family: 'Test',
    releaseDate: '2025-02',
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
    runtimes: [...ALL_RUNTIMES],
    runtimeSpec: {
      ollamaTag: 'test-llm:8b',
      hfRepo: 'TestOrg/Test-LLM-8B',
      hfGgufRepo: 'TestOrg/Test-LLM-8B-GGUF',
      mlxRepo: 'mlx-community/Test-LLM-8B-4bit',
      vllmExtraFlags: '--enable-auto-tool-choice --tool-call-parser hermes',
      llamaCppExtraFlags: '--jinja',
    },
    quants: [
      { format: 'BF16', bitsPerWeight: 16, vramGb: 16, diskGb: 16, qualityNote: 'Full' },
      { format: 'FP8', bitsPerWeight: 8, vramGb: 8.5, diskGb: 8.5, qualityNote: 'FP8' },
      { format: 'AWQ-4bit', bitsPerWeight: 4.2, vramGb: 5.0, diskGb: 5.0, qualityNote: 'AWQ' },
      { format: 'MLX-4bit', bitsPerWeight: 4.5, vramGb: 4.8, diskGb: 4.8, qualityNote: 'MLX' },
      {
        format: 'Q4_K_M',
        bitsPerWeight: 4.85,
        vramGb: 5.0,
        diskGb: 5.0,
        qualityNote: 'Sweet spot',
        recommended: true,
      },
    ],
    summary: 'Fixture model for runtime command tests.',
    goodFor: ['Testing'],
    tradeOffs: ['None'],
    article: { overview: ['a'], benchmarksAndPositioning: ['b'], deploymentNotes: ['c'] },
    tags: ['test'],
    relatedSlugs: [],
    ...overrides,
  };
}

const mac16 = getPresetById('apple-m2-16gb')!;
const rtx3060 = getPresetById('nvidia-rtx-3060-12gb')!;
const rtx4090 = getPresetById('nvidia-rtx-4090-24gb')!;
const dual3090 = getPresetById('nvidia-2x-3090-48gb')!;
const amd7900 = getPresetById('amd-rx-7900-xtx-24gb')!;
const cpu16 = getPresetById('cpu-laptop-16gb')!;
const windowsCuda: HardwareProfile = {
  id: 'win-rtx-4080',
  name: 'Windows RTX 4080 · 16 GB',
  shortName: 'Win 4080 · 16 GB',
  category: 'nvidia-consumer',
  os: 'windows',
  backend: 'cuda',
  unifiedMemory: false,
  gpuCount: 1,
  vramPerGpuGb: 16,
  systemRamGb: 32,
  memoryBandwidthGBs: 716,
  cpuRamBandwidthGBs: 55,
};

function findRecipe(recipes: ReturnType<typeof generateRuntimeRecipes>, runtime: RuntimeId) {
  const found = recipes.find((r) => r.runtime === runtime);
  expect(found, `Expected recipe for ${runtime}`).toBeDefined();
  return found!;
}

describe('generateRuntimeRecipes — coverage across every runtime & OS', () => {
  const model = makeModel();
  const q4 = model.quants.find((q) => q.format === 'Q4_K_M')!;

  it('produces valid non-empty recipes for all 8 RuntimeIds', () => {
    const recipes = generateRuntimeRecipes(model, q4, rtx4090);
    expect(recipes).toHaveLength(ALL_RUNTIMES.length);

    for (const rt of ALL_RUNTIMES) {
      const recipe = findRecipe(recipes, rt);
      expect(recipe.label.trim().length).toBeGreaterThan(0);
      expect(recipe.installCmd.trim().length).toBeGreaterThan(0);
      expect(recipe.runCmd.trim().length).toBeGreaterThan(0);
      expect(recipe.notes.trim().length).toBeGreaterThan(0);
    }
  });

  it('adapts install commands across macOS, Linux CUDA, Linux ROCm, Windows, and CPU-only', () => {
    const macRecipes = generateRuntimeRecipes(model, q4, mac16);
    expect(findRecipe(macRecipes, 'ollama').installCmd).toContain('brew install ollama');
    expect(findRecipe(macRecipes, 'llamacpp').installCmd).toContain('brew install llama.cpp');
    expect(findRecipe(macRecipes, 'mlx').badge).toBe('Native Metal');

    const cudaRecipes = generateRuntimeRecipes(model, q4, rtx4090);
    expect(findRecipe(cudaRecipes, 'ollama').installCmd).toContain('curl -fsSL https://ollama.com/install.sh');
    expect(findRecipe(cudaRecipes, 'llamacpp').installCmd).toContain('-DGGML_CUDA=ON');
    expect(findRecipe(cudaRecipes, 'mlx').badge).toBe('macOS Only');

    const rocmRecipes = generateRuntimeRecipes(model, q4, amd7900);
    // HSA_OVERRIDE_GFX_VERSION is only offered as a commented, card-specific hint, never forced
    const rocmRun = findRecipe(rocmRecipes, 'ollama').runCmd;
    expect(rocmRun.split('\n')[0]).toBe('ollama run test-llm:8b');
    for (const line of rocmRun.split('\n').filter((l) => l.includes('HSA_OVERRIDE_GFX_VERSION'))) {
      expect(line.startsWith('#')).toBe(true);
    }
    expect(findRecipe(rocmRecipes, 'llamacpp').installCmd).toContain('-DGGML_HIP=ON');
    expect(findRecipe(rocmRecipes, 'vllm').installCmd).toContain('wheels.vllm.ai/rocm');

    const winRecipes = generateRuntimeRecipes(model, q4, windowsCuda);
    expect(findRecipe(winRecipes, 'ollama').installCmd).toContain('winget install Ollama.Ollama');
    // Note: cuda backend checks run before windows check for llama.cpp
    expect(findRecipe(winRecipes, 'llamacpp').installCmd).toContain('-DGGML_CUDA=ON');

    const winCpu: HardwareProfile = {
      ...cpu16,
      id: 'win-cpu',
      os: 'windows',
    };
    const winCpuRecipes = generateRuntimeRecipes(model, q4, winCpu);
    expect(findRecipe(winCpuRecipes, 'llamacpp').installCmd).toContain('winget install ggml.llamacpp');
    expect(findRecipe(winCpuRecipes, 'ollama').badge).toBe('Easiest');
    expect(findRecipe(winCpuRecipes, 'llamacpp').runCmd).toContain('-ngl 0');
    expect(findRecipe(winCpuRecipes, 'llamacpp').runCmd).not.toContain(' -fa');
  });

  it('orders runtimes according to hardware strengths', () => {
    const macOrder = generateRuntimeRecipes(model, q4, mac16);
    expect(macOrder[0].runtime).toBe('mlx');

    const multiGpuOrder = generateRuntimeRecipes(model, q4, dual3090);
    expect(['vllm', 'sglang']).toContain(multiGpuOrder[0].runtime);

    const imgModel = makeModel({
      slug: 'test-img',
      modality: 'image',
      architecture: 'dit',
      contextLength: 0,
      defaultContextLength: 0,
      kvCacheGbPer8k: 0,
      runtimes: ['ollama', 'comfyui'],
    });
    const imgOrder = generateRuntimeRecipes(imgModel, q4, rtx4090);
    expect(imgOrder[0].runtime).toBe('comfyui');
  });

  it('applies KV cache quantization flags and extra model flags correctly', () => {
    const recipes = generateRuntimeRecipes(model, q4, rtx4090, {
      ...DEFAULT_PAIRING_PREFS,
      contextLength: 16384,
      kvCacheQuant: 'q8_0',
    });

    const ollama = findRecipe(recipes, 'ollama');
    expect(ollama.runCmd).toContain('OLLAMA_FLASH_ATTENTION=1');
    expect(ollama.runCmd).toContain('OLLAMA_KV_CACHE_TYPE=q8_0');
    expect(ollama.notes).toContain('16384');

    const llamacpp = findRecipe(recipes, 'llamacpp');
    expect(llamacpp.runCmd).toContain('-ctk q8_0 -ctv q8_0');
    expect(llamacpp.runCmd).toContain('-c 16384');
    expect(llamacpp.runCmd).toContain('-fa');
    expect(llamacpp.runCmd).toContain('--jinja');
    expect(llamacpp.runCmd).toContain('-ngl 99');

    const vllm = findRecipe(recipes, 'vllm');
    expect(vllm.runCmd).toContain('--kv-cache-dtype fp8');
    expect(vllm.runCmd).toContain('--max-model-len 16384');
    expect(vllm.runCmd).toContain('--enable-auto-tool-choice --tool-call-parser hermes');
  });

  it('adds tensor-parallel flags on multi-GPU rigs and handles vLLM quant flags', () => {
    const fp8 = model.quants.find((q) => q.format === 'FP8')!;
    const awq = model.quants.find((q) => q.format === 'AWQ-4bit')!;

    const fp8Recipes = generateRuntimeRecipes(model, fp8, dual3090);
    const vllmFp8 = findRecipe(fp8Recipes, 'vllm');
    expect(vllmFp8.badge).toBe('TP=2');
    expect(vllmFp8.runCmd).toContain('--tensor-parallel-size 2');
    expect(vllmFp8.runCmd).toContain('--quantization fp8');
    expect(findRecipe(fp8Recipes, 'sglang').runCmd).toContain('--tp 2');

    const awqRecipes = generateRuntimeRecipes(model, awq, rtx4090);
    expect(findRecipe(awqRecipes, 'vllm').runCmd).toContain('--quantization awq');
    // Non-GGUF formats fall back cleanly to Q4_K_M for llama.cpp / lmstudio
    expect(findRecipe(awqRecipes, 'llamacpp').runCmd).toContain(':Q4_K_M');
    expect(findRecipe(awqRecipes, 'lmstudio').runCmd).toContain('@q4_k_m');
  });

  it('maps GGUF-Q4/GGUF-Q8 aliases and respects per-quant tag/repo overrides', () => {
    const customQuant: QuantTier = {
      format: 'GGUF-Q8',
      bitsPerWeight: 8.5,
      vramGb: 8.5,
      diskGb: 8.5,
      qualityNote: 'Custom',
      ollamaTag: 'custom/model:q8',
      hfGgufRepo: 'CustomOrg/Model-GGUF',
      mlxRepo: 'mlx-community/Custom-8bit',
    };
    const recipes = generateRuntimeRecipes(model, customQuant, mac16);
    expect(findRecipe(recipes, 'ollama').runCmd).toContain('ollama run custom/model:q8');
    expect(findRecipe(recipes, 'llamacpp').runCmd).toContain('CustomOrg/Model-GGUF:Q8_0');
    expect(findRecipe(recipes, 'mlx').runCmd).toContain('mlx-community/Custom-8bit');

    const fileOverride: QuantTier = {
      format: 'GGUF-Q4',
      bitsPerWeight: 4.5,
      vramGb: 5.0,
      diskGb: 5.0,
      qualityNote: 'Exact file',
      hfGgufFile: 'model-Q4_K_S.gguf',
    };
    const fileRecipes = generateRuntimeRecipes(model, fileOverride, rtx4090);
    expect(findRecipe(fileRecipes, 'llamacpp').runCmd).toContain(':model-Q4_K_S.gguf');
  });

  it('emits partial-offload guidance for llama.cpp and --lowvram / --cpu for ComfyUI', () => {
    const bigModel = makeModel({
      slug: 'big-32b',
      totalParamsB: 32,
      activeParamsB: 32,
      runtimes: ['llamacpp', 'comfyui'],
      quants: [
        { format: 'Q4_K_M', bitsPerWeight: 4.85, vramGb: 20, diskGb: 20, qualityNote: 'Heavy', recommended: true },
      ],
    });
    const bigQ4 = bigModel.quants[0];
    const partialRecipes = generateRuntimeRecipes(bigModel, bigQ4, rtx3060);
    const llamacpp = findRecipe(partialRecipes, 'llamacpp');
    expect(llamacpp.badge).toBe('Best for Offload');
    expect(llamacpp.notes).toContain('Partial offload tuned to -ngl');
    expect(llamacpp.runCmd).not.toContain('-ngl 99');
    expect(llamacpp.runCmd).not.toContain('-ngl 0 ');

    expect(findRecipe(partialRecipes, 'comfyui').runCmd).toContain('--lowvram');

    const cpuRecipes = generateRuntimeRecipes(bigModel, bigQ4, cpu16);
    expect(findRecipe(cpuRecipes, 'comfyui').runCmd).toContain('--cpu');
  });

  it('generates embed curl snippet for embedding models and Open WebUI docker snippet', () => {
    const embedModel = makeModel({
      slug: 'bge-m3',
      modality: 'embedding',
      contextLength: 8192,
      defaultContextLength: 8192,
      kvCacheGbPer8k: 0,
      runtimes: ['ollama', 'openwebui'],
      runtimeSpec: {
        ollamaTag: 'bge-m3:latest',
        hfRepo: 'BAAI/bge-m3',
      },
    });
    const recipes = generateRuntimeRecipes(embedModel, embedModel.quants[0], rtx4090);
    expect(findRecipe(recipes, 'ollama').runCmd).toContain('/api/embed');
    expect(findRecipe(recipes, 'ollama').runCmd).toContain('bge-m3:latest');
    expect(findRecipe(recipes, 'openwebui').runCmd).not.toContain('docker run');
    expect(findRecipe(recipes, 'openwebui').runCmd).toContain(
      'uvx --python 3.11 open-webui serve --host 127.0.0.1 --port 8080'
    );
    expect(findRecipe(recipes, 'openwebui').installCmd).not.toContain('3000');
  });

  it('falls back to customCli when runtimes array is empty', () => {
    const audioModel = makeModel({
      slug: 'kokoro-82m',
      modality: 'audio',
      runtimes: [],
      runtimeSpec: {
        hfRepo: 'hexgrad/Kokoro-82M',
        customCli: 'python3 -c "from kokoro import KPipeline; print(\'ok\')"',
      },
    });
    const recipes = generateRuntimeRecipes(audioModel, audioModel.quants[0], cpu16);
    expect(recipes).toHaveLength(1);
    expect(recipes[0].label).toBe('Python / CLI');
    expect(recipes[0].runCmd).toContain('KPipeline');
  });

  it('never fabricates :latest Ollama tags or unverified mlx-community repos', () => {
    const noTags = makeModel({
      slug: 'no-tags-7b',
      runtimeSpec: { hfRepo: 'Org/No-Tags-7B' },
      quants: [{ format: 'Q4_K_M', bitsPerWeight: 4.85, vramGb: 5, diskGb: 5, qualityNote: 'x', recommended: true }],
    });
    const recipes = generateRuntimeRecipes(noTags, noTags.quants[0], mac16);
    const all = recipes.map((r) => `${r.installCmd}\n${r.runCmd}`).join('\n');
    expect(recipes.find((r) => r.runtime === 'ollama')).toBeUndefined();
    expect(recipes.find((r) => r.runtime === 'mlx')).toBeUndefined();
    expect(recipes.find((r) => r.runtime === 'llamacpp')).toBeUndefined();
    expect(all).not.toContain(':latest');
    expect(all).not.toContain('mlx-community/no-tags-7b');
    expect(all).not.toContain('ollama pull no-tags-7b');
  });

  it('emits working llama.cpp, vLLM, SGLang, ComfyUI and LM Studio commands bound to loopback', () => {
    const cuda = generateRuntimeRecipes(model, q4, rtx4090);
    const llama = findRecipe(cuda, 'llamacpp');
    expect(llama.installCmd).toContain('git clone https://github.com/ggml-org/llama.cpp && cd llama.cpp && cmake -B build');
    expect(llama.runCmd.startsWith('./build/bin/llama-server')).toBe(true);
    expect(llama.runCmd).toContain('-fa on');
    expect(llama.runCmd).not.toMatch(/-fa(?! on)/);
    expect(findRecipe(generateRuntimeRecipes(model, q4, mac16), 'llamacpp').runCmd.startsWith('llama-server')).toBe(true);

    const vllm = findRecipe(cuda, 'vllm');
    expect(vllm.runCmd.startsWith('.venv/bin/vllm serve')).toBe(true);
    expect(vllm.runCmd).toContain('--host 127.0.0.1');
    const sglang = findRecipe(cuda, 'sglang');
    expect(sglang.runCmd.startsWith('.venv/bin/python3 -m sglang.launch_server')).toBe(true);
    expect(sglang.runCmd).toContain('--host 127.0.0.1');
    const comfy = findRecipe(cuda, 'comfyui');
    expect(comfy.runCmd).toContain('.venv/bin/python main.py --listen 127.0.0.1');
    expect(comfy.installCmd).toContain('uv pip install --python .venv torch');
    const lms = findRecipe(cuda, 'lmstudio');
    expect(lms.runCmd).toContain('lms get https://huggingface.co/TestOrg/Test-LLM-8B-GGUF@q4_k_m -y');
    expect(lms.runCmd).not.toContain('lms load');
    expect(lms.installCmd).not.toContain('# Download from');

    for (const hw of [mac16, rtx4090, amd7900, cpu16, windowsCuda]) {
      for (const r of generateRuntimeRecipes(model, q4, hw)) {
        expect(`${r.installCmd}\n${r.runCmd}`, `${hw.id}/${r.runtime}`).not.toContain('0.0.0.0');
      }
    }
  });

  it('uses the qwen3 reasoning parser and drops the removed --enable-reasoning flag for Qwen3 on vLLM', () => {
    const qwen3 = makeModel({
      slug: 'qwen3-8b',
      family: 'Qwen3',
      runtimeSpec: {
        ollamaTag: 'qwen3:8b',
        hfRepo: 'Qwen/Qwen3-8B',
        vllmExtraFlags: '--enable-reasoning --reasoning-parser deepseek_r1',
      },
    });
    const vllm = findRecipe(generateRuntimeRecipes(qwen3, qwen3.quants[4], rtx4090), 'vllm');
    expect(vllm.runCmd).toContain('--reasoning-parser qwen3');
    expect(vllm.runCmd).not.toContain('deepseek_r1');
    expect(vllm.runCmd).not.toContain('--enable-reasoning');
  });

  it('serves embedding models with --task embed (vLLM) and --embedding (llama-server), skipping non-GGUF llama.cpp', () => {
    const embedGguf = makeModel({
      slug: 'nomic-embed',
      modality: 'embedding',
      runtimes: ['llamacpp', 'vllm'],
      runtimeSpec: { hfRepo: 'nomic-ai/nomic-embed-text-v1.5', hfGgufRepo: 'nomic-ai/nomic-embed-text-v1.5-GGUF' },
    });
    const recipes = generateRuntimeRecipes(embedGguf, embedGguf.quants[4], rtx4090, {
      ...DEFAULT_PAIRING_PREFS,
      kvCacheQuant: 'q8_0',
    });
    expect(findRecipe(recipes, 'llamacpp').runCmd).toContain('--embedding');
    expect(findRecipe(recipes, 'llamacpp').runCmd).not.toContain('-ctk');
    expect(findRecipe(recipes, 'vllm').runCmd).toContain('--task embed');
    expect(findRecipe(recipes, 'vllm').runCmd).not.toContain('--kv-cache-dtype');

    const bgeM3 = makeModel({
      slug: 'bge-m3',
      modality: 'embedding',
      runtimes: ['llamacpp', 'vllm'],
      runtimeSpec: { hfRepo: 'BAAI/bge-m3' },
    });
    const bgeRecipes = generateRuntimeRecipes(bgeM3, bgeM3.quants[0], rtx4090);
    expect(bgeRecipes.find((r) => r.runtime === 'llamacpp')).toBeUndefined();
    expect(findRecipe(bgeRecipes, 'vllm').runCmd).toContain('--task embed');
  });
});
