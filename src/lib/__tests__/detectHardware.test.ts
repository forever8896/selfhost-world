import { describe, expect, it } from 'vitest';
import {
  detectHostOS,
  getExactProbeCommand,
  matchDetectedSignals,
  parseExactHardwareOutput,
  parseExactHardwareReceipt,
} from '../detectHardware';

describe('detectHostOS (regression protection for Darwin-as-Windows bug)', () => {
  it('never classifies Darwin or macOS user agents as Windows', () => {
    expect(detectHostOS('Darwin')).toBe('macos');
    expect(detectHostOS('MacIntel')).toBe('macos');
    expect(
      detectHostOS('', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36')
    ).toBe('macos');
    expect(
      detectHostOS('Darwin', 'Mozilla/5.0 (X11; Linux x86_64)')
    ).toBe('macos');
  });

  it('accurately detects Linux and Windows via word boundaries', () => {
    expect(detectHostOS('Linux x86_64')).toBe('linux');
    expect(detectHostOS('Win32')).toBe('windows');
    expect(detectHostOS('', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('windows');
    expect(detectHostOS('', 'SomeBrowser/1.0 darwin-arm64')).toBe('macos');
  });
});

describe('matchDetectedSignals (expanded exact GPU forensics)', () => {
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
    expect(result.profile.os).toBe('macos');
    expect(result.quickHelpHint).toContain('About This Mac');
  });

  it('returns exact custom HardwareProfiles for NVIDIA desktop & laptop GPUs', () => {
    const rtx4080s = matchDetectedSignals({
      gpuRenderer: 'NVIDIA GeForce RTX 4080 SUPER',
      webgpuAvailable: true,
      os: 'linux',
    });
    expect(rtx4080s.certaintyMode).toBe('confirmed');
    expect(rtx4080s.profile.name).toContain('RTX 4080 Super');
    expect(rtx4080s.profile.vramPerGpuGb).toBe(16);
    expect(rtx4080s.profile.memoryBandwidthGBs).toBe(736);
    expect(rtx4080s.profile.os).toBe('linux');

    const laptop4070 = matchDetectedSignals({
      gpuRenderer: 'NVIDIA GeForce RTX 4070 Laptop GPU',
      webgpuAvailable: true,
      os: 'windows',
    });
    expect(laptop4070.certaintyMode).toBe('confirmed');
    expect(laptop4070.profile.name).toContain('Laptop');
    expect(laptop4070.profile.vramPerGpuGb).toBe(8);
    expect(laptop4070.profile.memoryBandwidthGBs).toBe(256);

    const rtx5080 = matchDetectedSignals({
      gpuRenderer: 'NVIDIA GeForce RTX 5080',
      webgpuAvailable: true,
      os: 'linux',
    });
    expect(rtx5080.certaintyMode).toBe('confirmed');
    expect(rtx5080.profile.vramPerGpuGb).toBe(16);
    expect(rtx5080.profile.memoryBandwidthGBs).toBe(960);

    // RTX 4060 Ti ships in 8 GB and 16 GB SKUs -> honest needs-vram!
    const rtx4060ti = matchDetectedSignals({
      gpuRenderer: 'NVIDIA GeForce RTX 4060 Ti',
      webgpuAvailable: true,
      os: 'windows',
    });
    expect(rtx4060ti.certaintyMode).toBe('needs-vram');
    expect(rtx4060ti.detectedFamily).toBe('nvidia');
  });

  it('detects AMD RX 7900 XT and Intel Arc B580 accurately', () => {
    const amd = matchDetectedSignals({
      gpuRenderer: 'AMD Radeon RX 7900 XT',
      webgpuAvailable: true,
      os: 'linux',
    });
    expect(amd.certaintyMode).toBe('confirmed');
    expect(amd.detectedFamily).toBe('amd');
    expect(amd.profile.vramPerGpuGb).toBe(20);
    expect(amd.profile.memoryBandwidthGBs).toBe(800);

    const arc = matchDetectedSignals({
      gpuRenderer: 'Intel Arc B580 Graphics',
      webgpuAvailable: true,
      os: 'linux',
    });
    expect(arc.certaintyMode).toBe('confirmed');
    expect(arc.profile.backend).toBe('vulkan');
    expect(arc.profile.vramPerGpuGb).toBe(12);
    expect(arc.profile.memoryBandwidthGBs).toBe(456);
  });

  it('keeps preset IDs compatible for RTX 4090, RTX 5090, RTX 3060, and RX 7900 XTX', () => {
    expect(
      matchDetectedSignals({ gpuRenderer: 'NVIDIA GeForce RTX 4090', webgpuAvailable: true, os: 'windows' }).profile.id
    ).toBe('nvidia-rtx-4090-24gb');
    expect(
      matchDetectedSignals({ gpuRenderer: 'NVIDIA GeForce RTX 5090', webgpuAvailable: true, os: 'linux' }).profile.id
    ).toBe('nvidia-rtx-5090-32gb');
    expect(
      matchDetectedSignals({ gpuRenderer: 'NVIDIA GeForce RTX 3060', webgpuAvailable: true, os: 'windows' }).profile.id
    ).toBe('nvidia-rtx-3060-12gb');
    expect(
      matchDetectedSignals({ gpuRenderer: 'AMD Radeon RX 7900 XTX', webgpuAvailable: true, os: 'linux' }).profile.id
    ).toBe('amd-rx-7900-xtx-24gb');
  });

  it('returns needs-vram for generic NVIDIA/AMD strings and needs-device for hidden/software GPUs', () => {
    expect(
      matchDetectedSignals({ gpuRenderer: 'NVIDIA GeForce', webgpuAvailable: true, os: 'windows' }).certaintyMode
    ).toBe('needs-vram');
    expect(
      matchDetectedSignals({ gpuRenderer: 'AMD Radeon Graphics', webgpuAvailable: true, os: 'linux' }).certaintyMode
    ).toBe('needs-vram');
    expect(
      matchDetectedSignals({ webgpuAvailable: false, os: 'linux', hardwareConcurrency: 8 }).certaintyMode
    ).toBe('needs-device');
    expect(
      matchDetectedSignals({ gpuRenderer: 'Google SwiftShader', webgpuAvailable: false, os: 'macos' }).certaintyMode
    ).toBe('needs-device');
  });
});

describe('getExactProbeCommand & parseExactHardwareOutput', () => {
  it('returns OS-specific 1-second probe commands', () => {
    expect(getExactProbeCommand('macos').command).toContain('pbcopy');
    expect(getExactProbeCommand('linux').command).toContain('xclip');
    expect(getExactProbeCommand('windows').command).toContain('Set-Clipboard');
    expect(getExactProbeCommand('linux').command).toContain('nvidia-smi');
    expect(getExactProbeCommand('windows').command).toContain('nvidia-smi');
  });

  it('parses macOS sysctl output accurately into unified Apple Silicon profile', () => {
    const profile = parseExactHardwareOutput('Apple M3 Max\n68719476736', 'linux');
    expect(profile).not.toBeNull();
    expect(profile!.os).toBe('macos');
    expect(profile!.backend).toBe('metal');
    expect(profile!.unifiedMemory).toBe(true);
    expect(profile!.systemRamGb).toBe(64);
    expect(profile!.memoryBandwidthGBs).toBe(400);
    expect(profile!.name).toContain('Apple M3 Max');
  });

  it('parses Linux dual-GPU nvidia-smi CSV output with free -g RAM line', () => {
    const sample = [
      'NVIDIA GeForce RTX 3090, 24576 MiB',
      'NVIDIA GeForce RTX 3090, 24576 MiB',
      'RAM:128GB',
    ].join('\n');
    const profile = parseExactHardwareOutput(sample, 'linux');
    expect(profile).not.toBeNull();
    expect(profile!.gpuCount).toBe(2);
    expect(profile!.vramPerGpuGb).toBe(24);
    expect(profile!.systemRamGb).toBe(128);
    expect(profile!.os).toBe('linux');
    expect(profile!.category).toBe('multi-gpu');
  });

  it('parses single RTX 4090 nvidia-smi output and human shorthand strings', () => {
    const single = parseExactHardwareOutput('NVIDIA GeForce RTX 4090, 24564 MiB', 'windows');
    expect(single).not.toBeNull();
    expect(single!.gpuCount).toBe(1);
    expect(single!.vramPerGpuGb).toBe(24);
    expect(single!.os).toBe('windows');

    const short = parseExactHardwareOutput('M4 Pro 48GB', 'macos');
    expect(short).not.toBeNull();
    expect(short!.systemRamGb).toBe(48);
    expect(short!.memoryBandwidthGBs).toBe(273);

    expect(parseExactHardwareOutput('not real hardware text', 'linux')).toBeNull();
    expect(parseExactHardwareOutput('', 'macos')).toBeNull();
  });
});

describe('parseExactHardwareReceipt (structured auto-clipboard output)', () => {
  it('parses structured Linux output with an NVIDIA GPU', () => {
    const r = parseExactHardwareReceipt(
      ['OS:Linux', 'CPU:AMD Ryzen 9 7950X', 'RAM:62GB', 'GPU:NVIDIA GeForce RTX 4090, 24564 MiB'].join('\n'),
      'macos'
    );
    expect(r).not.toBeNull();
    expect(r!.profile.os).toBe('linux');
    expect(r!.profile.backend).toBe('cuda');
    expect(r!.profile.vramPerGpuGb).toBe(24);
    expect(r!.profile.systemRamGb).toBe(62);
    expect(r!.summary.osLabel).toBe('Linux');
    expect(r!.summary.cpuLabel).toContain('Ryzen');
    expect(r!.summary.backendLabel).toBe('CUDA');
    expect(r!.rawLines).toBe(4);
  });

  it('parses structured Linux output with AMD lspci', () => {
    const r = parseExactHardwareReceipt(
      [
        'OS:Linux',
        'CPU:AMD Ryzen 7 5800X',
        'RAM:31GB',
        'GPU:0a:00.0 VGA compatible controller: Advanced Micro Devices, Inc. [AMD/ATI] Navi 31 [Radeon RX 7900 XTX] (rev c8);',
      ].join('\n'),
      'linux'
    );
    expect(r).not.toBeNull();
    expect(r!.profile.gpuCount).toBe(1);
    expect(r!.profile.systemRamGb).toBe(31);
    expect(r!.summary.gpuLabel).toMatch(/7900/);
  });

  it('parses Intel integrated lspci plus raw free -g output', () => {
    const r = parseExactHardwareReceipt(
      [
        '00:02.0 VGA compatible controller: Intel Corporation UHD Graphics 630 (rev 02)',
        '              total        used        free',
        'Mem:             15           4           8',
      ].join('\n'),
      'linux'
    );
    expect(r).not.toBeNull();
    expect(r!.profile.gpuCount).toBe(0);
    expect(r!.profile.systemRamGb).toBe(15);
    expect(r!.summary.gpuLabel).toContain('Intel');
    expect(r!.summary.gpuLabel).toContain('integrated');
  });

  it('parses free -h style Mem line with Gi suffix', () => {
    const r = parseExactHardwareReceipt('NVIDIA GeForce RTX 3090, 24576 MiB\nMem:  125Gi  10Gi  100Gi', 'linux');
    expect(r).not.toBeNull();
    expect(r!.profile.systemRamGb).toBe(125);
  });

  it('parses structured macOS output', () => {
    const r = parseExactHardwareReceipt('OS:macOS\nCHIP:Apple M3 Max\nRAM:64GB', 'linux');
    expect(r).not.toBeNull();
    expect(r!.profile.os).toBe('macos');
    expect(r!.profile.backend).toBe('metal');
    expect(r!.profile.systemRamGb).toBe(64);
    expect(r!.summary.osLabel).toBe('macOS');
    expect(r!.summary.backendLabel).toBe('Metal');
  });

  it('parses structured Windows PowerShell output (including multi-GPU joined by semicolons)', () => {
    const r = parseExactHardwareReceipt(
      'OS:Windows\nCPU:Intel(R) Core(TM) i9-13900K\nRAM:64GB\nGPU:NVIDIA GeForce RTX 4090, 24564 MiB;NVIDIA GeForce RTX 4090, 24564 MiB',
      'linux'
    );
    expect(r).not.toBeNull();
    expect(r!.profile.os).toBe('windows');
    expect(r!.profile.gpuCount).toBe(2);
    expect(r!.profile.systemRamGb).toBe(64);
    expect(r!.summary.osLabel).toBe('Windows');
  });

  it('returns null for garbage', () => {
    expect(parseExactHardwareReceipt('hello world', 'linux')).toBeNull();
  });
});
