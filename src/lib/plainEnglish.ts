import type { LicenseCategory, Modality, ModelEntry, QuantTier } from '../types/model';
import type {
  HardwareProfile,
  ModelPairingResult,
  PairingPreferences,
  QuantFitEvaluation,
} from '../types/hardware';
import { evaluateModelPairing } from './pairing';

const TOKEN_MODALITIES = new Set<Modality>(['llm', 'coding', 'reasoning', 'vision', 'edge']);

function formatApproxGb(gb: number): string {
  if (gb < 10) return String(Number(gb.toFixed(1)));
  return String(Math.round(gb));
}

export function getFriendlySpeedText(
  evalResult: QuantFitEvaluation,
  modality: Modality
): string {
  if (evalResult.status === 'wont-fit') {
    return 'Too large for this device';
  }

  if (!TOKEN_MODALITIES.has(modality)) {
    if (modality === 'image') {
      if (evalResult.status === 'partial-offload') {
        return 'Slow — about a minute or two per image';
      }
      if (evalResult.speedLabel.toLowerCase().includes('fast')) {
        return 'Fast — a few seconds per image';
      }
      if (evalResult.speedLabel.toLowerCase().includes('good')) {
        return 'Moderate — around 10–20 seconds per image';
      }
      return 'Steady — about 20–45 seconds per image';
    }
    if (modality === 'video') {
      if (evalResult.status === 'partial-offload') {
        return 'Very slow — several minutes per short clip';
      }
      return 'Short clips render in a couple minutes';
    }
    if (modality === 'audio') {
      return 'Real-time speech';
    }
    if (modality === 'embedding') {
      return 'Instant document indexing';
    }
  }

  const tps = Math.round(evalResult.estimatedTokPerSec);
  if (tps >= 35) return `Instant — faster than reading (~${tps} tok/s)`;
  if (tps >= 15) return `Smooth reading speed (~${tps} tok/s)`;
  if (tps >= 7) return `Comfortable pace (~${tps} tok/s)`;
  if (tps >= 3) return `Slow but usable (~${tps} tok/s)`;
  return `Very slow (~${Math.max(1, tps)} tok/s)`;
}

export function getFriendlyDownloadSize(diskGb: number): string {
  if (diskGb <= 0) return 'Minimal download';
  if (diskGb < 1) {
    const mb = Math.max(1, Math.round(diskGb * 1000));
    return `~${mb} MB download`;
  }
  const formatted = formatApproxGb(diskGb);
  if (diskGb < 5) return `~${formatted} GB download (tiny)`;
  if (diskGb <= 20) return `~${formatted} GB download`;
  return `~${formatted} GB download (large)`;
}

export function getFriendlyLicense(
  category: LicenseCategory,
  license: string
): { label: string; detail: string } {
  switch (category) {
    case 'permissive':
      return {
        label: 'Free & Commercial OK',
        detail: `${license} — use freely for personal or business work.`,
      };
    case 'community':
      return {
        label: 'Free with Conditions',
        detail: `${license} — free for most uses; check user-cap or attribution rules before large commercial launches.`,
      };
    case 'non-commercial':
      return {
        label: 'Personal / Non-Commercial Only',
        detail: `${license} — great for learning and personal projects; requires a separate license for business use.`,
      };
    case 'research':
      return {
        label: 'Research & Evaluation Only',
        detail: `${license} — intended for academic or evaluation use rather than commercial products.`,
      };
  }
}

export function getFriendlyFitSummary(
  model: ModelEntry,
  evalResult: QuantFitEvaluation,
  hw: HardwareProfile
): { headline: string; subtext: string } {
  const needed = formatApproxGb(evalResult.memory.totalNeededGb);
  const usable = formatApproxGb(evalResult.memory.usableVramGb);
  const addressable = formatApproxGb(evalResult.memory.totalAddressableGb);
  const isCpu = hw.backend === 'cpu';

  const poolDesc = isCpu
    ? `~${addressable} GB of usable system RAM`
    : hw.unifiedMemory
    ? `~${usable} GB shared memory pool`
    : `~${usable} GB of usable GPU memory`;

  switch (evalResult.status) {
    case 'runs-great':
      return {
        headline: `Runs smoothly on your ${hw.shortName}`,
        subtext: `${model.name} (${evalResult.format}) needs ~${needed} GB, leaving comfortable headroom inside your ${poolDesc}.`,
      };
    case 'tight-fit':
      return {
        headline: `Fits tightly on your ${hw.shortName}`,
        subtext: `${model.name} (${evalResult.format}) needs ~${needed} GB out of your ${poolDesc}. Close heavy apps or shorten context for breathing room.`,
      };
    case 'partial-offload':
      return {
        headline: `Larger than GPU memory — spills into RAM`,
        subtext: `${model.name} (${evalResult.format}) needs ~${needed} GB, past your ${poolDesc} (up to ~${addressable} GB combined with system RAM). It can run, just noticeably slower.`,
      };
    case 'wont-fit':
      return {
        headline: `Too large for your ${hw.shortName}`,
        subtext: `${model.name} (${evalResult.format}) needs ~${needed} GB, while your device offers ~${isCpu || !hw.unifiedMemory ? addressable : usable} GB available. Try a smaller version or an alternative below.`,
      };
  }
}

export function findFittingAlternatives(
  model: ModelEntry,
  allModels: ModelEntry[],
  hw: HardwareProfile,
  prefs: PairingPreferences,
  limit = 3
): Array<{ model: ModelEntry; pairing: ModelPairingResult }> {
  const matches: Array<{ model: ModelEntry; pairing: ModelPairingResult }> = [];

  for (const candidate of allModels) {
    if (candidate.slug === model.slug) continue;
    if (candidate.modality !== model.modality) continue;
    const pairing = evaluateModelPairing(candidate, hw, prefs);
    if (pairing.bestStatus === 'runs-great' || pairing.bestStatus === 'tight-fit') {
      matches.push({ model: candidate, pairing });
    }
  }

  matches.sort((a, b) => {
    const aSameFamily = a.model.family === model.family ? 1 : 0;
    const bSameFamily = b.model.family === model.family ? 1 : 0;
    if (aSameFamily !== bSameFamily) return bSameFamily - aSameFamily;
    if (b.pairing.fitScore !== a.pairing.fitScore) {
      return b.pairing.fitScore - a.pairing.fitScore;
    }
    const popA = a.model.popularity ?? Number.POSITIVE_INFINITY;
    const popB = b.model.popularity ?? Number.POSITIVE_INFINITY;
    if (popA !== popB) return popA - popB;
    return a.model.totalParamsB - b.model.totalParamsB;
  });

  return matches.slice(0, Math.max(0, limit));
}

export function getOneLineRunCommand(
  model: ModelEntry,
  quant: QuantTier,
  hw: HardwareProfile
): { runtimeLabel: string; command: string } {
  const ollamaTag = quant.ollamaTag || model.runtimeSpec.ollamaTag;
  const mlxRepo = quant.mlxRepo || model.runtimeSpec.mlxRepo;

  if (
    (model.modality === 'image' || model.modality === 'video') &&
    model.runtimes.includes('comfyui')
  ) {
    const flag = hw.backend === 'cpu' ? ' --cpu' : '';
    return {
      runtimeLabel: 'ComfyUI',
      command: `python main.py --listen 0.0.0.0 --port 8188${flag}`,
    };
  }

  if (
    hw.backend === 'metal' &&
    !ollamaTag &&
    (model.runtimes.includes('mlx') || Boolean(mlxRepo))
  ) {
    return {
      runtimeLabel: 'MLX',
      command: `mlx_lm.server --model ${mlxRepo || `mlx-community/${model.slug}-4bit`} --port 8080`,
    };
  }

  if (ollamaTag) {
    return {
      runtimeLabel: 'Ollama',
      command: `ollama run ${ollamaTag}`,
    };
  }

  if (model.runtimes.includes('ollama')) {
    return {
      runtimeLabel: 'Ollama',
      command: `ollama run ${model.slug}`,
    };
  }

  if (model.runtimes.includes('llamacpp')) {
    const repo = quant.hfGgufRepo || model.runtimeSpec.hfGgufRepo || model.runtimeSpec.hfRepo;
    const quantTag = quant.format.startsWith('MLX') || quant.format === 'AWQ-4bit'
      ? 'Q4_K_M'
      : quant.format === 'GGUF-Q4'
      ? 'Q4_K_M'
      : quant.format === 'GGUF-Q8'
      ? 'Q8_0'
      : quant.format;
    const ngl = hw.backend === 'cpu' ? 0 : 99;
    return {
      runtimeLabel: 'llama.cpp',
      command: `llama-server -hf ${repo}:${quantTag} -ngl ${ngl} --port 8080`,
    };
  }

  if (model.runtimeSpec.customCli) {
    const firstLine = model.runtimeSpec.customCli
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length > 0 && !l.startsWith('#'));
    if (firstLine) {
      return { runtimeLabel: 'CLI', command: firstLine };
    }
  }

  return {
    runtimeLabel: 'Hugging Face',
    command: `huggingface-cli download ${model.runtimeSpec.hfRepo}`,
  };
}
