import type { ModelEntry, QuantTier } from '../types/model';
import type {
  FitStatus,
  HardwareProfile,
  KvCacheQuant,
  MemoryBreakdown,
  ModelPairingResult,
  PairingPreferences,
  QuantFitEvaluation,
} from '../types/hardware';
import { DEFAULT_PAIRING_PREFS } from './hardwarePresets';

const KV_QUANT_MULTIPLIER: Record<KvCacheQuant, number> = {
  fp16: 1.0,
  q8_0: 0.52,
  q4_0: 0.28,
};

const NON_TOKEN_MODALITIES = new Set(['image', 'video', 'audio', 'embedding']);

/**
 * Returns the usable GPU/VRAM memory pool in GB for a hardware profile.
 * - Discrete GPU(s): gpuCount * vramPerGpuGb * 0.96 (reserving ~4% for display/driver buffers)
 * - Unified memory (Apple Silicon / Strix Halo): 75% of total RAM by default (85% with highUnifiedLimit)
 * - CPU-only: 0 GB VRAM (models run in system RAM)
 */
export function getUsableVramGb(
  hw: HardwareProfile,
  prefs: PairingPreferences = DEFAULT_PAIRING_PREFS
): number {
  if (hw.unifiedMemory) {
    const ratio = prefs.highUnifiedLimit ? 0.85 : 0.75;
    return round1(hw.systemRamGb * ratio);
  }
  if (hw.backend === 'cpu' || hw.gpuCount <= 0 || hw.vramPerGpuGb <= 0) {
    return 0;
  }
  const rawTotal = hw.gpuCount * hw.vramPerGpuGb;
  // Reserve a small display/driver slice (at least 0.3 GB, ~3% of total)
  const reserve = Math.min(1.5, Math.max(0.3, rawTotal * 0.03));
  return round1(Math.max(0, rawTotal - reserve));
}

/**
 * Returns usable system RAM available for CPU inference or partial GPU+CPU offloading.
 */
export function getUsableSystemRamGb(hw: HardwareProfile): number {
  if (hw.unifiedMemory) {
    return 0; // Unified memory already accounts for the shared RAM pool
  }
  // Reserve OS memory: at least 3 GB or 20% of RAM, capped at 12 GB
  const osReserve = Math.min(12, Math.max(3, hw.systemRamGb * 0.2));
  return round1(Math.max(0, hw.systemRamGb - osReserve));
}

export function calculateKvCacheGb(
  model: ModelEntry,
  effectiveContext: number,
  kvCacheQuant: KvCacheQuant
): number {
  if (model.kvCacheGbPer8k <= 0 || effectiveContext <= 0) {
    return 0;
  }
  const scale = effectiveContext / 8192;
  const quantMult = KV_QUANT_MULTIPLIER[kvCacheQuant] ?? 1.0;
  return round2(model.kvCacheGbPer8k * scale * quantMult);
}

function estimateOverheadGb(model: ModelEntry, weightsGb: number): number {
  if (model.modality === 'image' || model.modality === 'video') {
    // VAE + text encoders + latent activation workspace
    return round2(Math.min(4.5, Math.max(1.2, weightsGb * 0.14)));
  }
  if (model.modality === 'embedding' || model.modality === 'audio') {
    return round2(Math.min(1.2, Math.max(0.25, weightsGb * 0.12)));
  }
  // Autoregressive LLM/VLM CUDA/Metal compute buffer + activation scratchpad
  const visionBonus = model.modality === 'vision' ? 0.5 : 0;
  return round2(Math.min(3.5, Math.max(0.4, 0.35 + weightsGb * 0.035 + visionBonus)));
}

function formatSpeedEstimate(
  model: ModelEntry,
  quant: QuantTier,
  hw: HardwareProfile,
  memory: MemoryBreakdown,
  status: FitStatus
): { label: string; tokPerSec: number } {
  if (status === 'wont-fit') {
    return { label: 'Insufficient memory', tokPerSec: 0 };
  }

  if (model.modality === 'image') {
    if (status === 'partial-offload' || hw.backend === 'cpu') {
      return { label: 'Slow (CPU offload · 45–180s / img)', tokPerSec: 0 };
    }
    if (hw.memoryBandwidthGBs >= 900) return { label: 'Fast (~2–8s / image)', tokPerSec: 0 };
    if (hw.memoryBandwidthGBs >= 350) return { label: 'Good (~8–20s / image)', tokPerSec: 0 };
    return { label: 'Moderate (~20–45s / image)', tokPerSec: 0 };
  }

  if (model.modality === 'video') {
    if (status === 'partial-offload' || hw.backend === 'cpu') {
      return { label: 'Very slow (offload · several min / clip)', tokPerSec: 0 };
    }
    if (hw.memoryBandwidthGBs >= 900) return { label: 'Moderate (~30–90s / 5s clip)', tokPerSec: 0 };
    return { label: 'Slow (~2–5 min / 5s clip)', tokPerSec: 0 };
  }

  if (model.modality === 'audio') {
    if (hw.backend === 'cpu') return { label: 'Near real-time on CPU', tokPerSec: 0 };
    return { label: 'Real-time (>5× RTF)', tokPerSec: 0 };
  }

  if (model.modality === 'embedding') {
    if (hw.backend === 'cpu') return { label: 'Fast (~200–800 docs/min on CPU)', tokPerSec: 0 };
    return { label: 'Instant (>2,000 docs/min)', tokPerSec: 0 };
  }

  // Autoregressive token generation (memory-bandwidth bound)
  // For MoE models, bandwidth read per token scales with activeParamsB / totalParamsB
  const activeRatio =
    model.totalParamsB > 0
      ? Math.min(1, Math.max(0.05, model.activeParamsB / model.totalParamsB))
      : 1;
  const activeWeightGb = Math.max(0.25, quant.vramGb * activeRatio);
  const kvReadGb = memory.kvCacheGb * 0.12;
  const bytesReadPerTokenGb = activeWeightGb + kvReadGb;

  const cpuBw = hw.cpuRamBandwidthGBs ?? (hw.backend === 'cpu' ? hw.memoryBandwidthGBs : 50);

  let effectiveBw: number;
  if (hw.backend === 'cpu') {
    // CPU decode efficiency ~42% of peak DDR bandwidth
    effectiveBw = cpuBw * 0.42;
  } else if (memory.gpuOffloadRatio >= 0.99) {
    // Full GPU/Unified decode efficiency ~65% of peak bandwidth (slight multi-GPU TP sync overhead)
    const efficiency = hw.gpuCount > 1 ? 0.56 : 0.66;
    effectiveBw = hw.memoryBandwidthGBs * efficiency;
  } else {
    // Hybrid GPU + CPU layer offload: harmonic blend weighted by GPU vs CPU fraction
    const gpuFrac = Math.max(0.05, memory.gpuOffloadRatio);
    const cpuFrac = 1 - gpuFrac;
    const gpuTime = gpuFrac / (hw.memoryBandwidthGBs * 0.62);
    const cpuTime = cpuFrac / (cpuBw * 0.38);
    effectiveBw = 1 / (gpuTime + cpuTime);
  }

  const rawTokPerSec = effectiveBw / bytesReadPerTokenGb;
  const clamped = Math.max(0.8, Math.min(260, rawTokPerSec));
  const low = Math.max(0.5, Math.round(clamped * 0.82));
  const high = Math.max(low + 1, Math.round(clamped * 1.15));

  if (clamped < 3) {
    return { label: `~${clamped.toFixed(1)} tok/s (slow)`, tokPerSec: round1(clamped) };
  }
  return { label: `~${low}–${high} tok/s`, tokPerSec: round1(clamped) };
}

export function evaluateQuantFit(
  model: ModelEntry,
  quant: QuantTier,
  hw: HardwareProfile,
  prefs: PairingPreferences = DEFAULT_PAIRING_PREFS
): QuantFitEvaluation {
  const usableVramGb = getUsableVramGb(hw, prefs);
  const usableSysRamGb = getUsableSystemRamGb(hw);
  const totalAddressableGb = round1(usableVramGb + usableSysRamGb);

  const isNonToken = NON_TOKEN_MODALITIES.has(model.modality) || model.contextLength <= 0;
  const effectiveContext = isNonToken
    ? 0
    : Math.min(
        model.contextLength,
        Math.max(2048, prefs.contextLength || model.defaultContextLength || 8192)
      );

  const weightsGb = quant.vramGb;
  const kvCacheGb = calculateKvCacheGb(model, effectiveContext, prefs.kvCacheQuant);
  const overheadGb = estimateOverheadGb(model, weightsGb);
  const totalNeededGb = round2(weightsGb + kvCacheGb + overheadGb);

  let status: FitStatus;
  let gpuOffloadRatio = 0;
  let reason = '';

  if (hw.backend === 'cpu') {
    // CPU-only system: there is no GPU to offload from, so a model either runs entirely in
    // usable system RAM ('runs-great' / 'tight-fit') or does not fit. Never 'partial-offload'.
    gpuOffloadRatio = 0;
    const isHeavyDiffusion = model.modality === 'image' || model.modality === 'video';
    const cpuBw = hw.cpuRamBandwidthGBs ?? hw.memoryBandwidthGBs;
    const activeRatioCpu =
      model.totalParamsB > 0
        ? Math.min(1, Math.max(0.05, model.activeParamsB / model.totalParamsB))
        : 1;
    const cpuTokPerSec = (cpuBw * 0.42) / Math.max(0.25, weightsGb * activeRatioCpu);
    const comfortable =
      totalNeededGb <= totalAddressableGb * 0.6 &&
      (isNonToken ? !isHeavyDiffusion : cpuTokPerSec >= 6 || model.activeParamsB <= 4);
    if (totalNeededGb > totalAddressableGb || (isHeavyDiffusion && totalNeededGb > totalAddressableGb * 0.72)) {
      status = 'wont-fit';
      reason = isHeavyDiffusion
        ? `Requires ${totalNeededGb} GB with no GPU; impractical on CPU-only with ${hw.systemRamGb} GB RAM.`
        : `Needs ${totalNeededGb} GB, exceeding usable system RAM (${totalAddressableGb} GB).`;
    } else if (comfortable) {
      status = 'runs-great';
      reason = `Compact enough (${totalNeededGb} GB) to run smoothly on CPU with ${totalAddressableGb} GB usable RAM.`;
    } else {
      status = 'tight-fit';
      reason = isHeavyDiffusion
        ? `Fits in ${totalAddressableGb} GB usable RAM, but diffusion on CPU-only is very slow.`
        : `Fits in CPU RAM (${totalNeededGb} / ${totalAddressableGb} GB) and runs at system-RAM speed without GPU acceleration; expect slower generation.`;
    }
  } else if (hw.unifiedMemory) {
    // Apple Silicon / Strix Halo unified memory
    const hardCeilingGb = round1(hw.systemRamGb * 0.88);
    if (totalNeededGb <= usableVramGb * 0.9) {
      status = 'runs-great';
      gpuOffloadRatio = 1;
      reason = `Fits comfortably inside ${usableVramGb} GB usable unified memory with headroom for context and apps.`;
    } else if (totalNeededGb <= usableVramGb) {
      status = 'tight-fit';
      gpuOffloadRatio = 1;
      reason = `Fits in ${usableVramGb} GB usable unified memory, leaving minimal headroom — close heavy apps or lower context if needed.`;
    } else if (totalNeededGb <= hardCeilingGb) {
      // Check if reducing context to 4K would make it fit
      const smallKv = calculateKvCacheGb(model, Math.min(4096, effectiveContext), prefs.kvCacheQuant);
      const smallTotal = round2(weightsGb + smallKv + overheadGb);
      if (smallTotal <= usableVramGb) {
        status = 'tight-fit';
        gpuOffloadRatio = 1;
        reason = `Needs ${totalNeededGb} GB at ${(effectiveContext / 1024).toFixed(0)}K context; fits in ${usableVramGb} GB unified memory at 4K context or with Q8 KV cache.`;
      } else {
        status = 'tight-fit';
        gpuOffloadRatio = 0.95;
        reason = `Near macOS default wired-memory cap (${totalNeededGb} GB vs ${usableVramGb} GB default pool); may require raising wired limit or closing apps.`;
      }
    } else {
      status = 'wont-fit';
      gpuOffloadRatio = 0;
      reason = `Needs ${totalNeededGb} GB, exceeding ${hw.systemRamGb} GB unified memory (swap thrashing would make it unusable).`;
    }
  } else {
    // Discrete GPU (CUDA / ROCm / Vulkan) + System RAM
    if (totalNeededGb <= usableVramGb * 0.92) {
      status = 'runs-great';
      gpuOffloadRatio = 1;
      reason = `100% GPU resident (${totalNeededGb} / ${usableVramGb} GB usable VRAM) with comfortable headroom.`;
    } else if (totalNeededGb <= usableVramGb) {
      status = 'tight-fit';
      gpuOffloadRatio = 1;
      reason = `Fits 100% on GPU (${totalNeededGb} / ${usableVramGb} GB usable VRAM), tight on remaining VRAM.`;
    } else {
      // Does it fit on GPU at shorter context (4K)?
      const kvAt4k = calculateKvCacheGb(model, Math.min(4096, effectiveContext), prefs.kvCacheQuant);
      const totalAt4k = round2(weightsGb + kvAt4k + overheadGb);
      if (!isNonToken && totalAt4k <= usableVramGb) {
        status = 'tight-fit';
        gpuOffloadRatio = 1;
        reason = `Fits 100% on GPU at 4K context (${totalAt4k} GB); ${(effectiveContext / 1024).toFixed(0)}K context needs ${totalNeededGb} GB (enable Q8/Q4 KV cache).`;
      } else if (totalNeededGb <= totalAddressableGb) {
        // Partial GPU + System RAM offload
        const freeForWeightsOnGpu = Math.max(0, usableVramGb - overheadGb - kvCacheGb * 0.5);
        gpuOffloadRatio = round2(Math.min(0.95, Math.max(0.05, freeForWeightsOnGpu / Math.max(0.1, weightsGb))));
        status = 'partial-offload';
        const pct = Math.round(gpuOffloadRatio * 100);
        reason =
          model.modality === 'image' || model.modality === 'video'
            ? `Exceeds ${usableVramGb} GB VRAM; requires ComfyUI --lowvram / CPU block offloading (${totalNeededGb} GB total).`
            : `Splits ~${pct}% of layers on GPU VRAM and the rest in ${hw.systemRamGb} GB system RAM via llama.cpp/Ollama.`;
      } else {
        status = 'wont-fit';
        gpuOffloadRatio = 0;
        reason = `Needs ${totalNeededGb} GB, exceeding combined usable VRAM (${usableVramGb} GB) + system RAM (${usableSysRamGb} GB).`;
      }
    }
  }

  const memory: MemoryBreakdown = {
    weightsGb: round2(weightsGb),
    kvCacheGb: round2(kvCacheGb),
    overheadGb: round2(overheadGb),
    totalNeededGb,
    usableVramGb,
    totalAddressableGb,
    gpuOffloadRatio,
    effectiveContext,
  };

  const speed = formatSpeedEstimate(model, quant, hw, memory, status);

  // Do not oversell slow (< 12 tok/s) dense models on low-bandwidth Apple Silicon / integrated GPUs as "Runs Great".
  if (
    !isNonToken &&
    hw.backend !== 'cpu' &&
    hw.memoryBandwidthGBs <= 150 &&
    status === 'runs-great' &&
    speed.tokPerSec < 12
  ) {
    status = 'tight-fit';
    reason = `Fits in memory (${totalNeededGb} GB), but ${hw.memoryBandwidthGBs} GB/s bandwidth caps speed at ${speed.label}. Pick a smaller or MoE model for snappy replies.`;
  }

  return {
    format: quant.format,
    vramGb: quant.vramGb,
    diskGb: quant.diskGb,
    qualityNote: quant.qualityNote,
    recommended: quant.recommended,
    status,
    memory,
    speedLabel: speed.label,
    estimatedTokPerSec: speed.tokPerSec,
    reason,
  };
}

const STATUS_RANK: Record<FitStatus, number> = {
  'runs-great': 3,
  'tight-fit': 2,
  'partial-offload': 1,
  'wont-fit': 0,
};

/**
 * Evaluates all quantization tiers for a model on the given hardware and selects the best-fit quant.
 * Selection philosophy:
 * 1. Prefer highest FitStatus (`runs-great` > `tight-fit` > `partial-offload` > `wont-fit`).
 * 2. Among tiers with the same best FitStatus, prefer higher precision (so a 64 GB Mac picks Q8_0 or FP16
 *    when it runs great, rather than unnecessarily dropping to IQ4_XS), while slightly favoring MLX quants
 *    on Apple Silicon and recommended quants on ties.
 */
export function evaluateModelPairing(
  model: ModelEntry,
  hw: HardwareProfile,
  prefs: PairingPreferences = DEFAULT_PAIRING_PREFS
): ModelPairingResult {
  const allQuants = model.quants.map((q) => evaluateQuantFit(model, q, hw, prefs));

  // MLX quantizations only execute on Apple Silicon (Metal). On Linux/Windows/CUDA/ROCm/CPU,
  // exclude MLX candidates when picking bestQuant whenever any non-MLX format is available.
  const nonMlxQuants =
    hw.backend === 'metal'
      ? allQuants
      : allQuants.filter((q) => !q.format.startsWith('MLX'));
  let candidateQuants = nonMlxQuants.length > 0 ? nonMlxQuants : allQuants;

  // Bandwidth-bound machines (CPU-only or < 120 GB/s): a 4-bit quant is what `ollama pull` fetches and
  // what runs at a usable speed, so prefer it over FP16/Q8_0 whenever it fits as well as anything does.
  const isTokenModel = !NON_TOKEN_MODALITIES.has(model.modality) && model.contextLength > 0;
  if (isTokenModel && (hw.backend === 'cpu' || hw.memoryBandwidthGBs < 120)) {
    const bestRank = Math.max(...candidateQuants.map((q) => STATUS_RANK[q.status]));
    const fourBit = candidateQuants.filter(
      (q) =>
        STATUS_RANK[q.status] === bestRank &&
        (q.format === 'Q4_K_M' || /4bit|^Q4|^IQ4|NF4|^GGUF-Q4/i.test(q.format) || q.recommended)
    );
    if (fourBit.length > 0 && bestRank > 0) {
      const recommended = fourBit.filter((q) => q.recommended || q.format === 'Q4_K_M');
      candidateQuants = recommended.length > 0 ? recommended : fourBit;
    }
  }

  const bestQuant = [...candidateQuants].sort((a, b) => {
    const rankDiff = STATUS_RANK[b.status] - STATUS_RANK[a.status];
    if (rankDiff !== 0) return rankDiff;

    if (a.status === 'wont-fit') {
      // When none fit, show the smallest footprint option so the user sees how close they are
      return a.memory.totalNeededGb - b.memory.totalNeededGb;
    }

    // Prefer MLX quant on Apple Silicon when fit status is identical and precision is comparable
    const aMlx = hw.backend === 'metal' && a.format.startsWith('MLX') ? 1 : 0;
    const bMlx = hw.backend === 'metal' && b.format.startsWith('MLX') ? 1 : 0;

    // On full-GPU fits, prefer sweet-spot / higher quality (up to Q8_0/BF16 if comfortable)
    if (a.status === 'runs-great') {
      // Avoid picking massive BF16 over Q8_0/FP8 if BF16 is nearly full while Q8_0 has ample headroom
      const aScore = qualityWeight(a.format) + (a.recommended ? 0.4 : 0) + aMlx * 0.35;
      const bScore = qualityWeight(b.format) + (b.recommended ? 0.4 : 0) + bMlx * 0.35;
      return bScore - aScore;
    }

    // For tight-fit or partial-offload, favor the recommended/smaller footprint that maximizes GPU ratio
    const ratioDiff = b.memory.gpuOffloadRatio - a.memory.gpuOffloadRatio;
    if (Math.abs(ratioDiff) > 0.05) return ratioDiff;
    return a.memory.totalNeededGb - b.memory.totalNeededGb;
  })[0];

  // Compute a 0–100 fitScore for ranking "Best Fit for My Hardware"
  const baseScore = STATUS_RANK[bestQuant.status] * 28; // 84, 56, 28, 0
  const utilRatio =
    bestQuant.memory.usableVramGb > 0
      ? bestQuant.memory.totalNeededGb / bestQuant.memory.usableVramGb
      : 0.5;
  // Sweet spot utilization (using 25%–85% of VRAM means you're getting strong capability for your rig)
  const utilizationBonus =
    bestQuant.status === 'runs-great'
      ? Math.max(0, 12 - Math.abs(0.55 - Math.min(1, utilRatio)) * 18)
      : bestQuant.status === 'tight-fit'
      ? 6
      : 0;
  const popularityBonus = model.featured ? 4 : 0;
  const fitScore = Math.min(100, Math.round(baseScore + utilizationBonus + popularityBonus));

  return {
    bestStatus: bestQuant.status,
    bestQuant,
    allQuants,
    fitScore,
  };
}

function qualityWeight(format: string): number {
  switch (format) {
    case 'BF16':
    case 'FP16':
      return 6.0;
    case 'FP8':
    case 'Q8_0':
    case 'GGUF-Q8':
    case 'MLX-8bit':
      return 5.8;
    case 'Q6_K':
      return 5.2;
    case 'Q5_K_M':
      return 4.7;
    case 'Q4_K_M':
    case 'MLX-4bit':
    case 'AWQ-4bit':
    case 'GGUF-Q4':
    case 'NF4':
      return 4.2;
    case 'IQ4_XS':
      return 3.6;
    case 'Q3_K_M':
      return 2.8;
    default:
      return 3.5;
  }
}

export function formatFitLabel(status: FitStatus): string {
  switch (status) {
    case 'runs-great':
      return 'Runs Great';
    case 'tight-fit':
      return 'Tight Fit';
    case 'partial-offload':
      return 'Partial Offload';
    case 'wont-fit':
      return "Won't Fit";
  }
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
