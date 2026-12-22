import type {
  DetectedHardwareFamily,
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
    /(nvidia|geforce|rtx|radeon|rx\s?\d{4})/i.test(input.gpuStr || '');

  if (looksLikeMac && touchPoints > 1 && !hasDiscreteDesktopGpu) {
    return true;
  }

  return false;
}

function detectOS(platformHint?: string): HostOS {
  if (typeof navigator === 'undefined') return 'linux';
  const ua = (navigator.userAgent || '').toLowerCase();
  const platform = (platformHint || navigator.platform || '').toLowerCase();
  if (platform.includes('win') || ua.includes('windows')) {
    return 'windows';
  }
  if (
    platform.includes('mac') ||
    ua.includes('mac os') ||
    ua.includes('iphone') ||
    ua.includes('ipad') ||
    ua.includes('ipod')
  ) {
    return 'macos';
  }
  return 'linux';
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
}

async function probeWebGPU(): Promise<WebGPUProbe> {
  if (typeof navigator === 'undefined') return { available: false };
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter?: () => Promise<unknown> } }).gpu;
  if (!gpu?.requestAdapter) return { available: false };

  try {
    const adapter = (await gpu.requestAdapter()) as {
      info?: { vendor?: string; architecture?: string; device?: string; description?: string };
      limits?: { maxBufferSize?: number };
    } | null;
    if (!adapter) return { available: false };

    const info = adapter.info || {};
    const desc = [info.description, info.device, info.architecture, info.vendor]
      .filter(Boolean)
      .join(' ')
      .trim();
    const maxBufferBytes = adapter.limits?.maxBufferSize;
    const maxBufferSizeGb =
      typeof maxBufferBytes === 'number' && maxBufferBytes > 0
        ? Math.round((maxBufferBytes / 1024 ** 3) * 10) / 10
        : undefined;

    return {
      available: true,
      renderer: desc || undefined,
      vendor: info.vendor || undefined,
      maxBufferSizeGb,
    };
  } catch {
    return { available: false };
  }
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

  // 1. NVIDIA discrete GPUs
  if (
    gpuStr.includes('nvidia') ||
    gpuStr.includes('geforce') ||
    gpuStr.includes('rtx') ||
    gpuStr.includes('h100') ||
    gpuStr.includes('a100')
  ) {
    let presetId = 'nvidia-rtx-4060ti-16gb';
    let confidence: 'high' | 'medium' = 'high';
    let certaintyMode: HardwareCertaintyMode = 'confirmed';

    if (/\b5090\b/.test(gpuStr)) {
      presetId = 'nvidia-rtx-5090-32gb';
    } else if (/\b4090\b/.test(gpuStr)) {
      presetId = 'nvidia-rtx-4090-24gb';
    } else if (/\b3090\b/.test(gpuStr)) {
      presetId = 'nvidia-rtx-3090-24gb';
    } else if (/6000\s*ada|rtx\s*6000|\b6000\b/.test(gpuStr)) {
      presetId = 'nvidia-rtx-6000-ada-48gb';
    } else if (/\bh100\b|\ba100\b/.test(gpuStr)) {
      presetId = 'nvidia-h100-80gb';
    } else if (/4080|4070\s*ti\s*super|4060\s*ti/.test(gpuStr)) {
      presetId = 'nvidia-rtx-4060ti-16gb';
    } else if (/\b3060\b/.test(gpuStr)) {
      presetId = 'nvidia-rtx-3060-12gb';
    } else if (/\b(4070|5070|5080)\b/.test(gpuStr)) {
      presetId = 'nvidia-rtx-4060ti-16gb';
      confidence = 'medium';
      certaintyMode = 'needs-vram';
    } else if (/\b(3070|3080|4060)\b/.test(gpuStr)) {
      presetId = 'nvidia-rtx-3060-12gb';
      confidence = 'medium';
      certaintyMode = 'needs-vram';
    } else {
      // Generic "NVIDIA GeForce" / "GeForce RTX" without an unambiguous exact card number
      presetId = 'nvidia-rtx-4060ti-16gb';
      confidence = 'medium';
      certaintyMode = 'needs-vram';
    }

    const base = getPresetById(presetId) ?? DEFAULT_HARDWARE_PRESET;
    const profile: HardwareProfile = { ...base, os: signals.os };
    return {
      profile,
      confidence,
      certaintyMode,
      isMobileDevice: false,
      detectedFamily: 'nvidia',
      quickHelpHint: gpuHelpHint(signals.os, 'nvidia'),
      signals: normalizedSignals,
      explanation:
        certaintyMode === 'confirmed'
          ? `Detected ${signals.gpuRenderer || 'NVIDIA GPU'}. Matched ${profile.name} automatically.`
          : `Detected NVIDIA GPU (${signals.gpuRenderer || 'CUDA GPU'}), but your exact VRAM tier isn't exposed by the browser. Pick your VRAM below.`,
      suggestedPresetIds: [
        'nvidia-rtx-3060-12gb',
        'nvidia-rtx-4060ti-16gb',
        'nvidia-rtx-4090-24gb',
        'nvidia-rtx-5090-32gb',
        'nvidia-2x-3090-48gb',
      ],
    };
  }

  // 2. AMD Radeon / ROCm
  if (
    gpuStr.includes('amd') ||
    gpuStr.includes('radeon') ||
    /rx\s*[79]\d{3}/.test(gpuStr)
  ) {
    const isStrix = gpuStr.includes('8060s') || gpuStr.includes('strix');
    const isExact7900Xtx = /7900\s*xtx/.test(gpuStr);
    const presetId = isStrix ? 'amd-strix-halo-128gb' : 'amd-rx-7900-xtx-24gb';
    const certaintyMode: HardwareCertaintyMode =
      isStrix || isExact7900Xtx ? 'confirmed' : 'needs-vram';
    const confidence: 'high' | 'medium' = certaintyMode === 'confirmed' ? 'high' : 'medium';

    const base = getPresetById(presetId) ?? DEFAULT_HARDWARE_PRESET;
    const profile: HardwareProfile = { ...base, os: signals.os };
    return {
      profile,
      confidence,
      certaintyMode,
      isMobileDevice: false,
      detectedFamily: 'amd',
      quickHelpHint: gpuHelpHint(signals.os, 'amd'),
      signals: normalizedSignals,
      explanation:
        certaintyMode === 'confirmed'
          ? `Detected ${signals.gpuRenderer || 'AMD GPU'}. Matched ${profile.name} automatically.`
          : `Detected AMD GPU (${signals.gpuRenderer || 'Radeon'}). Confirm your VRAM below for exact model fit.`,
      suggestedPresetIds: ['amd-rx-7900-xtx-24gb', 'amd-strix-halo-128gb', 'cpu-laptop-16gb'],
    };
  }

  // 3. Apple Silicon macOS (always needs-ram because browsers hide total unified memory)
  const isIntelMac = signals.os === 'macos' && gpuStr.includes('intel');
  const isSoftwareRenderer = isSoftwareOrMaskedRenderer(gpuStr);
  const isAppleGpu = gpuStr.includes('apple');
  const isAppleMacOS =
    signals.os === 'macos' && !isIntelMac && !isSoftwareRenderer;

  if (isAppleGpu || isAppleMacOS) {
    let presetId = 'apple-m2-16gb';
    if (gpuStr.includes('ultra') || cores >= 20) {
      presetId = 'apple-m2-ultra-192gb';
    } else if (gpuStr.includes('max') || cores >= 14) {
      presetId = 'apple-m3-max-64gb';
    } else if (gpuStr.includes('pro') || cores >= 11) {
      presetId = 'apple-m4-pro-24gb';
    } else if (cores <= 8 && (signals.deviceMemoryGb ?? 16) <= 8) {
      presetId = 'apple-m2-16gb';
    }

    const profile = getPresetById(presetId) ?? DEFAULT_HARDWARE_PRESET;
    return {
      profile,
      confidence: 'medium',
      certaintyMode: 'needs-ram',
      isMobileDevice: false,
      detectedFamily: 'apple',
      quickHelpHint: gpuHelpHint('macos', 'apple'),
      signals: normalizedSignals,
      explanation: `Detected Apple Silicon (${signals.gpuRenderer || 'Apple GPU'}, ${cores} logical cores). Browsers hide total unified RAM for privacy, so tap your exact Mac memory below.`,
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

  // 4. Fallback: CPU / Intel integrated GPU / headless / privacy-shielded browser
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
      ? `Detected integrated or virtualized graphics (${signals.gpuRenderer}). Pick your computer in 2 quick taps below for exact pairing.`
      : `Browser privacy settings hid GPU details (no WebGPU/WebGL renderer exposed). Pick your computer below for exact pairing.`,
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

  return matchDetectedSignals({
    gpuRenderer: webgl.renderer || webgpu.renderer,
    gpuVendor: webgl.vendor || webgpu.vendor,
    webgpuAvailable: webgpu.available,
    maxBufferSizeGb: webgpu.maxBufferSizeGb,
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
