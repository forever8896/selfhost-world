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
  /** WebGPU adapter.limits.maxStorageBufferBindingSize in GB (optional, informational). */
  maxStorageBufferBindingSizeGb?: number;
  /** WebGPU adapter.info.vendor (e.g. "nvidia", "apple", "amd", "intel"). */
  webgpuAdapterVendor?: string;
  /** WebGPU adapter.info.architecture (e.g. "blackwell", "rdna-3", "metal-3"). */
  webgpuAdapterArchitecture?: string;
  /** navigator.userAgentData high-entropy bitness ("64" / "32"). */
  bitnessHint?: string;
}

/** Browser-side hardware signals (alias kept for readability at call sites). */
export type BrowserHardwareSignals = DetectionSignalsInput;

interface UserAgentDataHints {
  platform?: string;
  architecture?: string;
  bitness?: string;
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
  /** Default unified RAM assumed for the profile (GB). */
  unifiedRamGb?: number;
  /** Integrated / unified GPU whose shared RAM size the browser cannot see. */
  unifiedRamUnknown?: boolean;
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

type SpecExtras = Partial<
  Pick<GpuChipSpec, 'id' | 'needsVramConfirm' | 'unifiedRamUnknown' | 'unifiedMemory' | 'unifiedRamGb'>
>;

const MOBILE_GPU_SUFFIX = '(?:laptop|mobile|max-q|notebook)';

/** Matches "<model> ... Laptop" or "Laptop ... <model>" so laptop SKUs never fall through to desktop VRAM. */
function laptopPattern(model: string): RegExp {
  return new RegExp(
    `\\b${model}\\b.*\\b${MOBILE_GPU_SUFFIX}\\b|\\b${MOBILE_GPU_SUFFIX}\\b.*\\b${model}\\b`,
    'i'
  );
}

function chip(
  pattern: RegExp,
  name: string,
  shortName: string,
  vramGb: number,
  bandwidthGBs: number,
  category: HardwareProfile['category'],
  backend: HardwareBackend,
  family: DetectedHardwareFamily,
  extras: SpecExtras = {}
): GpuChipSpec {
  return { pattern, name, shortName, vramGb, bandwidthGBs, category, backend, family, ...extras };
}

const nv = (p: RegExp, name: string, short: string, vram: number, bw: number, extras?: SpecExtras) =>
  chip(p, name, short, vram, bw, 'nvidia-consumer', 'cuda', 'nvidia', extras);
const nvPro = (p: RegExp, name: string, short: string, vram: number, bw: number, extras?: SpecExtras) =>
  chip(p, name, short, vram, bw, 'nvidia-workstation', 'cuda', 'nvidia', extras);
const nvLaptop = (model: string, label: string, vram: number, bw: number) =>
  nv(laptopPattern(model), `NVIDIA GeForce RTX ${label} Laptop · ${vram} GB`, `RTX ${label}M · ${vram} GB`, vram, bw);
const amd = (p: RegExp, name: string, short: string, vram: number, bw: number, extras?: SpecExtras) =>
  chip(p, name, short, vram, bw, 'amd-rocm', 'rocm', 'amd', extras);
const amdApu = (p: RegExp, name: string, short: string, bw: number) =>
  chip(p, name, short, 0, bw, 'custom', 'vulkan', 'amd', { unifiedMemory: true, unifiedRamGb: 32, unifiedRamUnknown: true });
const arc = (p: RegExp, name: string, short: string, vram: number, bw: number) =>
  chip(p, name, short, vram, bw, 'custom', 'vulkan', 'unknown');
const arcIgpu = (p: RegExp, name: string, short: string, bw: number, ramGb = 32) =>
  chip(p, name, short, 0, bw, 'custom', 'vulkan', 'unknown', { unifiedMemory: true, unifiedRamGb: ramGb, unifiedRamUnknown: true });

// ORDER MATTERS: laptop SKUs precede desktop ones ("RTX 4090 Laptop" must never match the 24 GB desktop 4090),
// and suffixed SKUs (Ti Super, Ti, Super, XT, XTX, GRE) precede their bare model numbers.
const GPU_CHIP_SPECS: GpuChipSpec[] = [
  // ── NVIDIA GeForce Laptop / Mobile (Blackwell, Ada, Ampere) ──
  nvLaptop('5090', '5090', 24, 896),
  nvLaptop('5080', '5080', 16, 896),
  nvLaptop('5070\\s*ti', '5070 Ti', 12, 672),
  nvLaptop('5070', '5070', 8, 384),
  nvLaptop('5060', '5060', 8, 384),
  nvLaptop('5050', '5050', 8, 384),
  nvLaptop('4090', '4090', 16, 576),
  nvLaptop('4080', '4080', 12, 432),
  nvLaptop('4070', '4070', 8, 256),
  nvLaptop('4060', '4060', 8, 256),
  nvLaptop('4050', '4050', 6, 192),
  nvLaptop('3080\\s*ti', '3080 Ti', 16, 512),
  nv(laptopPattern('3080'), 'NVIDIA GeForce RTX 3080 Laptop (8/16 GB)', 'RTX 3080M', 16, 448, { needsVramConfirm: true }),
  nvLaptop('3070\\s*ti', '3070 Ti', 8, 448),
  nvLaptop('3070', '3070', 8, 448),
  nvLaptop('3060', '3060', 6, 336),
  nvLaptop('3050\\s*ti', '3050 Ti', 4, 192),
  nvLaptop('3050', '3050', 4, 192),

  // ── NVIDIA Workstation (Blackwell, Ada, Ampere, Turing) ──
  nvPro(/rtx\s*pro\s*6000|6000\s*blackwell/i, 'NVIDIA RTX PRO 6000 Blackwell · 96 GB', 'RTX PRO 6000 · 96 GB', 96, 1792),
  nvPro(/rtx\s*pro\s*5000|5000\s*blackwell/i, 'NVIDIA RTX PRO 5000 Blackwell · 48 GB', 'RTX PRO 5000 · 48 GB', 48, 1344),
  nvPro(/rtx\s*pro\s*4500|4500\s*blackwell/i, 'NVIDIA RTX PRO 4500 Blackwell · 32 GB', 'RTX PRO 4500 · 32 GB', 32, 896),
  nvPro(/rtx\s*pro\s*4000|4000\s*blackwell/i, 'NVIDIA RTX PRO 4000 Blackwell · 24 GB', 'RTX PRO 4000 · 24 GB', 24, 672),
  nvPro(/6000\s*ada/i, 'NVIDIA RTX 6000 Ada · 48 GB VRAM', 'RTX 6000 Ada · 48 GB', 48, 960, { id: 'nvidia-rtx-6000-ada-48gb' }),
  nvPro(/5000\s*ada/i, 'NVIDIA RTX 5000 Ada · 32 GB', 'RTX 5000 Ada · 32 GB', 32, 576),
  nvPro(/4500\s*ada/i, 'NVIDIA RTX 4500 Ada · 24 GB', 'RTX 4500 Ada · 24 GB', 24, 432),
  nvPro(/4000\s*sff\s*ada/i, 'NVIDIA RTX 4000 SFF Ada · 20 GB', 'RTX 4000 SFF · 20 GB', 20, 280),
  nvPro(/4000\s*ada/i, 'NVIDIA RTX 4000 Ada · 20 GB', 'RTX 4000 Ada · 20 GB', 20, 360),
  nvPro(/2000\s*ada/i, 'NVIDIA RTX 2000 Ada · 16 GB', 'RTX 2000 Ada · 16 GB', 16, 224),
  nvPro(/\ba6000\b/i, 'NVIDIA RTX A6000 · 48 GB', 'RTX A6000 · 48 GB', 48, 768),
  nvPro(/\ba5500\b/i, 'NVIDIA RTX A5500 · 24 GB', 'RTX A5500 · 24 GB', 24, 768),
  nvPro(/\ba5000\b/i, 'NVIDIA RTX A5000 · 24 GB', 'RTX A5000 · 24 GB', 24, 768),
  nvPro(/\ba4500\b/i, 'NVIDIA RTX A4500 · 20 GB', 'RTX A4500 · 20 GB', 20, 640),
  nvPro(/\ba4000\b/i, 'NVIDIA RTX A4000 · 16 GB', 'RTX A4000 · 16 GB', 16, 448),
  nvPro(/\ba2000\b/i, 'NVIDIA RTX A2000 (6/12 GB)', 'RTX A2000', 12, 288, { needsVramConfirm: true }),
  nvPro(/quadro\s*rtx\s*8000/i, 'NVIDIA Quadro RTX 8000 · 48 GB', 'Quadro RTX 8000 · 48 GB', 48, 672),
  nvPro(/quadro\s*rtx\s*6000/i, 'NVIDIA Quadro RTX 6000 · 24 GB', 'Quadro RTX 6000 · 24 GB', 24, 672),

  // ── NVIDIA Datacenter (Blackwell, Hopper, Ada, Ampere, Turing, Volta) ──
  nvPro(/\bb200\b/i, 'NVIDIA B200 · 180 GB HBM3e', 'B200 · 180 GB', 180, 8000),
  nvPro(/\bh200\b/i, 'NVIDIA H200 · 141 GB HBM3e', 'H200 · 141 GB', 141, 4800),
  nvPro(/\bh100\b/i, 'NVIDIA H100 · 80 GB HBM3', 'H100 · 80 GB', 80, 3350, { id: 'nvidia-h100-80gb' }),
  nvPro(/\ba100\b.*\b80\s*gb\b/i, 'NVIDIA A100 · 80 GB HBM2e', 'A100 · 80 GB', 80, 2039),
  nvPro(/\ba100\b/i, 'NVIDIA A100 (40/80 GB)', 'A100', 40, 1555, { needsVramConfirm: true }),
  nvPro(/\bl40s\b/i, 'NVIDIA L40S · 48 GB', 'L40S · 48 GB', 48, 864),
  nvPro(/\bl40\b/i, 'NVIDIA L40 · 48 GB', 'L40 · 48 GB', 48, 864),
  nvPro(/\bl4\b/i, 'NVIDIA L4 · 24 GB', 'L4 · 24 GB', 24, 300),
  nvPro(/\ba40\b/i, 'NVIDIA A40 · 48 GB', 'A40 · 48 GB', 48, 696),
  nvPro(/nvidia\s*a10\b|\ba10g\b/i, 'NVIDIA A10 · 24 GB', 'A10 · 24 GB', 24, 600),
  nvPro(/\b(?:tesla|nvidia)\s+t4\b/i, 'NVIDIA T4 · 16 GB', 'T4 · 16 GB', 16, 320),
  nvPro(/\bv100\b/i, 'NVIDIA V100 (16/32 GB)', 'V100', 32, 900, { needsVramConfirm: true }),

  // ── NVIDIA GeForce RTX 50-series (Blackwell) ──
  nv(/\b5090\b/i, 'NVIDIA RTX 5090 · 32 GB VRAM', 'RTX 5090 · 32 GB', 32, 1792, { id: 'nvidia-rtx-5090-32gb' }),
  nv(/\b5080\b/i, 'NVIDIA GeForce RTX 5080 · 16 GB', 'RTX 5080 · 16 GB', 16, 960),
  nv(/\b5070\s*ti\b/i, 'NVIDIA GeForce RTX 5070 Ti · 16 GB', 'RTX 5070 Ti · 16 GB', 16, 896),
  nv(/\b5070\b/i, 'NVIDIA GeForce RTX 5070 · 12 GB', 'RTX 5070 · 12 GB', 12, 672),
  nv(/\b5060\s*ti\b.*\b16\s*gb\b/i, 'NVIDIA GeForce RTX 5060 Ti · 16 GB', 'RTX 5060 Ti · 16 GB', 16, 448),
  nv(/\b5060\s*ti\b.*\b8\s*gb\b/i, 'NVIDIA GeForce RTX 5060 Ti · 8 GB', 'RTX 5060 Ti · 8 GB', 8, 448),
  nv(/\b5060\s*ti\b/i, 'NVIDIA GeForce RTX 5060 Ti (8/16 GB)', 'RTX 5060 Ti', 16, 448, { needsVramConfirm: true }),
  nv(/\b5060\b/i, 'NVIDIA GeForce RTX 5060 · 8 GB', 'RTX 5060 · 8 GB', 8, 448),
  nv(/\b5050\b/i, 'NVIDIA GeForce RTX 5050 · 8 GB', 'RTX 5050 · 8 GB', 8, 320),

  // ── NVIDIA GeForce RTX 40-series (Ada Lovelace) ──
  nv(/\b4090\b/i, 'NVIDIA RTX 4090 · 24 GB VRAM', 'RTX 4090 · 24 GB', 24, 1008, { id: 'nvidia-rtx-4090-24gb' }),
  nv(/\b4080\s*super\b/i, 'NVIDIA GeForce RTX 4080 Super · 16 GB', 'RTX 4080S · 16 GB', 16, 736),
  nv(/\b4080\b/i, 'NVIDIA GeForce RTX 4080 · 16 GB', 'RTX 4080 · 16 GB', 16, 717),
  nv(/\b4070\s*ti\s*super\b/i, 'NVIDIA GeForce RTX 4070 Ti Super · 16 GB', 'RTX 4070 TiS · 16 GB', 16, 672),
  nv(/\b4070\s*ti\b/i, 'NVIDIA GeForce RTX 4070 Ti · 12 GB', 'RTX 4070 Ti · 12 GB', 12, 504),
  nv(/\b4070\s*super\b/i, 'NVIDIA GeForce RTX 4070 Super · 12 GB', 'RTX 4070S · 12 GB', 12, 504),
  nv(/\b4070\b/i, 'NVIDIA GeForce RTX 4070 · 12 GB', 'RTX 4070 · 12 GB', 12, 504),
  nv(/\b4060\s*ti\b.*\b16\s*gb\b/i, 'NVIDIA GeForce RTX 4060 Ti · 16 GB', 'RTX 4060 Ti · 16 GB', 16, 288),
  nv(/\b4060\s*ti\b.*\b8\s*gb\b/i, 'NVIDIA GeForce RTX 4060 Ti · 8 GB', 'RTX 4060 Ti · 8 GB', 8, 288),
  nv(/\b4060\s*ti\b/i, 'NVIDIA GeForce RTX 4060 Ti (8/16 GB)', 'RTX 4060 Ti', 16, 288, { needsVramConfirm: true }),
  nv(/\b4060\b/i, 'NVIDIA GeForce RTX 4060 · 8 GB', 'RTX 4060 · 8 GB', 8, 272),

  // ── NVIDIA GeForce RTX 30-series (Ampere) ──
  nv(/\b3090\s*ti\b/i, 'NVIDIA GeForce RTX 3090 Ti · 24 GB', 'RTX 3090 Ti · 24 GB', 24, 1008),
  nv(/\b3090\b/i, 'NVIDIA RTX 3090 · 24 GB VRAM', 'RTX 3090 · 24 GB', 24, 936, { id: 'nvidia-rtx-3090-24gb' }),
  nv(/\b3080\s*ti\b/i, 'NVIDIA GeForce RTX 3080 Ti · 12 GB', 'RTX 3080 Ti · 12 GB', 12, 912),
  nv(/\b3080\b.*\b12\s*gb\b/i, 'NVIDIA GeForce RTX 3080 · 12 GB', 'RTX 3080 · 12 GB', 12, 912),
  nv(/\b3080\b/i, 'NVIDIA GeForce RTX 3080 (10/12 GB)', 'RTX 3080', 10, 760, { needsVramConfirm: true }),
  nv(/\b3070\s*ti\b/i, 'NVIDIA GeForce RTX 3070 Ti · 8 GB', 'RTX 3070 Ti · 8 GB', 8, 608),
  nv(/\b3070\b/i, 'NVIDIA GeForce RTX 3070 · 8 GB', 'RTX 3070 · 8 GB', 8, 448),
  nv(/\b3060\s*ti\b/i, 'NVIDIA GeForce RTX 3060 Ti · 8 GB', 'RTX 3060 Ti · 8 GB', 8, 448),
  nv(/\b3060\b/i, 'NVIDIA RTX 3060 · 12 GB VRAM', 'RTX 3060 · 12 GB', 12, 360, { id: 'nvidia-rtx-3060-12gb' }),
  nv(/\b3050\b/i, 'NVIDIA GeForce RTX 3050 · 8 GB', 'RTX 3050 · 8 GB', 8, 224),

  // ── NVIDIA GeForce RTX 20-series (Turing) & GTX 16/10-series ──
  nv(/\b2080\s*ti\b/i, 'NVIDIA GeForce RTX 2080 Ti · 11 GB', 'RTX 2080 Ti · 11 GB', 11, 616),
  nv(/\b2080\s*super\b/i, 'NVIDIA GeForce RTX 2080 Super · 8 GB', 'RTX 2080S · 8 GB', 8, 496),
  nv(/\b2080\b/i, 'NVIDIA GeForce RTX 2080 · 8 GB', 'RTX 2080 · 8 GB', 8, 448),
  nv(/\b2070\s*super\b/i, 'NVIDIA GeForce RTX 2070 Super · 8 GB', 'RTX 2070S · 8 GB', 8, 448),
  nv(/\b2070\b/i, 'NVIDIA GeForce RTX 2070 · 8 GB', 'RTX 2070 · 8 GB', 8, 448),
  nv(/\b2060\s*super\b/i, 'NVIDIA GeForce RTX 2060 Super · 8 GB', 'RTX 2060S · 8 GB', 8, 448),
  nv(/\b2060\b/i, 'NVIDIA GeForce RTX 2060 · 6 GB', 'RTX 2060 · 6 GB', 6, 336),
  nv(/\b1660\s*super\b/i, 'NVIDIA GeForce GTX 1660 Super · 6 GB', 'GTX 1660S · 6 GB', 6, 336),
  nv(/\b1660\s*ti\b/i, 'NVIDIA GeForce GTX 1660 Ti · 6 GB', 'GTX 1660 Ti · 6 GB', 6, 288),
  nv(/\b1660\b/i, 'NVIDIA GeForce GTX 1660 · 6 GB', 'GTX 1660 · 6 GB', 6, 192),
  nv(/\b1650\b/i, 'NVIDIA GeForce GTX 1650 · 4 GB', 'GTX 1650 · 4 GB', 4, 128),
  nv(/\b1080\s*ti\b/i, 'NVIDIA GeForce GTX 1080 Ti · 11 GB', 'GTX 1080 Ti · 11 GB', 11, 484),
  nv(/\bgtx\s*1080\b/i, 'NVIDIA GeForce GTX 1080 · 8 GB', 'GTX 1080 · 8 GB', 8, 320),
  nv(/\bgtx\s*1070\b/i, 'NVIDIA GeForce GTX 1070 · 8 GB', 'GTX 1070 · 8 GB', 8, 256),
  nv(/\bgtx\s*1060\b/i, 'NVIDIA GeForce GTX 1060 · 6 GB', 'GTX 1060 · 6 GB', 6, 192),

  // ── AMD Strix Halo / Ryzen AI Max (unified LPDDR5X-8000, 256-bit) ──
  chip(/8060s|strix\s*halo|ryzen\s*ai\s*max/i, 'AMD Ryzen AI Max+ 395 (Strix Halo) · 128 GB Unified', 'Strix Halo · 128 GB', 0, 256, 'amd-rocm', 'rocm', 'amd', { id: 'amd-strix-halo-128gb', unifiedMemory: true, unifiedRamGb: 128 }),
  chip(/\b8050s\b/i, 'AMD Radeon 8050S (Ryzen AI Max 385) · Unified', 'Radeon 8050S', 0, 256, 'amd-rocm', 'rocm', 'amd', { unifiedMemory: true, unifiedRamGb: 64, unifiedRamUnknown: true }),
  chip(/\b8040s\b/i, 'AMD Radeon 8040S (Ryzen AI Max 380) · Unified', 'Radeon 8040S', 0, 256, 'amd-rocm', 'rocm', 'amd', { unifiedMemory: true, unifiedRamGb: 32, unifiedRamUnknown: true }),

  // ── AMD Instinct & Radeon PRO ──
  amd(/\bmi325x\b/i, 'AMD Instinct MI325X · 256 GB HBM3e', 'MI325X · 256 GB', 256, 6000),
  amd(/\bmi300x\b/i, 'AMD Instinct MI300X · 192 GB HBM3', 'MI300X · 192 GB', 192, 5300),
  amd(/\bmi250x?\b/i, 'AMD Instinct MI250X · 128 GB HBM2e', 'MI250X · 128 GB', 128, 3277),
  amd(/\bmi210\b/i, 'AMD Instinct MI210 · 64 GB HBM2e', 'MI210 · 64 GB', 64, 1638),
  amd(/\bw7900\b/i, 'AMD Radeon PRO W7900 · 48 GB', 'PRO W7900 · 48 GB', 48, 864),
  amd(/\bw7800\b/i, 'AMD Radeon PRO W7800 · 32 GB', 'PRO W7800 · 32 GB', 32, 576),
  amd(/\bw7700\b/i, 'AMD Radeon PRO W7700 · 16 GB', 'PRO W7700 · 16 GB', 16, 576),
  amd(/\bw6800\b/i, 'AMD Radeon PRO W6800 · 32 GB', 'PRO W6800 · 32 GB', 32, 512),

  // ── AMD Radeon RX 9000 (RDNA 4), 7000 (RDNA 3), 6000 (RDNA 2) ──
  amd(/\b9070\s*xt\b/i, 'AMD Radeon RX 9070 XT · 16 GB', 'RX 9070 XT · 16 GB', 16, 640),
  amd(/\b9070\s*gre\b/i, 'AMD Radeon RX 9070 GRE · 12 GB', 'RX 9070 GRE · 12 GB', 12, 432),
  amd(/\b9070\b/i, 'AMD Radeon RX 9070 · 16 GB', 'RX 9070 · 16 GB', 16, 640),
  amd(/\b9060\s*xt\b/i, 'AMD Radeon RX 9060 XT (8/16 GB)', 'RX 9060 XT', 16, 320, { needsVramConfirm: true }),
  amd(/\b7900\s*xtx\b/i, 'AMD Radeon RX 7900 XTX · 24 GB (ROCm)', 'RX 7900 XTX · 24 GB', 24, 960, { id: 'amd-rx-7900-xtx-24gb' }),
  amd(/\b7900\s*xt\b/i, 'AMD Radeon RX 7900 XT · 20 GB', 'RX 7900 XT · 20 GB', 20, 800),
  amd(/\b7900\s*gre\b/i, 'AMD Radeon RX 7900 GRE · 16 GB', 'RX 7900 GRE · 16 GB', 16, 576),
  amd(/\b7800\s*xt\b/i, 'AMD Radeon RX 7800 XT · 16 GB', 'RX 7800 XT · 16 GB', 16, 624),
  amd(/\b7700\s*xt\b/i, 'AMD Radeon RX 7700 XT · 12 GB', 'RX 7700 XT · 12 GB', 12, 432),
  amd(/\b7600\s*xt\b/i, 'AMD Radeon RX 7600 XT · 16 GB', 'RX 7600 XT · 16 GB', 16, 288),
  amd(/\b7600\b/i, 'AMD Radeon RX 7600 · 8 GB', 'RX 7600 · 8 GB', 8, 288),
  amd(/\b6950\s*xt\b/i, 'AMD Radeon RX 6950 XT · 16 GB', 'RX 6950 XT · 16 GB', 16, 576),
  amd(/\b6900\s*xt\b/i, 'AMD Radeon RX 6900 XT · 16 GB', 'RX 6900 XT · 16 GB', 16, 512),
  amd(/\b6800\s*xt\b/i, 'AMD Radeon RX 6800 XT · 16 GB', 'RX 6800 XT · 16 GB', 16, 512),
  amd(/\b6800\b/i, 'AMD Radeon RX 6800 · 16 GB', 'RX 6800 · 16 GB', 16, 512),
  amd(/\b6750\s*xt\b/i, 'AMD Radeon RX 6750 XT · 12 GB', 'RX 6750 XT · 12 GB', 12, 432),
  amd(/\b6700\s*xt\b/i, 'AMD Radeon RX 6700 XT · 12 GB', 'RX 6700 XT · 12 GB', 12, 384),
  amd(/\b6700\b/i, 'AMD Radeon RX 6700 · 10 GB', 'RX 6700 · 10 GB', 10, 320),
  amd(/\b6650\s*xt\b/i, 'AMD Radeon RX 6650 XT · 8 GB', 'RX 6650 XT · 8 GB', 8, 280),
  amd(/\b6600\s*xt\b/i, 'AMD Radeon RX 6600 XT · 8 GB', 'RX 6600 XT · 8 GB', 8, 256),
  amd(/\b6600\b/i, 'AMD Radeon RX 6600 · 8 GB', 'RX 6600 · 8 GB', 8, 224),
  amd(/\b6500\s*xt\b/i, 'AMD Radeon RX 6500 XT · 4 GB', 'RX 6500 XT · 4 GB', 4, 144),
  // ── Intel Mac discrete AMD Radeon Pro (Metal) ──
  chip(/radeon\s*pro\s*5600m/i, 'AMD Radeon Pro 5600M · 8 GB HBM2', 'Radeon Pro 5600M · 8 GB', 8, 394, 'amd-rocm', 'metal', 'amd'),
  chip(/radeon\s*pro\s*5700(?:\s*xt)?\b/i, 'AMD Radeon Pro 5700 · 8 GB', 'Radeon Pro 5700 · 8 GB', 8, 448, 'amd-rocm', 'metal', 'amd'),
  chip(/radeon\s*pro\s*5500m/i, 'AMD Radeon Pro 5500M · 4 GB', 'Radeon Pro 5500M · 4 GB', 4, 192, 'amd-rocm', 'metal', 'amd'),
  chip(/radeon\s*pro\s*5300m?/i, 'AMD Radeon Pro 5300M · 4 GB', 'Radeon Pro 5300M · 4 GB', 4, 192, 'amd-rocm', 'metal', 'amd'),
  chip(/radeon\s*pro\s*vega\s*(?:20|16)|radeon\s*pro\s*560x?|radeon\s*pro\s*555x?/i, 'AMD Radeon Pro Vega / 5xx · 4 GB', 'Radeon Pro Vega · 4 GB', 4, 224, 'amd-rocm', 'metal', 'amd'),
  amd(/radeon\s*vii\b/i, 'AMD Radeon VII · 16 GB HBM2', 'Radeon VII · 16 GB', 16, 1024),

  // ── AMD Ryzen APU integrated graphics (shared system RAM; size hidden by browsers) ──
  amdApu(/\b890m\b/i, 'AMD Radeon 890M (Strix Point, integrated)', 'Radeon 890M', 120),
  amdApu(/\b880m\b/i, 'AMD Radeon 880M (Strix Point, integrated)', 'Radeon 880M', 120),
  amdApu(/\b780m\b/i, 'AMD Radeon 780M (Phoenix/Hawk Point, integrated)', 'Radeon 780M', 100),
  amdApu(/\b760m\b/i, 'AMD Radeon 760M (Phoenix, integrated)', 'Radeon 760M', 100),
  amdApu(/\b740m\b/i, 'AMD Radeon 740M (Phoenix, integrated)', 'Radeon 740M', 80),
  amdApu(/\b680m\b/i, 'AMD Radeon 680M (Rembrandt, integrated)', 'Radeon 680M', 100),
  amdApu(/\b660m\b/i, 'AMD Radeon 660M (Rembrandt, integrated)', 'Radeon 660M', 80),

  // ── Intel Arc discrete (Battlemage, Alchemist) — Vulkan / SYCL ──
  arc(/\barc\b.*\bb60\b|\bpro\s*b60\b/i, 'Intel Arc Pro B60 · 24 GB', 'Arc Pro B60 · 24 GB', 24, 456),
  arc(/\barc\b.*\bb50\b|\bpro\s*b50\b/i, 'Intel Arc Pro B50 · 16 GB', 'Arc Pro B50 · 16 GB', 16, 224),
  arc(/\bb580\b/i, 'Intel Arc B580 · 12 GB', 'Arc B580 · 12 GB', 12, 456),
  arc(/\bb570\b/i, 'Intel Arc B570 · 10 GB', 'Arc B570 · 10 GB', 10, 380),
  arc(/\ba770\b/i, 'Intel Arc A770 · 16 GB', 'Arc A770 · 16 GB', 16, 560),
  arc(/\ba750\b/i, 'Intel Arc A750 · 8 GB', 'Arc A750 · 8 GB', 8, 512),
  arc(/\ba580\b/i, 'Intel Arc A580 · 8 GB', 'Arc A580 · 8 GB', 8, 512),
  arc(/\ba380\b/i, 'Intel Arc A380 · 6 GB', 'Arc A380 · 6 GB', 6, 186),
  arc(/\ba310\b/i, 'Intel Arc A310 · 4 GB', 'Arc A310 · 4 GB', 4, 124),

  // ── Intel Arc integrated (Lunar Lake, Arrow Lake, Meteor Lake) ──
  arcIgpu(/\b140v\b/i, 'Intel Arc 140V (Lunar Lake, integrated)', 'Arc 140V', 136),
  arcIgpu(/\b130v\b/i, 'Intel Arc 130V (Lunar Lake, integrated)', 'Arc 130V', 136, 16),
  arcIgpu(/\b140t\b/i, 'Intel Arc 140T (Arrow Lake-H, integrated)', 'Arc 140T', 120),
  arcIgpu(/\barc\b(?:\(tm\))?\s+graphics\b/i, 'Intel Arc Graphics (Meteor Lake, integrated)', 'Arc iGPU', 120, 16),
];

interface AppleChipSpec {
  label: string;
  bandwidthGBs: number;
  /** Unified memory configurations Apple shipped for this chip (GB). */
  ramOptionsGb: number[];
  /** Closest built-in preset to start from while unified RAM is unconfirmed. */
  presetId: string;
}

/**
 * Apple Silicon unified-memory bandwidth (full-bin chips) and shipped RAM configurations.
 * Browsers never expose total unified RAM, so these drive bandwidth plus an honest
 * "ships with X / Y GB" prompt instead of a guess.
 */
const APPLE_CHIP_SPECS: AppleChipSpec[] = [
  { label: 'M1', bandwidthGBs: 68, ramOptionsGb: [8, 16], presetId: 'apple-m1-8gb' },
  { label: 'M1 Pro', bandwidthGBs: 200, ramOptionsGb: [16, 32], presetId: 'apple-m4-pro-24gb' },
  { label: 'M1 Max', bandwidthGBs: 400, ramOptionsGb: [32, 64], presetId: 'apple-m3-max-64gb' },
  { label: 'M1 Ultra', bandwidthGBs: 800, ramOptionsGb: [64, 128], presetId: 'apple-m2-ultra-192gb' },
  { label: 'M2', bandwidthGBs: 100, ramOptionsGb: [8, 16, 24], presetId: 'apple-m2-16gb' },
  { label: 'M2 Pro', bandwidthGBs: 200, ramOptionsGb: [16, 32], presetId: 'apple-m4-pro-24gb' },
  { label: 'M2 Max', bandwidthGBs: 400, ramOptionsGb: [32, 64, 96], presetId: 'apple-m3-max-64gb' },
  { label: 'M2 Ultra', bandwidthGBs: 800, ramOptionsGb: [64, 128, 192], presetId: 'apple-m2-ultra-192gb' },
  { label: 'M3', bandwidthGBs: 100, ramOptionsGb: [8, 16, 24], presetId: 'apple-m2-16gb' },
  { label: 'M3 Pro', bandwidthGBs: 150, ramOptionsGb: [18, 36], presetId: 'apple-m3-pro-36gb' },
  { label: 'M3 Max', bandwidthGBs: 400, ramOptionsGb: [36, 48, 64, 96, 128], presetId: 'apple-m3-max-64gb' },
  { label: 'M3 Ultra', bandwidthGBs: 819, ramOptionsGb: [96, 256, 512], presetId: 'apple-m3-ultra-512gb' },
  { label: 'M4', bandwidthGBs: 120, ramOptionsGb: [16, 24, 32], presetId: 'apple-m2-16gb' },
  { label: 'M4 Pro', bandwidthGBs: 273, ramOptionsGb: [24, 48, 64], presetId: 'apple-m4-pro-24gb' },
  { label: 'M4 Max', bandwidthGBs: 546, ramOptionsGb: [36, 48, 64, 128], presetId: 'apple-m4-max-128gb' },
  { label: 'M5', bandwidthGBs: 153, ramOptionsGb: [16, 24, 32], presetId: 'apple-m2-16gb' },
];

const APPLE_CHIP_PATTERN = /\b(M[1-5])(?:\s+(Pro|Max|Ultra))?\b/i;

/** Looks up an Apple Silicon chip (e.g. "ANGLE Metal Renderer: Apple M3 Pro") in the bandwidth table. */
export function lookupAppleChip(label: string): AppleChipSpec | undefined {
  const m = label.match(APPLE_CHIP_PATTERN);
  if (!m) return undefined;
  const gen = m[1].toUpperCase();
  const tier = m[2] ? m[2].charAt(0).toUpperCase() + m[2].slice(1).toLowerCase() : '';
  const key = tier ? `${gen} ${tier}` : gen;
  return APPLE_CHIP_SPECS.find((spec) => spec.label === key);
}

export interface KnownGpuEntry {
  name: string;
  vramGb: number;
  bandwidthGBs: number;
  family: DetectedHardwareFamily;
  unifiedMemory: boolean;
}

/** Flat view of every GPU / SoC the matcher knows (discrete, integrated and Apple Silicon). */
export function getKnownGpuDatabase(): KnownGpuEntry[] {
  return [
    ...GPU_CHIP_SPECS.map((spec) => ({
      name: spec.name,
      vramGb: spec.vramGb,
      bandwidthGBs: spec.bandwidthGBs,
      family: spec.family,
      unifiedMemory: Boolean(spec.unifiedMemory),
    })),
    ...APPLE_CHIP_SPECS.map((spec) => ({
      name: `Apple ${spec.label} · ${spec.ramOptionsGb.join('/')} GB Unified`,
      vramGb: 0,
      bandwidthGBs: spec.bandwidthGBs,
      family: 'apple' as DetectedHardwareFamily,
      unifiedMemory: true,
    })),
  ];
}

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
    systemRamGb: spec.unifiedMemory ? spec.unifiedRamGb ?? 128 : systemRamGb,
    memoryBandwidthGBs: spec.bandwidthGBs,
    cpuRamBandwidthGBs: spec.unifiedMemory ? undefined : 55,
    notes: spec.unifiedRamUnknown
      ? `Detected ${spec.name} from the browser GPU string. Shared system RAM is hidden by the browser; confirm it with the 1-second exact check.`
      : `Detected directly from browser GPU string (${spec.name}).`,
  };
}

function getAppleBandwidthGBs(modelLabel: string): number {
  const spec = lookupAppleChip(modelLabel);
  if (spec) return spec.bandwidthGBs;
  return /ultra/i.test(modelLabel) ? 800 : 68;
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
        bitness?: string;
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
      const highEntropy = await uaData.getHighEntropyValues(['platform', 'architecture', 'bitness']);
      if (highEntropy?.platform) hints.platform = String(highEntropy.platform);
      if (highEntropy?.architecture) hints.architecture = String(highEntropy.architecture);
      if (highEntropy?.bitness) hints.bitness = String(highEntropy.bitness);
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
  adapterVendor?: string;
  adapterArchitecture?: string;
}

function bytesToGb(bytes: unknown): number | undefined {
  return typeof bytes === 'number' && Number.isFinite(bytes) && bytes > 0
    ? Math.round((bytes / 1024 ** 3) * 10) / 10
    : undefined;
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

    // Prefer the synchronous adapter.info (Chrome 127+, Safari 26+); fall back to the legacy
    // async requestAdapterInfo() only when the sync attribute is missing or empty.
    let info = adapter.info || {};
    const syncInfoEmpty = !info.vendor && !info.architecture && !info.device && !info.description;
    if (syncInfoEmpty && typeof adapter.requestAdapterInfo === 'function') {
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

    return {
      available: true,
      renderer: desc || undefined,
      vendor: info.vendor || undefined,
      maxBufferSizeGb: bytesToGb(adapter.limits?.maxBufferSize),
      maxStorageBufferGb: bytesToGb(adapter.limits?.maxStorageBufferBindingSize),
      adapterVendor: info.vendor || undefined,
      adapterArchitecture: info.architecture || undefined,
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
        'out=$(printf "OS:macOS\\nCHIP:%s\\nRAM:%sGB\\nGPU:%s\\n" "$(sysctl -n machdep.cpu.brand_string)" "$(( $(sysctl -n hw.memsize) / 1073741824 ))" "$(system_profiler SPDisplaysDataType 2>/dev/null | awk -F\': \' \'/Chipset Model/{printf "%s;",$2}\')"); echo "$out"; echo "$out" | pbcopy',
    };
  }
  if (os === 'windows') {
    return {
      label: 'Windows PowerShell (1 second)',
      command:
        '$g = (nvidia-smi --query-gpu=name,memory.total --format=csv,noheader 2>$null); if (-not $g) { $g = (Get-CimInstance Win32_VideoController | ForEach-Object Name) }; ' +
        "$v = (Get-ItemProperty 'HKLM:\\SYSTEM\\ControlSet001\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*' -ErrorAction SilentlyContinue).'HardwareInformation.qwMemorySize' | Measure-Object -Maximum; " +
        '$o = @("OS:Windows", "CPU:$((Get-CimInstance Win32_Processor | Select-Object -First 1).Name)", "RAM:$([math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory/1GB))GB", "VRAM:$([math]::Round($v.Maximum/1GB))GB", "GPU:$($g -join \';\')") -join "`n"; ' +
        '$o; $o | Set-Clipboard',
    };
  }
  return {
    label: 'Linux Terminal (1 second)',
    command:
      "out=$(printf 'OS:Linux\\nCPU:%s\\nRAM:%sGB\\nVRAM:%sGB\\nGPU:%s\\n' \"$(lscpu 2>/dev/null | awk -F: '/Model name/{gsub(/^ +/,\"\",$2);print $2;exit}')\" \"$(free -g | awk '/Mem:/{print $2}')\" \"$(rocm-smi --showmeminfo vram 2>/dev/null | awk '/VRAM Total Memory/{printf \"%d\",$NF/1073741824;exit}')\" \"$(nvidia-smi --query-gpu=name,memory.total --format=csv,noheader 2>/dev/null || lspci 2>/dev/null | grep -iE 'vga|3d|display' | head -2 | tr '\\n' ';')\"); echo \"$out\"; echo \"$out\" | (wl-copy 2>/dev/null || xclip -sel clip 2>/dev/null || xsel -b 2>/dev/null || true)",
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
const STANDARD_RAM_TIERS_GB = [8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256, 512];

/** `free -g` floors (31, 63, 127 ...): snap to the nearest standard RAM tier when within 2 GB of it. */
export function roundToStandardRamGb(gb: number): number {
  for (const tier of STANDARD_RAM_TIERS_GB) {
    if (Math.abs(tier - gb) <= 2) return tier;
  }
  return gb;
}

const STRIX_HALO_PATTERN = /8060s|8050s|8040s|strix\s*halo|ryzen\s*ai\s*max/i;

function cleanLspciLine(line: string): string | null {
  const m = line.match(/(?:vga compatible controller|3d controller|display controller)\s*:\s*(.+)$/i);
  if (!m) return null;
  const body = m[1].replace(/\(rev [^)]*\)/i, '').trim();
  const brackets = [...body.matchAll(/\[([^\]]+)\]/g)]
    .map((x) => x[1])
    .filter((x) => !/^(amd\/ati|[0-9a-f]{4}:[0-9a-f]{4})$/i.test(x));
  const name = (brackets.length ? brackets[brackets.length - 1] : body.replace(/^[^:]*?(Corporation|Inc\.?|\[AMD\/ATI\])\s*/i, '')).trim();
  if (/intel/i.test(body) && !/\barc\b/i.test(body)) return `igpu:Intel ${name.replace(/^Intel\s*/i, '')}`;
  if (/(radeon (vega|graphics)|renoir|cezanne|barcelo|phoenix|raphael|rembrandt)/i.test(body) && !/\brx\s?\d{4}/i.test(body) && !STRIX_HALO_PATTERN.test(body)) {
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
  let explicitVramGb: number | undefined;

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
      if (/\bM[1-5]\b/i.test(cpuLabel)) passthrough.push(cpuLabel);
      continue;
    }
    m = seg.match(/^RAM\s*:\s*(\d{1,4})\s*GB/i);
    if (m) {
      ramGb = roundToStandardRamGb(Number(m[1]));
      continue;
    }
    m = seg.match(/^VRAM\s*:\s*(\d{1,3})\s*GB/i);
    if (m) {
      if (Number(m[1]) > 0) explicitVramGb = Number(m[1]);
      continue;
    }
    m = seg.match(/^Mem:\s+(\d+(?:\.\d+)?)\s*(Ti|Gi|Mi|G|M|T)?/i);
    if (m) {
      const v = Number(m[1]);
      const u = (m[2] || 'G').toLowerCase();
      ramGb = roundToStandardRamGb(
        Math.max(1, Math.round(u.startsWith('t') ? v * 1024 : u.startsWith('m') ? v / 1024 : v))
      );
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

  const legacyText = [...passthrough, ...candidates, ramGb ? `RAM:${ramGb}GB` : '', explicitVramGb ? `VRAM:${explicitVramGb}GB` : ''].filter(Boolean).join('\n');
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
  else if (profile.gpuCount > 0 && profile.unifiedMemory) {
    const base = profile.shortName.replace(/\s*·\s*\d+\s*GB$/i, '');
    gpuLabel = `${base} · Shared RAM (${profile.systemRamGb} GB unified)`;
  } else if (profile.gpuCount > 0) {
    const total = Math.round(profile.vramPerGpuGb * profile.gpuCount);
    gpuLabel = profile.category === 'multi-gpu' && /\+/.test(profile.shortName)
      ? profile.shortName
      :  `${profile.shortName.replace(/\s*·\s*\d+\s*GB$/i, '')} · ${total} GB VRAM`;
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
  const appleChipMatch = text.match(/\b(Apple\s+)?(M[1-5])(?:\s+(Pro|Max|Ultra))?\b/i);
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
    const specs = smiGpus.map((g) => GPU_CHIP_SPECS.find((s) => s.pattern.test(g.name)));
    const bases = smiGpus.map((g, i) =>
      specs[i]
        ? specs[i]!.shortName.replace(/\s*·\s*\d+\s*GB$/i, '')
        : g.name.replace(/NVIDIA\s+GeForce\s+/i, '').trim()
    );
    const bws = smiGpus.map(
      (g, i) => specs[i]?.bandwidthGBs ?? (g.vramGb >= 24 ? 900 : g.vramGb >= 16 ? 550 : 360)
    );
    const matchedSpec = specs[0];
    const totalVram = smiGpus.reduce((sum, g) => sum + g.vramGb, 0);
    const mixed = new Set(bases).size > 1 || new Set(smiGpus.map((g) => g.vramGb)).size > 1;
    const singleBw = bws[0];
    // Asymmetric rigs run at the pace of their slowest card; identical cards scale ~0.88x.
    const totalBw =
      count > 1 ? Math.round((mixed ? Math.min(...bws) : singleBw) * count * 0.88) : singleBw;
    const shortBase = bases[0];
    const mixedLabel = [...new Set(bases)].join(' + ');
    const slug = (mixed ? `${mixedLabel}-${totalVram}gb` : `${count}x-${shortBase}-${totalVram}gb`)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');

    return {
      id: `exact-${slug}`,
      name:
        count > 1
          ? mixed
            ? `${smiGpus.map((g) => g.name).join(' + ')} · ${totalVram} GB VRAM`
            : `${count}× ${first.name} · ${totalVram} GB VRAM`
          : `${first.name} · ${first.vramGb} GB VRAM`,
      shortName:
        count > 1
          ? mixed
            ? `${mixedLabel} · ${totalVram} GB`
            : `${count}× ${shortBase} · ${totalVram} GB`
          : `${shortBase} · ${first.vramGb} GB`,
      category: count > 1 ? 'multi-gpu' : matchedSpec?.category ?? 'nvidia-consumer',
      os: fallbackOs === 'macos' ? 'linux' : fallbackOs,
      backend: 'cuda',
      unifiedMemory: false,
      gpuCount: count,
      // Average per card so vramPerGpuGb * gpuCount equals the true summed VRAM on mixed rigs.
      vramPerGpuGb: mixed ? totalVram / count : first.vramGb,
      systemRamGb: parsedRamGb ?? (totalVram >= 48 ? 128 : totalVram >= 24 ? 64 : 32),
      memoryBandwidthGBs: totalBw,
      cpuRamBandwidthGBs: 60,
      notes: mixed
        ? 'Exact specs parsed from nvidia-smi output (mixed GPUs: VRAM summed, bandwidth limited by the slowest card).'
        : 'Exact specs parsed from nvidia-smi output.',
    };
  }

  // 3. Human shorthand strings: e.g. "2x RTX 3090", "RTX 4080 16GB", "AMD RX 7900 XTX 24GB"
  const multiMatch = text.replace(/\bRAM\s*:.*$/gim, '').match(/\b([2-8])\s*[x×]\s*/i);
  const count = multiMatch ? Number(multiMatch[1]) : 1;
  // Never look for VRAM in system-RAM tokens (`RAM:32GB`, `32GB RAM`): only the GPU text itself.
  const gpuText = text
    .replace(/\b(?:RAM|MEM(?:ORY)?)\s*:\s*\d{1,4}\s*GB/gi, ' ')
    .replace(/\b\d{1,4}\s*GB\s*(?:of\s+)?(?:RAM|DDR\d?\w*|MEM(?:ORY)?|system)/gi, ' ')
    .replace(/\bVRAM\s*:\s*\d{1,3}\s*GB/gi, ' ')
    // lspci lists both SKUs of a die ("7900 XT/7900 XTX"): assume the smaller one (never overstate VRAM).
    .replace(/7900\s*XT\s*\/\s*(?:7900\s*)?XTX(?:\s*\/\s*7900M)?/gi, '7900 XT');
  const vramLineMatch = text.match(/^VRAM\s*:\s*(\d{1,3})\s*GB/im);
  const matchedSpec = GPU_CHIP_SPECS.find((s) => s.pattern.test(gpuText));
  if (matchedSpec) {
    const explicitVramMatch = vramLineMatch ?? gpuText.match(/\b(\d{1,3})\s*GB\b/i);
    const vramPerGpu = explicitVramMatch ? Number(explicitVramMatch[1]) : matchedSpec.vramGb;
    const totalVram = vramPerGpu * count;
    const totalBw = count > 1 ? Math.round(matchedSpec.bandwidthGBs * count * 0.88) : matchedSpec.bandwidthGBs;
    const shortBase = matchedSpec.shortName.replace(/\s*·\s*\d+\s*GB$/i, '');
    const slug = `${count}x-${shortBase}-${totalVram}gb`.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    if (matchedSpec.unifiedMemory) {
      const unifiedRam = parsedRamGb ?? (explicitVramMatch ? Number(explicitVramMatch[1]) : matchedSpec.unifiedRamGb ?? 128);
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
  const result = matchDetectedSignalsCore(signals);
  if (result.isMobileDevice) return result;
  const note = webgpuLimitsNote(signals);
  return note ? { ...result, explanation: `${result.explanation}${note}` } : result;
}

function formatGb(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** Short transparency note describing WebGPU adapter.limits (informational: they cap buffers, not VRAM). */
function webgpuLimitsNote(signals: DetectionSignalsInput): string {
  const parts: string[] = [];
  if (typeof signals.maxBufferSizeGb === 'number' && signals.maxBufferSizeGb > 0) {
    parts.push(`maxBufferSize ${formatGb(signals.maxBufferSizeGb)} GB`);
  }
  if (typeof signals.maxStorageBufferBindingSizeGb === 'number' && signals.maxStorageBufferBindingSizeGb > 0) {
    parts.push(`maxStorageBufferBindingSize ${formatGb(signals.maxStorageBufferBindingSizeGb)} GB`);
  }
  return parts.length ? ` WebGPU adapter limits: ${parts.join(', ')}.` : '';
}

function normalizeArchitecture(arch?: string): 'arm' | 'x86' | undefined {
  const a = (arch || '').toLowerCase().trim();
  if (!a) return undefined;
  if (a === 'arm' || a.startsWith('arm') || a === 'aarch64') return 'arm';
  if (a === 'x86' || a === 'x86_64' || a === 'x64' || a === 'amd64' || a === 'ia32') return 'x86';
  return undefined;
}

function matchDetectedSignalsCore(signals: DetectionSignalsInput): HardwareDetectionResult {
  const gpuStr = [
    signals.gpuVendor,
    signals.gpuRenderer,
    signals.webgpuAdapterVendor,
    signals.webgpuAdapterArchitecture,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .trim();
  const arch = normalizeArchitecture(signals.architectureHint);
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
    maxBufferSizeGb: signals.maxBufferSizeGb ?? signals.maxStorageBufferBindingSizeGb,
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
      : matchedSpec.unifiedRamUnknown
      ? 'needs-device'
      : 'confirmed';
    const confidence: 'high' | 'medium' =
      matchedSpec.needsVramConfirm || matchedSpec.unifiedRamUnknown ? 'medium' : 'high';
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
          : certaintyMode === 'needs-device'
          ? `Detected ${signals.gpuRenderer || profile.name}, an integrated GPU that shares system RAM. Browsers hide total RAM, so pick your computer below or run the 1-second exact check.`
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

  // 4. Apple Silicon macOS (always needs-ram because browsers hide total unified memory).
  // High-entropy userAgentData architecture separates Apple Silicon ('arm') from Intel Macs ('x86')
  // even when Safari/Chrome mask the WebGL renderer to "Apple GPU" or a software string.
  const isSoftwareRenderer = isSoftwareOrMaskedRenderer(gpuStr);
  const isAppleGpu = gpuStr.includes('apple');
  const isIntelMac =
    signals.os === 'macos' &&
    (gpuStr.includes('intel') || (arch === 'x86' && !isAppleGpu));
  const isAppleMacOS =
    signals.os === 'macos' && !isIntelMac && (!isSoftwareRenderer || arch === 'arm');

  if (isAppleGpu || isAppleMacOS) {
    const appleChip = lookupAppleChip(signals.gpuRenderer || '');
    let presetId = 'apple-m2-16gb';
    if (appleChip) {
      presetId = appleChip.presetId;
    } else if (gpuStr.includes('ultra') || cores >= 20) {
      presetId = 'apple-m2-ultra-192gb';
    } else if (gpuStr.includes('max') || cores >= 14) {
      presetId = 'apple-m3-max-64gb';
    } else if (gpuStr.includes('pro') || cores >= 11) {
      presetId = 'apple-m4-pro-24gb';
    }

    const base = getPresetById(presetId) ?? DEFAULT_HARDWARE_PRESET;
    const profile: HardwareProfile = appleChip
      ? {
          ...base,
          os: 'macos',
          backend: 'metal',
          unifiedMemory: true,
          memoryBandwidthGBs: appleChip.bandwidthGBs,
        }
      : { ...base, os: 'macos' };

    const chipSummary = appleChip
      ? `Apple ${appleChip.label}, ${appleChip.bandwidthGBs} GB/s unified bandwidth, ships with ${appleChip.ramOptionsGb.join(' / ')} GB`
      : `${signals.gpuRenderer || 'Apple GPU'}, ${cores} logical cores`;
    const archNote =
      arch === 'arm'
        ? ' userAgentData reports architecture=arm, confirming Apple Silicon.'
        : '';

    return {
      profile,
      confidence: 'medium',
      certaintyMode: 'needs-ram',
      isMobileDevice: false,
      detectedFamily: 'apple',
      quickHelpHint: gpuHelpHint('macos', 'apple'),
      signals: normalizedSignals,
      explanation: `Detected Apple Silicon (${chipSummary}).${archNote} Browsers hide total unified RAM for privacy, so tap your exact Mac memory or paste the 1-second Terminal check.`,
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
    explanation: isIntelMac
      ? `Detected an Intel-based Mac (${signals.gpuRenderer || `architecture=${signals.architectureHint}`}). Intel Macs run local models mostly on the CPU; pick your computer below or run the 1-second exact check.`
      : signals.gpuRenderer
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
    maxBufferSizeGb: webgpu.maxBufferSizeGb,
    maxStorageBufferBindingSizeGb: webgpu.maxStorageBufferGb,
    webgpuAdapterVendor: webgpu.adapterVendor,
    webgpuAdapterArchitecture: webgpu.adapterArchitecture,
    deviceMemoryGb,
    hardwareConcurrency,
    os,
    isMobile: uaData.mobile,
    userAgent,
    maxTouchPoints,
    platformHint,
    architectureHint: uaData.architecture,
    bitnessHint: uaData.bitness,
  });
}
