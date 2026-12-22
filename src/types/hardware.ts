export type HardwareBackend = 'metal' | 'cuda' | 'rocm' | 'vulkan' | 'cpu';

export type HardwareCategory =
  | 'apple-silicon'
  | 'nvidia-consumer'
  | 'nvidia-workstation'
  | 'amd-rocm'
  | 'multi-gpu'
  | 'cpu-only'
  | 'custom';

export type HostOS = 'macos' | 'linux' | 'windows';

export type KvCacheQuant = 'fp16' | 'q8_0' | 'q4_0';

export interface HardwareProfile {
  /** Unique preset ID or "custom" / "detected" */
  id: string;
  /** Human-readable name (e.g., "Apple M3 Max · 64 GB Unified") */
  name: string;
  /** Short badge label for the top bar (e.g., "M3 Max · 64 GB") */
  shortName: string;
  category: HardwareCategory;
  os: HostOS;
  backend: HardwareBackend;
  /** True for Apple Silicon / AMD Strix Halo / unified memory APUs */
  unifiedMemory: boolean;
  /** Number of discrete GPUs (1 for unified / single GPU, 0 for CPU-only) */
  gpuCount: number;
  /** Dedicated VRAM per GPU in GB (0 if unifiedMemory or CPU-only) */
  vramPerGpuGb: number;
  /** Total system RAM in GB (equals total unified RAM on Apple Silicon) */
  systemRamGb: number;
  /** Effective memory bandwidth in GB/s (used for realistic tok/s estimation) */
  memoryBandwidthGBs: number;
  /** Optional CPU system RAM bandwidth in GB/s for partial GPU+CPU offload math */
  cpuRamBandwidthGBs?: number;
  /** Optional helpful note (e.g., "macOS reserves ~25% of unified RAM by default") */
  notes?: string;
}

export interface PairingPreferences {
  /** Target context length in tokens (clamped to each model's max contextLength) */
  contextLength: number;
  /** KV cache precision */
  kvCacheQuant: KvCacheQuant;
  /** Whether to allow custom macOS wired-memory override (raises usable unified RAM from 75% to 85%) */
  highUnifiedLimit?: boolean;
}

export type FitStatus = 'runs-great' | 'tight-fit' | 'partial-offload' | 'wont-fit';

export interface MemoryBreakdown {
  /** Model weight memory in GB */
  weightsGb: number;
  /** KV cache memory in GB at effective context */
  kvCacheGb: number;
  /** Runtime / scratchpad / CUDA or Metal activation buffer overhead in GB */
  overheadGb: number;
  /** Sum of weights + KV cache + overhead */
  totalNeededGb: number;
  /** Usable VRAM (or usable unified GPU pool) on this hardware */
  usableVramGb: number;
  /** Total addressable memory (usable VRAM + offloadable system RAM) */
  totalAddressableGb: number;
  /** Fraction of model weights that live on GPU/VRAM (0..1) */
  gpuOffloadRatio: number;
  /** Effective context length evaluated for this model */
  effectiveContext: number;
}

export interface QuantFitEvaluation {
  format: string;
  vramGb: number;
  diskGb: number;
  qualityNote: string;
  recommended?: boolean;
  status: FitStatus;
  memory: MemoryBreakdown;
  /** Estimated generation speed label, e.g. "~48–68 tok/s" or "Fast (~4–8s / image)" */
  speedLabel: string;
  /** Numeric midpoint tok/s for sorting (0 for non-LLM models) */
  estimatedTokPerSec: number;
  /** Short plain-English explanation of why this status was assigned */
  reason: string;
}

export interface ModelPairingResult {
  /** Best overall fit status across all available quant tiers */
  bestStatus: FitStatus;
  /** Best recommended quant tier for this hardware (null if none fit at all, though we still provide smallest quant details) */
  bestQuant: QuantFitEvaluation;
  /** Evaluations for every quantization tier of the model */
  allQuants: QuantFitEvaluation[];
  /** Numeric suitability score (0–100) for sorting "Best Fit for My Hardware" */
  fitScore: number;
}

export type HardwareCertaintyMode =
  | 'confirmed'
  | 'needs-ram'
  | 'needs-vram'
  | 'mobile-visitor'
  | 'needs-device';

export type DetectedHardwareFamily =
  | 'apple'
  | 'nvidia'
  | 'amd'
  | 'cpu'
  | 'mobile'
  | 'unknown';

export interface HardwareDetectionResult {
  /** Matched or synthesized hardware profile */
  profile: HardwareProfile;
  /** Confidence level of browser auto-detection */
  confidence: 'high' | 'medium' | 'low';
  /** How certain the detection is and what single confirmation step (if any) is needed */
  certaintyMode?: HardwareCertaintyMode;
  /** True when the visitor appears to be browsing from a phone or tablet */
  isMobileDevice?: boolean;
  /** High-level hardware family detected from browser signals */
  detectedFamily?: DetectedHardwareFamily;
  /** Plain-English 3-second hint explaining how to check RAM or VRAM on the visitor's OS */
  quickHelpHint?: string;
  /** Raw detected signals for full transparency */
  signals: {
    gpuRenderer?: string;
    gpuVendor?: string;
    webgpuAvailable: boolean;
    maxBufferSizeGb?: number;
    deviceMemoryGb?: number;
    hardwareConcurrency?: number;
    os: HostOS;
    isMobile?: boolean;
    platformHint?: string;
    architectureHint?: string;
  };
  /** Plain-English summary shown to user explaining what was detected vs assumed */
  explanation: string;
  /** Suggested alternative presets if RAM/VRAM couldn't be read directly by browser */
  suggestedPresetIds: string[];
}
