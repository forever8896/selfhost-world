import type {
  DetectedHardwareFamily,
  HardwareBackend,
  HardwareCertaintyMode,
  HardwareDetectionResult,
  HardwareProfile,
  HostOS,
} from '../types/hardware';
import { DEFAULT_HARDWARE_PRESET, getPresetById } from './hardwarePresets';

export interface DetectionSignalsInput {
  gpuRenderer?: string;
  gpuVendor?: string;
  webgpuAvailable: boolean;
  maxBufferSizeGb?: number;
  deviceMemoryGb?: number;
  hardwareConcurrency?: number;
  os: HostOS;
  isMobile?: boolean;
  userAgent?: string;
  maxTouchPoints?: number;
  platformHint?: string;
  architectureHint?: string;
}

interface UserAgentDataHints {
  platform?: string;
  architecture?: string;
  mobile?: boolean;
}

interface GpuChipSpec {
  id?: string;
  pattern: RegExp;
  name: string;
  shortName: string;
  vramGb: number;
  bandwidthGBs: number;
  category: HardwareProfile['category'];
  backend: HardwareBackend;
  family: DetectedHardwareFamily;
  needsVramConfirm?: boolean;
  unifiedMemory?: boolean;
}

const MAC_OS_PATTERN = /(mac\s?os|macintosh|macintel|darwin|iphone|ipod|ipad)/i;
const WINDOWS_OS_PATTERN = /\b(win32|win64|windows|winnt|wow64)\b/i;

/**
 * Safe OS detector exported for unit testing.
 * Checks macOS/Darwin BEFORE Windows and uses word-boundary matching so "Darwin" NEVER matches "win".
 */
export function detectHostOS(platformHint?: string, userAgent?: string): HostOS {
  const combined = `${platformHint || ''} ${userAgent || ''}`.trim();
  if (!combined) return 'linux';

  if (MAC_OS_PATTERN.test(combined)) {
    return 'macos';
  }
  if (WINDOWS_OS_PATTERN.test(combined)) {
    return 'windows';
  }
  return 'linux';
}

function detectOS(platformHint?: string): HostOS {
  if (typeof navigator === 'undefined') return 'linux';
  return detectHostOS(platformHint || navigator.platform, navigator.userAgent);
}

const MOBILE_UA_PATTERN =
  /iphone|ipod|ipad|android|windows phone|blackberry|opera mini|iemobile|mobile|silk|kindle|playbook|tablet/i;

function isMobileFromHints(input: {
  isMobile?: boolean;
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  gpuStr?: string;
}): boolean {
  if (input.isMobile === true) return true;
  const ua = (input.userAgent || '').toLowerCase();
  const platform = (input.platform || '').toLowerCase();
  const touchPoints = input.maxTouchPoints ?? 0;

  if (MOBILE_UA_PATTERN.test(ua)) return true;

  // iPadOS 13+ reports "MacIntel" in navigator.platform while exposing multi-touch
  const looksLikeMac = platform.includes('mac') || ua.includes('macintosh') || ua.includes('mac os');
  const hasDiscreteDesktopGpu =
    Boolean(input.gpuStr) &&
    /(nvidia|geforce|rtx|radeon|rx\s?\d{4}|intel\s+arc)/i.test(input.gpuStr || '');

  if (looksLikeMac && touchPoints > 1 && !hasDiscreteDesktopGpu) {
    return true;
  }

  return false;
}

// Laptop patterns MUST precede desktop counterparts so "RTX 4090 Laptop" never matches desktop 24 GB RTX 4090.
const GPU_CHIP_SPECS: GpuChipSpec[] = [
  // NVIDIA Laptop / Mobile GPUs
  { pattern: /\b4090\b.*\b(laptop|mobile|max-q)\b|\b(laptop|mobile|max-q)\b.*\b4090\b/i, name: 'NVIDIA GeForce RTX 4090 Laptop · 16 GB', shortName: 'RTX 4090M · 16 GB', vramGb: 16, bandwidthGBs: 576, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b4080\b.*\b(laptop|mobile|max-q)\b|\b(laptop|mobile|max-q)\b.*\b4080\b/i, name: 'NVIDIA GeForce RTX 4080 Laptop · 12 GB', shortName: 'RTX 4080M · 12 GB', vramGb: 12, bandwidthGBs: 432, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b4070\b.*\b(laptop|mobile|max-q)\b|\b(laptop|mobile|max-q)\b.*\b4070\b/i, name: 'NVIDIA GeForce RTX 4070 Laptop · 8 GB', shortName: 'RTX 4070M · 8 GB', vramGb: 8, bandwidthGBs: 256, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b4060\b.*\b(laptop|mobile|max-q)\b|\b(laptop|mobile|max-q)\b.*\b4060\b/i, name: 'NVIDIA GeForce RTX 4060 Laptop · 8 GB', shortName: 'RTX 4060M · 8 GB', vramGb: 8, bandwidthGBs: 256, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b3080\b.*\b(laptop|mobile|max-q)\b|\b(laptop|mobile|max-q)\b.*\b3080\b/i, name: 'NVIDIA GeForce RTX 3080 Laptop (8/16 GB)', shortName: 'RTX 3080M', vramGb: 16, bandwidthGBs: 448, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia', needsVramConfirm: true },
  { pattern: /\b3070\b.*\b(laptop|mobile|max-q)\b|\b(laptop|mobile|max-q)\b.*\b3070\b/i, name: 'NVIDIA GeForce RTX 3070 Laptop · 8 GB', shortName: 'RTX 3070M · 8 GB', vramGb: 8, bandwidthGBs: 448, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b3060\b.*\b(laptop|mobile|max-q)\b|\b(laptop|mobile|max-q)\b.*\b3060\b/i, name: 'NVIDIA GeForce RTX 3060 Laptop · 6 GB', shortName: 'RTX 3060M · 6 GB', vramGb: 6, bandwidthGBs: 336, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },

  // NVIDIA Blackwell / Ada / Ampere / Turing Desktop & Workstation GPUs
  { id: 'nvidia-rtx-5090-32gb', pattern: /\b5090\b/i, name: 'NVIDIA RTX 5090 · 32 GB VRAM', shortName: 'RTX 5090 · 32 GB', vramGb: 32, bandwidthGBs: 1792, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b5080\b/i, name: 'NVIDIA GeForce RTX 5080 · 16 GB', shortName: 'RTX 5080 · 16 GB', vramGb: 16, bandwidthGBs: 960, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b5070\s*ti\b/i, name: 'NVIDIA GeForce RTX 5070 Ti · 16 GB', shortName: 'RTX 5070 Ti · 16 GB', vramGb: 16, bandwidthGBs: 896, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b5070\b/i, name: 'NVIDIA GeForce RTX 5070 · 12 GB', shortName: 'RTX 5070 · 12 GB', vramGb: 12, bandwidthGBs: 672, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { id: 'nvidia-rtx-4090-24gb', pattern: /\b4090\b/i, name: 'NVIDIA RTX 4090 · 24 GB VRAM', shortName: 'RTX 4090 · 24 GB', vramGb: 24, bandwidthGBs: 1008, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b4080\s*super\b/i, name: 'NVIDIA GeForce RTX 4080 Super · 16 GB', shortName: 'RTX 4080S · 16 GB', vramGb: 16, bandwidthGBs: 736, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b4080\b/i, name: 'NVIDIA GeForce RTX 4080 · 16 GB', shortName: 'RTX 4080 · 16 GB', vramGb: 16, bandwidthGBs: 717, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b4070\s*ti\s*super\b/i, name: 'NVIDIA GeForce RTX 4070 Ti Super · 16 GB', shortName: 'RTX 4070 TiS · 16 GB', vramGb: 16, bandwidthGBs: 672, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b4070\s*ti\b/i, name: 'NVIDIA GeForce RTX 4070 Ti · 12 GB', shortName: 'RTX 4070 Ti · 12 GB', vramGb: 12, bandwidthGBs: 504, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b4070\s*super\b/i, name: 'NVIDIA GeForce RTX 4070 Super · 12 GB', shortName: 'RTX 4070S · 12 GB', vramGb: 12, bandwidthGBs: 504, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b4070\b/i, name: 'NVIDIA GeForce RTX 4070 · 12 GB', shortName: 'RTX 4070 · 12 GB', vramGb: 12, bandwidthGBs: 504, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b4060\s*ti\b/i, name: 'NVIDIA GeForce RTX 4060 Ti (8/16 GB)', shortName: 'RTX 4060 Ti', vramGb: 16, bandwidthGBs: 288, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia', needsVramConfirm: true },
  { pattern: /\b4060\b/i, name: 'NVIDIA GeForce RTX 4060 · 8 GB', shortName: 'RTX 4060 · 8 GB', vramGb: 8, bandwidthGBs: 272, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b3090\s*ti\b/i, name: 'NVIDIA GeForce RTX 3090 Ti · 24 GB', shortName: 'RTX 3090 Ti · 24 GB', vramGb: 24, bandwidthGBs: 1008, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { id: 'nvidia-rtx-3090-24gb', pattern: /\b3090\b/i, name: 'NVIDIA RTX 3090 · 24 GB VRAM', shortName: 'RTX 3090 · 24 GB', vramGb: 24, bandwidthGBs: 936, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b3080\s*ti\b/i, name: 'NVIDIA GeForce RTX 3080 Ti · 12 GB', shortName: 'RTX 3080 Ti · 12 GB', vramGb: 12, bandwidthGBs: 912, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b3080\b/i, name: 'NVIDIA GeForce RTX 3080 · 10 GB', shortName: 'RTX 3080 · 10 GB', vramGb: 10, bandwidthGBs: 760, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b3070\s*ti\b/i, name: 'NVIDIA GeForce RTX 3070 Ti · 8 GB', shortName: 'RTX 3070 Ti · 8 GB', vramGb: 8, bandwidthGBs: 608, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b3070\b/i, name: 'NVIDIA GeForce RTX 3070 · 8 GB', shortName: 'RTX 3070 · 8 GB', vramGb: 8, bandwidthGBs: 448, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b3060\s*ti\b/i, name: 'NVIDIA GeForce RTX 3060 Ti · 8 GB', shortName: 'RTX 3060 Ti · 8 GB', vramGb: 8, bandwidthGBs: 448, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { id: 'nvidia-rtx-3060-12gb', pattern: /\b3060\b/i, name: 'NVIDIA RTX 3060 · 12 GB VRAM', shortName: 'RTX 3060 · 12 GB', vramGb: 12, bandwidthGBs: 360, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { pattern: /\b2080\s*ti\b/i, name: 'NVIDIA GeForce RTX 2080 Ti · 11 GB', shortName: 'RTX 2080 Ti · 11 GB', vramGb: 11, bandwidthGBs: 616, category: 'nvidia-consumer', backend: 'cuda', family: 'nvidia' },
  { id: 'nvidia-rtx-6000-ada-48gb', pattern: /6000\s*ada/i, name: 'NVIDIA RTX 6000 Ada · 48 GB VRAM', shortName: 'RTX 6000 Ada · 48 GB', vramGb: 48, bandwidthGBs: 960, category: 'nvidia-workstation', backend: 'cuda', family: 'nvidia' },
  { pattern: /\ba6000\b/i, name: 'NVIDIA RTX A6000 · 48 GB', shortName: 'RTX A6000 · 48 GB', vramGb: 48, bandwidthGBs: 768, category: 'nvidia-workstation', backend: 'cuda', family: 'nvidia' },
  { pattern: /\ba5000\b/i, name: 'NVIDIA RTX A5000 · 24 GB', shortName: 'RTX A5000 · 24 GB', vramGb: 24, bandwidthGBs: 768, category: 'nvidia-workstation', backend: 'cuda', family: 'nvidia' },
  { pattern: /\ba4000\b/i, name: 'NVIDIA RTX A4000 · 16 GB', shortName: 'RTX A4000 · 16 GB', vramGb: 16, bandwidthGBs: 448, category: 'nvidia-workstation', backend: 'cuda', family: 'nvidia' },
  { pattern: /\bl40s\b/i, name: 'NVIDIA L40S · 48 GB', shortName: 'L40S · 48 GB', vramGb: 48, bandwidthGBs: 864, category: 'nvidia-workstation', backend: 'cuda', family: 'nvidia' },
  { id: 'nvidia-h100-80gb', pattern: /\bh100\b|\ba100\b/i, name: 'NVIDIA A100 / H100 · 80 GB HBM', shortName: 'H100 · 80 GB', vramGb: 80, bandwidthGBs: 3350, category: 'nvidia-workstation', backend: 'cuda', family: 'nvidia' },

  // AMD Radeon / ROCm / Strix Halo
  { id: 'amd-strix-halo-128gb', pattern: /8060s|strix\s*halo|ryzen\s*ai\s*max/i, name: 'AMD Ryzen AI Max+ 395 (Strix Halo) · 128 GB Unified', shortName: 'Strix Halo · 128 GB', vramGb: 0, bandwidthGBs: 256, category: 'amd-rocm', backend: 'rocm', family: 'amd', unifiedMemory: true },
  { pattern: /\b9070\s*xt\b/i, name: 'AMD Radeon RX 9070 XT · 16 GB', shortName: 'RX 9070 XT · 16 GB', vramGb: 16, bandwidthGBs: 640, category: 'amd-rocm', backend: 'rocm', family: 'amd' },
  { pattern: /\b9070\b/i, name: 'AMD Radeon RX 9070 · 16 GB', shortName: 'RX 9070 · 16 GB', vramGb: 16, bandwidthGBs: 640, category: 'amd-rocm', backend: 'rocm', family: 'amd' },
  { id: 'amd-rx-7900-xtx-24gb', pattern: /\b7900\s*xtx\b/i, name: 'AMD Radeon RX 7900 XTX · 24 GB (ROCm)', shortName: 'RX 7900 XTX · 24 GB', vramGb: 24, bandwidthGBs: 960, category: 'amd-rocm', backend: 'rocm', family: 'amd' },
  { pattern: /\b7900\s*xt\b/i, name: 'AMD Radeon RX 7900 XT · 20 GB', shortName: 'RX 7900 XT · 20 GB', vramGb: 20, bandwidthGBs: 800, category: 'amd-rocm', backend: 'rocm', family: 'amd' },
  { pattern: /\b7900\s*gre\b/i, name: 'AMD Radeon RX 7900 GRE · 16 GB', shortName: 'RX 7900 GRE · 16 GB', vramGb: 16, bandwidthGBs: 576, category: 'amd-rocm', backend: 'rocm', family: 'amd' },
  { pattern: /\b7800\s*xt\b/i, name: 'AMD Radeon RX 7800 XT · 16 GB', shortName: 'RX 7800 XT · 16 GB', vramGb: 16, bandwidthGBs: 624, category: 'amd-rocm', backend: 'rocm', family: 'amd' },
  { pattern: /\b7700\s*xt\b/i, name: 'AMD Radeon RX 7700 XT · 12 GB', shortName: 'RX 7700 XT · 12 GB', vramGb: 12, bandwidthGBs: 432, category: 'amd-rocm', backend: 'rocm', family: 'amd' },
  { pattern: /\b7600\b/i, name: 'AMD Radeon RX 7600 · 8 GB', shortName: 'RX 7600 · 8 GB', vramGb: 8, bandwidthGBs: 288, category: 'amd-rocm', backend: 'rocm', family: 'amd' },
  { pattern: /\b6950\s*xt\b/i, name: 'AMD Radeon RX 6950 XT · 16 GB', shortName: 'RX 6950 XT · 16 GB', vramGb: 16, bandwidthGBs: 576, category: 'amd-rocm', backend: 'rocm', family: 'amd' },
  { pattern: /\b6900\s*xt\b/i, name: 'AMD Radeon RX 6900 XT · 16 GB', shortName: 'RX 6900 XT · 16 GB', vramGb: 16, bandwidthGBs: 512, category: 'amd-rocm', backend: 'rocm', family: 'amd' },
  { pattern: /\b6800\s*xt\b/i, name: 'AMD Radeon RX 6800 XT · 16 GB', shortName: 'RX 6800 XT · 16 GB', vramGb: 16, bandwidthGBs: 512, category: 'amd-rocm', backend: 'rocm', family: 'amd' },
  { pattern: /\b6800\b/i, name: 'AMD Radeon RX 6800 · 16 GB', shortName: 'RX 6800 · 16 GB', vramGb: 16, bandwidthGBs: 512, category: 'amd-rocm', backend: 'rocm', family: 'amd' },
  { pattern: /\b6700\s*xt\b/i, name: 'AMD Radeon RX 6700 XT · 12 GB', shortName: 'RX 6700 XT · 12 GB', vramGb: 12, bandwidthGBs: 384, category: 'amd-rocm', backend: 'rocm', family: 'amd' },

  // Intel Arc GPUs (Vulkan)
  { pattern: /\bb580\b/i, name: 'Intel Arc B580 · 12 GB', shortName: 'Arc B580 · 12 GB', vramGb: 12, bandwidthGBs: 456, category: 'custom', backend: 'vulkan', family: 'unknown' },
  { pattern: /\ba770\b/i, name: 'Intel Arc A770 · 16 GB', shortName: 'Arc A770 · 16 GB', vramGb: 16, bandwidthGBs: 560, category: 'custom', backend: 'vulkan', family: 'unknown' },
  { pattern: /\ba750\b/i, name: 'Intel Arc A750 · 8 GB', shortName: 'Arc A750 · 8 GB', vramGb: 8, bandwidthGBs: 512, category: 'custom', backend: 'vulkan', family: 'unknown' },
];

function buildProfileFromChip(spec: GpuChipSpec, os: HostOS, systemRamGb = 32): HardwareProfile {
  if (spec.id) {
    const preset = getPresetById(spec.id);
    if (preset) {
      return { ...preset, os };
    }
  }
  const slug = spec.shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return {
    id: `detected-${slug}`,
    name: spec.name,
    shortName: spec.shortName,
    category: spec.category,
    os,
    backend: spec.backend,
    unifiedMemory: Boolean(spec.unifiedMemory),
    gpuCount: 1,
    vramPerGpuGb: spec.unifiedMemory ? 0 : spec.vramGb,
    systemRamGb: spec.unifiedMemory ? 128 : systemRamGb,
    memoryBandwidthGBs: spec.bandwidthGBs,
    cpuRamBandwidthGBs: spec.unifiedMemory ? undefined : 55,
    notes: `Detected directly from browser GPU string (${spec.name}).`,
  };
}

function getAppleBandwidthGBs(modelLabel: string): number {
  const lower = modelLabel.toLowerCase();
  if (lower.includes('m3 ultra')) return 819;
  if (lower.includes('ultra')) return 800;
  if (lower.includes('m4 max')) return 546;
  if (lower.includes('m3 max') || lower.includes('m2 max') || lower.includes('m1 max')) return 400;
  if (lower.includes('m4 pro')) return 273;
  if (lower.includes('m3 pro')) return 150;
  if (lower.includes('m2 pro') || lower.includes('m1 pro')) return 200;
  if (lower.includes('m4')) return 120;
  if (lower.includes('m3') || lower.includes('m2')) return 100;
  return 68;
}

async function probeUserAgentData(): Promise<UserAgentDataHints> {
  if (typeof navigator === 'undefined') return {};
  const nav = navigator as Navigator & {
    userAgentData?: {
      mobile?: boolean;
      platform?: string;
      getHighEntropyValues?: (hints: string[]) => Promise<{
        platform?: string;
        architecture?: string;
      }>;
    };
  };
  const uaData = nav.userAgentData;
  if (!uaData) return {};

  const hints: UserAgentDataHints = {
    platform: typeof uaData.platform === 'string' ? uaData.platform : undefined,
    mobile: typeof uaData.mobile === 'boolean' ? uaData.mobile : undefined,
  };

  if (typeof uaData.getHighEntropyValues === 'function') {
    try {
      const highEntropy = await uaData.getHighEntropyValues(['platform', 'architecture']);
      if (highEntropy?.platform) hints.platform = String(highEntropy.platform);
      if (highEntropy?.architecture) hints.architecture = String(highEntropy.architecture);
    } catch {
      // Ignore permission or browser rejections silently
    }
  }

  return hints;
}

function probeWebGLRenderer(): { renderer?: string; vendor?: string } {
  if (typeof document === 'undefined') return {};
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return {};
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const renderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
      const vendor = String(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || '');
      return { renderer: renderer || undefined, vendor: vendor || undefined };
    }
    const renderer = String(gl.getParameter(gl.RENDERER) || '');
    const vendor = String(gl.getParameter(gl.VENDOR) || '');
    return { renderer: renderer || undefined, vendor: vendor || undefined };
  } catch {
    return {};
  }
}

interface WebGPUProbe {
  available: boolean;
  renderer?: string;
  vendor?: string;
  maxBufferSizeGb?: number;
  maxStorageBufferGb?: number;
}

async function probeWebGPU(): Promise<WebGPUProbe> {
  if (typeof navigator === 'undefined') return { available: false };
  const gpu = (
    navigator as Navigator & {
      gpu?: {
        requestAdapter?: (opts?: { powerPreference?: string }) => Promise<unknown>;
      };
    }
  ).gpu;
  if (!gpu?.requestAdapter) return { available: false };

  try {
    let adapter = (await gpu.requestAdapter({ powerPreference: 'high-performance' })) as {
      info?: { vendor?: string; architecture?: string; device?: string; description?: string };
      requestAdapterInfo?: () => Promise<{
        vendor?: string;
        architecture?: string;
        device?: string;
        description?: string;
      }>;
      limits?: {
        maxBufferSize?: number;
        maxStorageBufferBindingSize?: number;
      };
    } | null;

    if (!adapter) {
      adapter = (await gpu.requestAdapter()) as typeof adapter;
    }
    if (!adapter) return { available: false };

    let info = adapter.info || {};
    if (typeof adapter.requestAdapterInfo === 'function') {
      try {
        const asyncInfo = await adapter.requestAdapterInfo();
        if (asyncInfo) {
          info = {
            vendor: info.vendor || asyncInfo.vendor,
            architecture: info.architecture || asyncInfo.architecture,
            device: info.device || asyncInfo.device,
            description: info.description || asyncInfo.description,
          };
        }
      } catch {
        // Ignore browsers blocking async requestAdapterInfo
      }
    }

    const desc = [info.description, info.device, info.architecture, info.vendor]
      .filter(Boolean)
      .join(' ')
      .trim();

    const maxBufferBytes = adapter.limits?.maxBufferSize;
    const maxBufferSizeGb =
      typeof maxBufferBytes === 'number' && maxBufferBytes > 0
        ? Math.round((maxBufferBytes / 1024 ** 3) * 10) / 10
        : undefined;

    const maxStorageBytes = adapter.limits?.maxStorageBufferBindingSize;
    const maxStorageBufferGb =
      typeof maxStorageBytes === 'number' && maxStorageBytes > 0
        ? Math.round((maxStorageBytes / 1024 ** 3) * 10) / 10
        : undefined;

    return {
      available: true,
      renderer: desc || undefined,
      vendor: info.vendor || undefined,
      maxBufferSizeGb,
      maxStorageBufferGb,
    };
  } catch {
    return { available: false };
  }
}

function rendererSpecificityScore(renderer?: string): number {
  if (!renderer) return 0;
  let score = 1;
  if (/\b(rtx|gtx|rx|arc|m[1-4]|a100|h100|l40s|8060s)\b/i.test(renderer)) score += 4;
  if (/\b\d{3,4}\b/.test(renderer)) score += 3;
  if (/\b(pro|max|ultra|ti|super|xtx|xt|laptop|mobile)\b/i.test(renderer)) score += 2;
  if (/generic|angle\s*\(google|swiftshader|llvmpipe|webgpu/i.test(renderer)) score -= 1;
  return score;
}

function pickBestRenderer(a?: string, b?: string): string | undefined {
  const scoreA = rendererSpecificityScore(a);
  const scoreB = rendererSpecificityScore(b);
  if (scoreB > scoreA) return b;
  return a || b;
}

function gpuHelpHint(os: HostOS, family: DetectedHardwareFamily): string {
  if (family === 'apple') {
    return 'Click the Apple menu (top-left) › About This Mac › check Memory (e.g. 16 GB).';
  }
  if (family === 'nvidia') {
    if (os === 'windows') {
      return 'Windows: Ctrl+Shift+Esc › Performance › GPU › check Dedicated GPU memory.';
    }
    return 'Linux: run nvidia-smi in your terminal to see exact GPU VRAM.';
  }
  if (family === 'amd') {
    if (os === 'windows') {
      return 'Windows: Ctrl+Shift+Esc › Performance › GPU › check Dedicated GPU memory.';
    }
    return 'Linux: run rocm-smi or check System Info › Graphics for exact VRAM.';
  }
  if (os === 'macos') {
    return 'Click the Apple menu (top-left) › About This Mac › check Memory.';
  }
  if (os === 'windows') {
    return 'Windows: Ctrl+Shift+Esc › Performance › check Memory and GPU.';
  }
  return 'Check your RAM and GPU memory in System Settings or terminal (free -h / nvidia-smi).';
}

function isSoftwareOrMaskedRenderer(gpuStr: string): boolean {
  return (
    gpuStr.includes('swiftshader') ||
    gpuStr.includes('llvmpipe') ||
    gpuStr.includes('software renderer') ||
    gpuStr.includes('microsoft basic render') ||
    gpuStr.includes('subzero') ||
    gpuStr.includes('virtualbox') ||
    gpuStr.includes('vmware') ||
    gpuStr.includes('generic renderer') ||
    gpuStr.includes('masked')
  );
}

export function getExactProbeCommand(os: HostOS): { label: string; command: string } {
  if (os === 'macos') {
    return {
      label: 'macOS Terminal (1 second)',
      command:
        'out=$(printf "OS:macOS\\nCHIP:%s\\nRAM:%sGB\\n" "$(sysctl -n machdep.cpu.brand_string)" "$(( $(sysctl -n hw.memsize) / 1073741824 ))"); echo "$out"; echo "$out" | pbcopy',
    };
  }
  if (os === 'windows') {
    return {
      label: 'Windows PowerShell (1 second)',
      command:
        '$g = (nvidia-smi --query-gpu=name,memory.total --format=csv,noheader 2>$null); if (-not $g) { $g = (Get-CimInstance Win32_VideoController | ForEach-Object Name) }; ' +
        '$o = @("OS:Windows", "CPU:$((Get-CimInstance Win32_Processor | Select-Object -First 1).Name)", "RAM:$([math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory/1GB))GB", "GPU:$($g -join \';\')") -join "`n"; ' +
        '$o; $o | Set-Clipboard',
    };
  }
  return {
    label: 'Linux Terminal (1 second)',
    command:
      "out=$(printf 'OS:Linux\\nCPU:%s\\nRAM:%sGB\\nGPU:%s\\n' \"$(lscpu 2>/dev/null | awk -F: '/Model name/{gsub(/^ +/,\"\",$2);print $2;exit}')\" \"$(free -g | awk '/Mem:/{print $2}')\" \"$(nvidia-smi --query-gpu=name,memory.total --format=csv,noheader 2>/dev/null || lspci 2>/dev/null | grep -iE 'vga|3d|display' | head -2 | tr '\\n' ';')\"); echo \"$out\"; echo \"$out\" | (wl-copy 2>/dev/null || xclip -sel clip 2>/dev/null || xsel -b 2>/dev/null || true)",
  };
}

export interface ExactProbeReceipt {
  profile: HardwareProfile;
  summary: {
    osLabel: string;
    cpuLabel?: string;
    gpuLabel: string;
    ramLabel: string;
    backendLabel: string;
  };
  rawLines: number;
}

const OS_LABELS: Record<HostOS, string> = { macos: 'macOS', linux: 'Linux', windows: 'Windows' };
const BACKEND_LABELS: Record<HardwareBackend, string> = {
  metal: 'Metal',
  cuda: 'CUDA',
  rocm: 'ROCm',
  vulkan: 'Vulkan',
  cpu: 'CPU (llama.cpp)',
};

/** Returns a cleaned GPU name for an lspci line, 'igpu:<name>' for integrated, or null if not lspci. */
function cleanLspciLine(line: string): string | null {
  const m = line.match(/(?:vga compatible controller|3d controller|display controller)\s*:\s*(.+)$/i);
  if (!m) return null;
  const body = m[1].replace(/\(rev [^)]*\)/i, '').trim();
  const brackets = [...body.matchAll(/\[([^\]]+)\]/g)]
    .map((x) => x[1])
    .filter((x) => !/^(amd\/ati|[0-9a-f]{4}:[0-9a-f]{4})$/i.test(x));
  const name = (brackets.length ? brackets[brackets.length - 1] : body.replace(/^[^:]*?(Corporation|Inc\.?|\[AMD\/ATI\])\s*/i, '')).trim();
  if (/intel/i.test(body) && !/\barc\b/i.test(body)) return `igpu:Intel ${name.replace(/^Intel\s*/i, '')}`;
  if (/(radeon (vega|graphics)|renoir|cezanne|barcelo|phoenix|raphael|rembrandt)/i.test(body) && !/\brx\s?\d{4}/i.test(body)) {
    return `igpu:AMD ${name.replace(/^AMD\s*/i, '')}`;
  }
  if (/intel/i.test(body)) return `Intel ${name.replace(/^Intel\s*/i, '')}`;
  if (/nvidia/i.test(body)) return /geforce|rtx|gtx|quadro|tesla/i.test(name) ? name : `NVIDIA ${name}`;
  if (/amd|ati|radeon/i.test(body)) return /radeon/i.test(name) ? name : `AMD Radeon ${name}`;
  return name;
}

/**
 * Parses terminal probe output (structured OS:/CPU:/CHIP:/RAM:/GPU: lines, raw nvidia-smi, lspci,
 * free -g/-h, macOS sysctl, or plain strings) into a verified receipt with display-ready summary.
 */
export function parseExactHardwareReceipt(raw: string, fallbackOs: HostOS): ExactProbeReceipt | null {
  const text = raw.trim();
  if (!text) return null;
  const rawLines = text.split(/\r?\n/).filter((l) => l.trim()).length;
  const segments = text.split(/\r?\n|;/).map((l) => l.trim()).filter(Boolean);

  let os: HostOS = fallbackOs;
  let cpuLabel: string | undefined;
  let ramGb: number | undefined;
  const candidates: string[] = [];
  const passthrough: string[] = [];
  let igpuName: string | undefined;

  for (const seg of segments) {
    let m = seg.match(/^OS\s*:\s*(.+)$/i);
    if (m) {
      if (/mac|darwin/i.test(m[1])) os = 'macos';
      else if (/win/i.test(m[1])) os = 'windows';
      else if (/linux/i.test(m[1])) os = 'linux';
      continue;
    }
    m = seg.match(/^(?:CPU|CHIP)\s*:\s*(.+)$/i);
    if (m) {
      cpuLabel = m[1].trim();
      if (/\bM[1-4]\b/i.test(cpuLabel)) passthrough.push(cpuLabel);
      continue;
    }
    m = seg.match(/^RAM\s*:\s*(\d{1,4})\s*GB/i);
    if (m) {
      ramGb = Number(m[1]);
      continue;
    }
    m = seg.match(/^Mem:\s+(\d+(?:\.\d+)?)\s*(Ti|Gi|Mi|G|M|T)?/i);
    if (m) {
      const v = Number(m[1]);
      const u = (m[2] || 'G').toLowerCase();
      ramGb = Math.max(1, Math.round(u.startsWith('t') ? v * 1024 : u.startsWith('m') ? v / 1024 : v));
      continue;
    }
    m = seg.match(/^GPU\s*:\s*(.*)$/i);
    const body = m ? m[1].trim() : seg;
    if (!body) continue;
    const cleaned = cleanLspciLine(body);
    if (cleaned === null) {
      candidates.push(body);
    } else if (cleaned.startsWith('igpu:')) {
      igpuName = igpuName ?? cleaned.slice(5);
    } else {
      candidates.push(cleaned);
    }
  }

  const legacyText = [...passthrough, ...candidates, ramGb ? `RAM:${ramGb}GB` : ''].filter(Boolean).join('\n');
  let profile = legacyText ? parseLegacyExactProfile(legacyText, os) : null;
  if (!profile && igpuName && ramGb) {
    profile = parseLegacyExactProfile(`RAM:${ramGb}GB`, os);
    if (profile) {
      profile = {
        ...profile,
        id: `exact-igpu-${ramGb}gb`,
        name: `${igpuName} (integrated) · ${ramGb} GB RAM`,
        shortName: `${igpuName} · ${ramGb} GB`,
      };
    }
  }
  if (!profile) return null;

  const isApple = profile.category === 'apple-silicon';
  let gpuLabel: string;
  if (isApple) gpuLabel = cpuLabel && /apple/i.test(cpuLabel) ? `${cpuLabel} (unified)` : profile.shortName.split(' · ')[0] + ' (unified)';
  else if (profile.gpuCount > 0) {
    const total = profile.vramPerGpuGb * profile.gpuCount;
    gpuLabel = `${profile.shortName.replace(/\s*·\s*\d+\s*GB$/i, '')} · ${total} GB VRAM`;
  } else gpuLabel = igpuName ? `${igpuName} (integrated)` : 'No dedicated GPU';

  return {
    profile,
    summary: {
      osLabel: OS_LABELS[profile.os],
      cpuLabel,
      gpuLabel,
      ramLabel: `${profile.systemRamGb} GB`,
      backendLabel: BACKEND_LABELS[profile.backend],
    },
    rawLines,
  };
}

export function parseExactHardwareOutput(raw: string, fallbackOs: HostOS): HardwareProfile | null {
  return parseExactHardwareReceipt(raw, fallbackOs)?.profile ?? null;
}

function parseLegacyExactProfile(
  raw: string,
  fallbackOs: HostOS
): HardwareProfile | null {
  const text = raw.trim();
  if (!text) return null;

  // 1. macOS sysctl output: e.g. "Apple M3 Max\n68719476736"
  const appleChipMatch = text.match(/\b(Apple\s+)?(M[1-4])(?:\s+(Pro|Max|Ultra))?\b/i);
  const byteSizeMatch = text.match(/\b(\d{10,13})\b/);
  if (appleChipMatch) {
    const gen = appleChipMatch[2].toUpperCase();
    const tier = appleChipMatch[3]
      ? appleChipMatch[3].charAt(0).toUpperCase() + appleChipMatch[3].slice(1).toLowerCase()
      : '';
    const chipLabel = tier ? `Apple ${gen} ${tier}` : `Apple ${gen}`;
    const shortChip = tier ? `${gen} ${tier}` : gen;

    let ramGb: number | undefined;
    if (byteSizeMatch) {
      const bytes = Number(byteSizeMatch[1]);
      if (Number.isFinite(bytes) && bytes > 1024 ** 3) {
        ramGb = Math.round(bytes / 1024 ** 3);
      }
    }
    if (!ramGb) {
      const gbMatch = text.match(/\b(8|16|18|24|32|36|48|64|96|128|192|256|512)\s*gb\b/i);
      if (gbMatch) ramGb = Number(gbMatch[1]);
    }
    if (!ramGb) return null;

    const bw = getAppleBandwidthGBs(chipLabel);
    const slug = `${shortChip}-${ramGb}gb`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return {
      id: `exact-${slug}`,
      name: `${chipLabel} · ${ramGb} GB Unified`,
      shortName: `${shortChip} · ${ramGb} GB`,
      category: 'apple-silicon',
      os: 'macos',
      backend: 'metal',
      unifiedMemory: true,
      gpuCount: 1,
      vramPerGpuGb: 0,
      systemRamGb: ramGb,
      memoryBandwidthGBs: bw,
      notes: 'Exact specs parsed from your macOS system probe.',
    };
  }

  // Extract optional RAM:XXGB line from Linux free -g output
  const ramLineMatch = text.match(/RAM\s*:\s*(\d{1,4})\s*GB/i);
  const parsedRamGb = ramLineMatch ? Math.max(8, Number(ramLineMatch[1])) : undefined;

  // 2. nvidia-smi CSV output (supports 1 or multiple GPUs)
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const smiGpus: Array<{ name: string; vramGb: number }> = [];
  for (const line of lines) {
    const m = line.match(/^([^,]+),\s*(\d+(?:\.\d+)?)\s*(MiB|GiB|MB|GB)\b/i);
    if (!m) continue;
    const gpuName = m[1].trim();
    const val = Number(m[2]);
    const unit = m[3].toLowerCase();
    const vramGb =
      unit === 'mib' || unit === 'mb' ? Math.max(1, Math.round(val / 1024)) : Math.max(1, Math.round(val));
    smiGpus.push({ name: gpuName, vramGb });
  }

  if (smiGpus.length > 0) {
    const first = smiGpus[0];
    const count = smiGpus.length;
    const matchedSpec = GPU_CHIP_SPECS.find((s) => s.pattern.test(first.name));
    const singleBw = matchedSpec?.bandwidthGBs ?? (first.vramGb >= 24 ? 900 : first.vramGb >= 16 ? 550 : 360);
    const totalBw = count > 1 ? Math.round(singleBw * count * 0.88) : singleBw;
    const shortBase = matchedSpec
      ? matchedSpec.shortName.replace(/\s*·\s*\d+\s*GB$/i, '')
      : first.name.replace(/NVIDIA\s+GeForce\s+/i, '').trim();
    const totalVram = first.vramGb * count;
    const slug = `${count}x-${shortBase}-${totalVram}gb`.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    return {
      id: `exact-${slug}`,
      name:
        count > 1
          ? `${count}× ${first.name} · ${totalVram} GB VRAM`
          : `${first.name} · ${first.vramGb} GB VRAM`,
      shortName: count > 1 ? `${count}× ${shortBase} · ${totalVram} GB` : `${shortBase} · ${first.vramGb} GB`,
      category: count > 1 ? 'multi-gpu' : matchedSpec?.category ?? 'nvidia-consumer',
      os: fallbackOs === 'macos' ? 'linux' : fallbackOs,
      backend: 'cuda',
      unifiedMemory: false,
      gpuCount: count,
      vramPerGpuGb: first.vramGb,
      systemRamGb: parsedRamGb ?? (totalVram >= 48 ? 128 : totalVram >= 24 ? 64 : 32),
      memoryBandwidthGBs: totalBw,
      cpuRamBandwidthGBs: 60,
      notes: 'Exact specs parsed from nvidia-smi output.',
    };
  }

  // 3. Human shorthand strings: e.g. "2x RTX 3090", "RTX 4080 16GB", "AMD RX 7900 XTX 24GB"
  const multiMatch = text.match(/\b([2-8])\s*[x×]\s*/i);
  const count = multiMatch ? Number(multiMatch[1]) : 1;
  const matchedSpec = GPU_CHIP_SPECS.find((s) => s.pattern.test(text));
  if (matchedSpec) {
    const explicitVramMatch = text.match(/\b(\d{1,3})\s*GB\b/i);
    const vramPerGpu = explicitVramMatch ? Number(explicitVramMatch[1]) : matchedSpec.vramGb;
    const totalVram = vramPerGpu * count;
    const totalBw = count > 1 ? Math.round(matchedSpec.bandwidthGBs * count * 0.88) : matchedSpec.bandwidthGBs;
    const shortBase = matchedSpec.shortName.replace(/\s*·\s*\d+\s*GB$/i, '');
    const slug = `${count}x-${shortBase}-${totalVram}gb`.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    if (matchedSpec.unifiedMemory) {
      const unifiedRam = explicitVramMatch ? Number(explicitVramMatch[1]) : 128;
      return {
        id: `exact-${slug}`,
        name: `${matchedSpec.name.replace(/\d+\s*GB/, `${unifiedRam} GB`)}`,
        shortName: `${shortBase} · ${unifiedRam} GB`,
        category: matchedSpec.category,
        os: fallbackOs,
        backend: matchedSpec.backend,
        unifiedMemory: true,
        gpuCount: 1,
        vramPerGpuGb: 0,
        systemRamGb: unifiedRam,
        memoryBandwidthGBs: matchedSpec.bandwidthGBs,
        notes: 'Exact specs parsed from your pasted hardware details.',
      };
    }

    return {
      id: `exact-${slug}`,
      name:
        count > 1
          ? `${count}× ${matchedSpec.name.replace(/\s*·\s*\d+\s*GB.*$/i, '')} · ${totalVram} GB VRAM`
          : matchedSpec.name.includes(`${vramPerGpu} GB`)
          ? matchedSpec.name
          : `${shortBase} · ${vramPerGpu} GB VRAM`,
      shortName: count > 1 ? `${count}× ${shortBase} · ${totalVram} GB` : `${shortBase} · ${vramPerGpu} GB`,
      category: count > 1 ? 'multi-gpu' : matchedSpec.category,
      os: fallbackOs,
      backend: matchedSpec.backend,
      unifiedMemory: false,
      gpuCount: count,
      vramPerGpuGb: vramPerGpu,
      systemRamGb: parsedRamGb ?? (totalVram >= 48 ? 128 : totalVram >= 24 ? 64 : 32),
      memoryBandwidthGBs: totalBw,
      cpuRamBandwidthGBs: 60,
      notes: 'Exact specs parsed from your pasted hardware details.',
    };
  }

  // 4. Plain RAM-only string (e.g. "32GB RAM" or "RAM:64GB")
  const ramOnlyMatch = text.match(/\b(\d{1,3})\s*GB\s*(?:RAM|DDR\d|MEM)/i) || ramLineMatch;
  if (ramOnlyMatch) {
    const ramGb = Math.max(4, Number(ramOnlyMatch[1]));
    return {
      id: `exact-cpu-${ramGb}gb`,
      name: `CPU-Only System · ${ramGb} GB RAM`,
      shortName: `CPU · ${ramGb} GB`,
      category: 'cpu-only',
      os: fallbackOs,
      backend: 'cpu',
      unifiedMemory: false,
      gpuCount: 0,
      vramPerGpuGb: 0,
      systemRamGb: ramGb,
      memoryBandwidthGBs: ramGb >= 64 ? 75 : 45,
      cpuRamBandwidthGBs: ramGb >= 64 ? 75 : 45,
      notes: 'Exact RAM parsed from your system probe.',
    };
  }

  return null;
}

/**
 * Pure matching function exported for unit testing as well as runtime browser detection.
 */
export function matchDetectedSignals(signals: DetectionSignalsInput): HardwareDetectionResult {
  const gpuStr = `${signals.gpuVendor || ''} ${signals.gpuRenderer || ''}`.toLowerCase().trim();
  const cores = signals.hardwareConcurrency ?? 8;
  const mobile = isMobileFromHints({
    isMobile: signals.isMobile,
    userAgent: signals.userAgent,
    platform: signals.platformHint,
    maxTouchPoints: signals.maxTouchPoints,
    gpuStr,
  });

  const normalizedSignals: HardwareDetectionResult['signals'] = {
    gpuRenderer: signals.gpuRenderer,
    gpuVendor: signals.gpuVendor,
    webgpuAvailable: signals.webgpuAvailable,
    maxBufferSizeGb: signals.maxBufferSizeGb,
    deviceMemoryGb: signals.deviceMemoryGb,
    hardwareConcurrency: signals.hardwareConcurrency,
    os: signals.os,
    ...(mobile ? { isMobile: true } : {}),
    ...(signals.platformHint ? { platformHint: signals.platformHint } : {}),
    ...(signals.architectureHint ? { architectureHint: signals.architectureHint } : {}),
  };

  // 0. Mobile phone or tablet visitor — never misclassify iPhone/iPad as a MacBook
  if (mobile) {
    const profile = getPresetById('apple-m2-16gb') ?? DEFAULT_HARDWARE_PRESET;
    return {
      profile,
      confidence: 'low',
      certaintyMode: 'mobile-visitor',
      isMobileDevice: true,
      detectedFamily: 'mobile',
      quickHelpHint:
        'Pick the Mac, Windows PC, or Linux computer you plan to run local AI models on.',
      signals: normalizedSignals,
      explanation:
        "You're browsing on a phone or tablet. Pick the computer you'll actually run AI on below for exact model recommendations.",
      suggestedPresetIds: [
        'apple-m2-16gb',
        'apple-m3-max-64gb',
        'nvidia-rtx-3060-12gb',
        'nvidia-rtx-4090-24gb',
        'cpu-laptop-16gb',
      ],
    };
  }

  // 1. Exact known chip table (NVIDIA Laptop/Desktop/Pro, AMD, Intel Arc)
  const matchedSpec = GPU_CHIP_SPECS.find((spec) => spec.pattern.test(gpuStr));
  if (matchedSpec) {
    const profile = buildProfileFromChip(matchedSpec, signals.os);
    const certaintyMode: HardwareCertaintyMode = matchedSpec.needsVramConfirm
      ? 'needs-vram'
      : 'confirmed';
    const confidence: 'high' | 'medium' = matchedSpec.needsVramConfirm ? 'medium' : 'high';
    const suggestions =
      matchedSpec.family === 'amd'
        ? ['amd-rx-7900-xtx-24gb', 'amd-strix-halo-128gb', 'cpu-laptop-16gb']
        : matchedSpec.family === 'nvidia'
        ? [
            'nvidia-rtx-3060-12gb',
            'nvidia-rtx-4060ti-16gb',
            'nvidia-rtx-4090-24gb',
            'nvidia-rtx-5090-32gb',
            'nvidia-2x-3090-48gb',
          ]
        : ['nvidia-rtx-3060-12gb', 'amd-rx-7900-xtx-24gb', 'cpu-laptop-16gb'];

    return {
      profile,
      confidence,
      certaintyMode,
      isMobileDevice: false,
      detectedFamily: matchedSpec.family,
      quickHelpHint: gpuHelpHint(signals.os, matchedSpec.family),
      signals: normalizedSignals,
      explanation:
        certaintyMode === 'confirmed'
          ? `Detected ${signals.gpuRenderer || profile.name}. Matched ${profile.name} directly.`
          : `Detected ${signals.gpuRenderer || profile.name}, which ships in multiple VRAM sizes. Confirm your VRAM or run the 1-second exact check.`,
      suggestedPresetIds: suggestions,
    };
  }

  // 2. Generic NVIDIA string without an unambiguous chip number
  if (
    gpuStr.includes('nvidia') ||
    gpuStr.includes('geforce') ||
    gpuStr.includes('rtx')
  ) {
    const base = getPresetById('nvidia-rtx-4060ti-16gb') ?? DEFAULT_HARDWARE_PRESET;
    const profile: HardwareProfile = { ...base, os: signals.os };
    return {
      profile,
      confidence: 'medium',
      certaintyMode: 'needs-vram',
      isMobileDevice: false,
      detectedFamily: 'nvidia',
      quickHelpHint: gpuHelpHint(signals.os, 'nvidia'),
      signals: normalizedSignals,
      explanation: `Detected NVIDIA GPU (${signals.gpuRenderer || 'CUDA GPU'}), but your exact VRAM tier isn't exposed by the browser. Pick your VRAM below or paste exact probe output.`,
      suggestedPresetIds: [
        'nvidia-rtx-3060-12gb',
        'nvidia-rtx-4060ti-16gb',
        'nvidia-rtx-4090-24gb',
        'nvidia-rtx-5090-32gb',
        'nvidia-2x-3090-48gb',
      ],
    };
  }

  // 3. Generic AMD string without an unambiguous chip number
  if (
    gpuStr.includes('amd') ||
    gpuStr.includes('radeon') ||
    /rx\s*[679]\d{3}/.test(gpuStr)
  ) {
    const base = getPresetById('amd-rx-7900-xtx-24gb') ?? DEFAULT_HARDWARE_PRESET;
    const profile: HardwareProfile = { ...base, os: signals.os };
    return {
      profile,
      confidence: 'medium',
      certaintyMode: 'needs-vram',
      isMobileDevice: false,
      detectedFamily: 'amd',
      quickHelpHint: gpuHelpHint(signals.os, 'amd'),
      signals: normalizedSignals,
      explanation: `Detected AMD GPU (${signals.gpuRenderer || 'Radeon'}). Confirm your VRAM below for exact model fit.`,
      suggestedPresetIds: ['amd-rx-7900-xtx-24gb', 'amd-strix-halo-128gb', 'cpu-laptop-16gb'],
    };
  }

  // 4. Apple Silicon macOS (always needs-ram because browsers hide total unified memory)
  const isIntelMac = signals.os === 'macos' && gpuStr.includes('intel');
  const isSoftwareRenderer = isSoftwareOrMaskedRenderer(gpuStr);
  const isAppleGpu = gpuStr.includes('apple');
  const isAppleMacOS = signals.os === 'macos' && !isIntelMac && !isSoftwareRenderer;

  if (isAppleGpu || isAppleMacOS) {
    const appleExact = (signals.gpuRenderer || '').match(/\b(M[1-4])(?:\s+(Pro|Max|Ultra))?\b/i);
    let presetId = 'apple-m2-16gb';
    if (gpuStr.includes('ultra') || cores >= 20) {
      presetId = 'apple-m2-ultra-192gb';
    } else if (gpuStr.includes('max') || cores >= 14) {
      presetId = 'apple-m3-max-64gb';
    } else if (gpuStr.includes('pro') || cores >= 11) {
      presetId = 'apple-m4-pro-24gb';
    }

    const base = getPresetById(presetId) ?? DEFAULT_HARDWARE_PRESET;
    const profile: HardwareProfile = appleExact
      ? {
          ...base,
          os: 'macos',
          backend: 'metal',
          unifiedMemory: true,
          memoryBandwidthGBs: getAppleBandwidthGBs(appleExact[0]),
        }
      : { ...base, os: 'macos' };

    return {
      profile,
      confidence: 'medium',
      certaintyMode: 'needs-ram',
      isMobileDevice: false,
      detectedFamily: 'apple',
      quickHelpHint: gpuHelpHint('macos', 'apple'),
      signals: normalizedSignals,
      explanation: `Detected Apple Silicon (${signals.gpuRenderer || 'Apple GPU'}, ${cores} logical cores). Browsers hide total unified RAM for privacy, so tap your exact Mac memory or paste the 1-second Terminal check.`,
      suggestedPresetIds: [
        'apple-m1-8gb',
        'apple-m2-16gb',
        'apple-m4-pro-24gb',
        'apple-m3-pro-36gb',
        'apple-m4-pro-48gb',
        'apple-m3-max-64gb',
        'apple-m4-max-128gb',
      ],
    };
  }

  // 5. Fallback: CPU / Intel integrated GPU / headless / privacy-shielded browser
  const presetId = cores >= 16 ? 'cpu-workstation-64gb' : 'cpu-laptop-16gb';
  const base = getPresetById(presetId) ?? DEFAULT_HARDWARE_PRESET;
  const profile: HardwareProfile = { ...base, os: signals.os };
  return {
    profile,
    confidence: 'low',
    certaintyMode: 'needs-device',
    isMobileDevice: false,
    detectedFamily: 'cpu',
    quickHelpHint: gpuHelpHint(signals.os, 'cpu'),
    signals: normalizedSignals,
    explanation: signals.gpuRenderer
      ? `Detected integrated or virtualized graphics (${signals.gpuRenderer}). Pick your computer below or run the 1-second exact check.`
      : `Browser privacy settings hid GPU details (no WebGPU/WebGL renderer exposed). Pick your computer below or run the 1-second exact check.`,
    suggestedPresetIds: [
      'apple-m2-16gb',
      'apple-m3-max-64gb',
      'nvidia-rtx-3060-12gb',
      'nvidia-rtx-4090-24gb',
      'cpu-laptop-16gb',
    ],
  };
}

export async function detectBrowserHardware(): Promise<HardwareDetectionResult> {
  const uaData = await probeUserAgentData();
  const os = detectOS(uaData.platform);
  const webgl = probeWebGLRenderer();
  const webgpu = await probeWebGPU();

  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & {
          deviceMemory?: number;
          maxTouchPoints?: number;
        })
      : undefined;

  const deviceMemoryGb = typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : undefined;
  const hardwareConcurrency =
    typeof nav?.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined;
  const maxTouchPoints =
    typeof nav?.maxTouchPoints === 'number' ? nav.maxTouchPoints : undefined;
  const userAgent = typeof nav?.userAgent === 'string' ? nav.userAgent : undefined;
  const platformHint =
    uaData.platform || (typeof nav?.platform === 'string' ? nav.platform : undefined);

  const bestRenderer = pickBestRenderer(webgl.renderer, webgpu.renderer);
  const bestVendor = webgl.vendor || webgpu.vendor;

  return matchDetectedSignals({
    gpuRenderer: bestRenderer,
    gpuVendor: bestVendor,
    webgpuAvailable: webgpu.available,
    maxBufferSizeGb: webgpu.maxBufferSizeGb ?? webgpu.maxStorageBufferGb,
    deviceMemoryGb,
    hardwareConcurrency,
    os,
    isMobile: uaData.mobile,
    userAgent,
    maxTouchPoints,
    platformHint,
    architectureHint: uaData.architecture,
  });
}
