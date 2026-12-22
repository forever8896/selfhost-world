import type { HardwareDetectionResult, HardwareProfile, HostOS } from '../types/hardware';
import { DEFAULT_HARDWARE_PRESET, getPresetById } from './hardwarePresets';

function detectOS(): HostOS {
  if (typeof navigator === 'undefined') return 'linux';
  const ua = (navigator.userAgent || '').toLowerCase();
  const platform = (navigator.platform || '').toLowerCase();
  if (platform.includes('mac') || ua.includes('mac os') || ua.includes('iphone') || ua.includes('ipad')) {
    return 'macos';
  }
  if (platform.includes('win') || ua.includes('windows')) {
    return 'windows';
  }
  return 'linux';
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

/**
 * Pure matching function exported for unit testing as well as runtime browser detection.
 */
export function matchDetectedSignals(signals: {
  gpuRenderer?: string;
  gpuVendor?: string;
  webgpuAvailable: boolean;
  maxBufferSizeGb?: number;
  deviceMemoryGb?: number;
  hardwareConcurrency?: number;
  os: HostOS;
}): HardwareDetectionResult {
  const gpuStr = `${signals.gpuVendor || ''} ${signals.gpuRenderer || ''}`.toLowerCase();
  const cores = signals.hardwareConcurrency ?? 8;

  // 1. NVIDIA discrete GPUs
  if (gpuStr.includes('nvidia') || gpuStr.includes('geforce') || gpuStr.includes('rtx') || gpuStr.includes('h100') || gpuStr.includes('a100')) {
    let presetId = 'nvidia-rtx-4060ti-16gb';
    let confidence: 'high' | 'medium' = 'high';
    if (gpuStr.includes('5090')) presetId = 'nvidia-rtx-5090-32gb';
    else if (gpuStr.includes('4090')) presetId = 'nvidia-rtx-4090-24gb';
    else if (gpuStr.includes('3090')) presetId = 'nvidia-rtx-3090-24gb';
    else if (gpuStr.includes('6000')) presetId = 'nvidia-rtx-6000-ada-48gb';
    else if (gpuStr.includes('h100') || gpuStr.includes('a100')) presetId = 'nvidia-h100-80gb';
    else if (gpuStr.includes('4070') || gpuStr.includes('4080') || gpuStr.includes('4060 ti') || gpuStr.includes('5070') || gpuStr.includes('5080')) {
      presetId = 'nvidia-rtx-4060ti-16gb';
      confidence = 'medium';
    } else if (gpuStr.includes('3060') || gpuStr.includes('3070') || gpuStr.includes('3080') || gpuStr.includes('4060')) {
      presetId = 'nvidia-rtx-3060-12gb';
      confidence = 'medium';
    } else {
      confidence = 'medium';
    }

    const base = getPresetById(presetId) ?? DEFAULT_HARDWARE_PRESET;
    const profile: HardwareProfile = { ...base, os: signals.os };
    return {
      profile,
      confidence,
      signals,
      explanation: `Detected NVIDIA GPU (${signals.gpuRenderer || 'CUDA GPU'}). Matched ${profile.name} — verify your exact VRAM & system RAM if this differs.`,
      suggestedPresetIds: [
        'nvidia-rtx-3060-12gb',
        'nvidia-rtx-4060ti-16gb',
        'nvidia-rtx-4090-24gb',
        'nvidia-rtx-5090-32gb',
        'nvidia-2x-3090-48gb',
      ],
    };
  }

  // 2. Apple Silicon
  if (gpuStr.includes('apple') || (signals.os === 'macos' && !gpuStr.includes('intel') && !gpuStr.includes('amd'))) {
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
      signals,
      explanation: `Detected Apple Silicon (${signals.gpuRenderer || 'Apple GPU'}, ${cores} logical cores). Browsers hide total unified RAM for privacy, so we selected ${profile.shortName} — tap your exact Mac RAM below if different.`,
      suggestedPresetIds: [
        'apple-m1-8gb',
        'apple-m2-16gb',
        'apple-m4-pro-24gb',
        'apple-m3-pro-36gb',
        'apple-m3-max-64gb',
        'apple-m4-max-128gb',
      ],
    };
  }

  // 3. AMD Radeon / ROCm
  if (gpuStr.includes('amd') || gpuStr.includes('radeon') || gpuStr.includes('rx 7') || gpuStr.includes('rx 9')) {
    const isStrix = gpuStr.includes('8060s') || gpuStr.includes('strix');
    const presetId = isStrix ? 'amd-strix-halo-128gb' : 'amd-rx-7900-xtx-24gb';
    const base = getPresetById(presetId) ?? DEFAULT_HARDWARE_PRESET;
    const profile: HardwareProfile = { ...base, os: signals.os };
    return {
      profile,
      confidence: 'medium',
      signals,
      explanation: `Detected AMD GPU (${signals.gpuRenderer || 'Radeon'}). Matched ${profile.name} — adjust VRAM if your card has 8/12/16 GB.`,
      suggestedPresetIds: ['amd-rx-7900-xtx-24gb', 'amd-strix-halo-128gb', 'cpu-laptop-16gb'],
    };
  }

  // 4. Fallback: CPU / integrated GPU / headless / privacy-shielded browser
  const presetId = cores >= 16 ? 'cpu-workstation-64gb' : 'cpu-laptop-16gb';
  const base = getPresetById(presetId) ?? DEFAULT_HARDWARE_PRESET;
  const profile: HardwareProfile = { ...base, os: signals.os };
  return {
    profile,
    confidence: 'low',
    signals,
    explanation: signals.gpuRenderer
      ? `Detected integrated or virtualized graphics (${signals.gpuRenderer}). Defaulted to ${profile.shortName}; pick your exact machine preset below for accurate GPU pairing.`
      : `Browser privacy settings hid GPU details (no WebGPU/WebGL renderer exposed). Defaulted to ${profile.shortName} — select your Mac or GPU preset below.`,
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
  const os = detectOS();
  const webgl = probeWebGLRenderer();
  const webgpu = await probeWebGPU();

  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : undefined;
  const deviceMemoryGb = typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : undefined;
  const hardwareConcurrency = typeof nav?.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined;

  return matchDetectedSignals({
    gpuRenderer: webgl.renderer || webgpu.renderer,
    gpuVendor: webgl.vendor || webgpu.vendor,
    webgpuAvailable: webgpu.available,
    maxBufferSizeGb: webgpu.maxBufferSizeGb,
    deviceMemoryGb,
    hardwareConcurrency,
    os,
  });
}
