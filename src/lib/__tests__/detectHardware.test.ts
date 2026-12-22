import { describe, expect, it } from 'vitest';
import { matchDetectedSignals } from '../detectHardware';

describe('matchDetectedSignals (100% Certainty Hardware Detection)', () => {
  it('classifies iPhone Safari as mobile-visitor instead of a MacBook', () => {
    const result = matchDetectedSignals({
      gpuRenderer: 'Apple GPU',
      gpuVendor: 'Apple Inc.',
      webgpuAvailable: false,
      os: 'macos',
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
      maxTouchPoints: 5,
    });
    expect(result.isMobileDevice).toBe(true);
    expect(result.certaintyMode).toBe('mobile-visitor');
    expect(result.detectedFamily).toBe('mobile');
  });

  it('classifies iPadOS reporting MacIntel with multi-touch as mobile-visitor', () => {
    const result = matchDetectedSignals({
      gpuRenderer: 'Apple GPU',
      webgpuAvailable: false,
      os: 'macos',
      platformHint: 'MacIntel',
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      maxTouchPoints: 5,
    });
    expect(result.isMobileDevice).toBe(true);
    expect(result.certaintyMode).toBe('mobile-visitor');
    expect(result.detectedFamily).toBe('mobile');
  });

  it('classifies Android Chrome as mobile-visitor', () => {
    const result = matchDetectedSignals({
      gpuRenderer: 'Adreno (TM) 750',
      gpuVendor: 'Qualcomm',
      webgpuAvailable: true,
      os: 'linux',
      userAgent:
        'Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      maxTouchPoints: 5,
    });
    expect(result.isMobileDevice).toBe(true);
    expect(result.certaintyMode).toBe('mobile-visitor');
    expect(result.detectedFamily).toBe('mobile');
  });

  it('classifies Apple Silicon macOS as needs-ram with About This Mac hint', () => {
    const result = matchDetectedSignals({
      gpuRenderer: 'Apple M3 Pro',
      gpuVendor: 'Apple',
      webgpuAvailable: true,
      os: 'macos',
      hardwareConcurrency: 12,
    });
    expect(result.isMobileDevice).toBe(false);
    expect(result.certaintyMode).toBe('needs-ram');
    expect(result.detectedFamily).toBe('apple');
    expect(result.profile.backend).toBe('metal');
    expect(result.quickHelpHint).toContain('About This Mac');
    expect(result.quickHelpHint).toContain('Memory');
  });

  it('confirms exact RTX 4090 and RTX 5090 GPUs automatically', () => {
    const rtx4090 = matchDetectedSignals({
      gpuRenderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 Direct3D11 vs_5_0 ps_5_0)',
      gpuVendor: 'Google Inc. (NVIDIA)',
      webgpuAvailable: true,
      os: 'windows',
      hardwareConcurrency: 24,
    });
    expect(rtx4090.certaintyMode).toBe('confirmed');
    expect(rtx4090.confidence).toBe('high');
    expect(rtx4090.detectedFamily).toBe('nvidia');
    expect(rtx4090.profile.id).toBe('nvidia-rtx-4090-24gb');
    expect(rtx4090.profile.os).toBe('windows');

    const rtx5090 = matchDetectedSignals({
      gpuRenderer: 'NVIDIA GeForce RTX 5090',
      webgpuAvailable: true,
      os: 'linux',
      hardwareConcurrency: 32,
    });
    expect(rtx5090.certaintyMode).toBe('confirmed');
    expect(rtx5090.confidence).toBe('high');
    expect(rtx5090.profile.id).toBe('nvidia-rtx-5090-32gb');
  });

  it('confirms additional exact known discrete GPUs (RTX 3060, RTX 4080, RTX 4060 Ti, RTX 6000 Ada, H100, RX 7900 XTX)', () => {
    expect(
      matchDetectedSignals({ gpuRenderer: 'NVIDIA GeForce RTX 3060', webgpuAvailable: true, os: 'windows' }).certaintyMode
    ).toBe('confirmed');
    expect(
      matchDetectedSignals({ gpuRenderer: 'NVIDIA GeForce RTX 4080', webgpuAvailable: true, os: 'windows' }).certaintyMode
    ).toBe('confirmed');
    expect(
      matchDetectedSignals({ gpuRenderer: 'NVIDIA GeForce RTX 4060 Ti', webgpuAvailable: true, os: 'windows' }).certaintyMode
    ).toBe('confirmed');
    expect(
      matchDetectedSignals({ gpuRenderer: 'NVIDIA RTX 6000 Ada Generation', webgpuAvailable: true, os: 'linux' }).certaintyMode
    ).toBe('confirmed');
    expect(
      matchDetectedSignals({ gpuRenderer: 'NVIDIA H100 PCIe', webgpuAvailable: false, os: 'linux' }).certaintyMode
    ).toBe('confirmed');
    const amd = matchDetectedSignals({
      gpuRenderer: 'AMD Radeon RX 7900 XTX',
      webgpuAvailable: true,
      os: 'linux',
    });
    expect(amd.certaintyMode).toBe('confirmed');
    expect(amd.detectedFamily).toBe('amd');
    expect(amd.profile.id).toBe('amd-rx-7900-xtx-24gb');
  });

  it('returns needs-vram for generic NVIDIA GeForce string without exact card number', () => {
    const result = matchDetectedSignals({
      gpuRenderer: 'NVIDIA GeForce',
      gpuVendor: 'NVIDIA Corporation',
      webgpuAvailable: true,
      os: 'windows',
    });
    expect(result.certaintyMode).toBe('needs-vram');
    expect(result.detectedFamily).toBe('nvidia');
    expect(result.confidence).toBe('medium');
    expect(result.quickHelpHint).toContain('Ctrl+Shift+Esc');
  });

  it('returns needs-vram for generic AMD Radeon string without exact card number', () => {
    const result = matchDetectedSignals({
      gpuRenderer: 'AMD Radeon Graphics',
      webgpuAvailable: true,
      os: 'linux',
    });
    expect(result.certaintyMode).toBe('needs-vram');
    expect(result.detectedFamily).toBe('amd');
  });

  it('returns needs-device for privacy-shielded browser with no GPU renderer', () => {
    const result = matchDetectedSignals({
      webgpuAvailable: false,
      os: 'linux',
      hardwareConcurrency: 8,
    });
    expect(result.certaintyMode).toBe('needs-device');
    expect(result.detectedFamily).toBe('cpu');
    expect(result.confidence).toBe('low');
    expect(result.isMobileDevice).toBe(false);
  });

  it('returns needs-device for Intel integrated graphics or software renderers', () => {
    const intel = matchDetectedSignals({
      gpuRenderer: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)',
      webgpuAvailable: true,
      os: 'windows',
      hardwareConcurrency: 8,
    });
    expect(intel.certaintyMode).toBe('needs-device');
    expect(intel.detectedFamily).toBe('cpu');

    const swift = matchDetectedSignals({
      gpuRenderer: 'Google SwiftShader',
      webgpuAvailable: false,
      os: 'macos',
    });
    expect(swift.certaintyMode).toBe('needs-device');
    expect(swift.detectedFamily).toBe('cpu');
  });
});
