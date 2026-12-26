import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  detectBrowserHardware,
  detectHostOS,
  getKnownGpuDatabase,
  lookupAppleChip,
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
    expect(r!.profile.systemRamGb).toBe(64);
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
    expect(r!.profile.systemRamGb).toBe(32);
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
    expect(r!.profile.systemRamGb).toBe(16);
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


describe('85+ GPU database, WebGPU limits and high-entropy ARM64 detection', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('ships a database of 85+ known GPUs with unique names and sane specs', () => {
    const db = getKnownGpuDatabase();
    expect(db.length).toBeGreaterThanOrEqual(85);
    expect(new Set(db.map((g) => g.name)).size).toBe(db.length);
    for (const gpu of db) {
      expect(gpu.bandwidthGBs).toBeGreaterThan(0);
      if (!gpu.unifiedMemory) expect(gpu.vramGb).toBeGreaterThan(0);
    }
  });

  it('matches RTX 5080 desktop (16 GB / 960 GB/s) and RTX 5080 Laptop (16 GB / 896 GB/s) separately', () => {
    const desktop = matchDetectedSignals({
      gpuRenderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 5080 (0x00002C02) Direct3D11 vs_5_0 ps_5_0, D3D11)',
      webgpuAvailable: true,
      os: 'windows',
    });
    expect(desktop.certaintyMode).toBe('confirmed');
    expect(desktop.profile.vramPerGpuGb).toBe(16);
    expect(desktop.profile.memoryBandwidthGBs).toBe(960);

    const laptop = matchDetectedSignals({
      gpuRenderer: 'NVIDIA GeForce RTX 5080 Laptop GPU',
      webgpuAvailable: true,
      os: 'windows',
    });
    expect(laptop.profile.name).toContain('Laptop');
    expect(laptop.profile.memoryBandwidthGBs).toBe(896);
  });

  it('matches RTX 4070 Ti Super ahead of RTX 4070 Ti / 4070', () => {
    const r = matchDetectedSignals({
      gpuRenderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Ti SUPER (0x00002705) Direct3D11 vs_5_0 ps_5_0, D3D11)',
      webgpuAvailable: true,
      os: 'windows',
    });
    expect(r.certaintyMode).toBe('confirmed');
    expect(r.profile.name).toContain('4070 Ti Super');
    expect(r.profile.vramPerGpuGb).toBe(16);
    expect(r.profile.memoryBandwidthGBs).toBe(672);
  });

  it('matches RTX 4080 Laptop as 12 GB instead of the 16 GB desktop card', () => {
    const r = matchDetectedSignals({
      gpuRenderer: 'NVIDIA GeForce RTX 4080 Laptop GPU/PCIe/SSE2',
      webgpuAvailable: true,
      os: 'linux',
    });
    expect(r.certaintyMode).toBe('confirmed');
    expect(r.profile.vramPerGpuGb).toBe(12);
    expect(r.profile.memoryBandwidthGBs).toBe(432);
  });

  it('matches AMD RX 9070 XT as 16 GB ROCm and keeps RX 9070 GRE distinct', () => {
    const xt = matchDetectedSignals({ gpuRenderer: 'AMD Radeon RX 9070 XT', webgpuAvailable: true, os: 'linux' });
    expect(xt.detectedFamily).toBe('amd');
    expect(xt.profile.backend).toBe('rocm');
    expect(xt.profile.vramPerGpuGb).toBe(16);
    expect(xt.profile.memoryBandwidthGBs).toBe(640);

    const gre = matchDetectedSignals({ gpuRenderer: 'AMD Radeon RX 9070 GRE', webgpuAvailable: true, os: 'linux' });
    expect(gre.profile.vramPerGpuGb).toBe(12);
  });

  it('matches Intel Arc B580 from an ANGLE string and Arc B570 as 10 GB', () => {
    const b580 = matchDetectedSignals({
      gpuRenderer: 'ANGLE (Intel, Intel(R) Arc(TM) B580 Graphics (0x0000E20B) Direct3D11 vs_5_0 ps_5_0, D3D11)',
      webgpuAvailable: true,
      os: 'windows',
    });
    expect(b580.certaintyMode).toBe('confirmed');
    expect(b580.profile.backend).toBe('vulkan');
    expect(b580.profile.vramPerGpuGb).toBe(12);

    const b570 = matchDetectedSignals({ gpuRenderer: 'Intel(R) Arc(TM) B570 Graphics', webgpuAvailable: true, os: 'windows' });
    expect(b570.profile.vramPerGpuGb).toBe(10);
  });

  it('matches RTX 6000 Ada to its preset and RTX PRO 6000 Blackwell to 96 GB', () => {
    const ada = matchDetectedSignals({
      gpuRenderer: 'NVIDIA RTX 6000 Ada Generation',
      webgpuAvailable: true,
      os: 'linux',
    });
    expect(ada.profile.id).toBe('nvidia-rtx-6000-ada-48gb');
    expect(ada.profile.category).toBe('nvidia-workstation');

    const pro = matchDetectedSignals({
      gpuRenderer: 'NVIDIA RTX PRO 6000 Blackwell Workstation Edition',
      webgpuAvailable: true,
      os: 'linux',
    });
    expect(pro.certaintyMode).toBe('confirmed');
    expect(pro.profile.vramPerGpuGb).toBe(96);
    expect(pro.profile.memoryBandwidthGBs).toBe(1792);
  });

  it('separates H100 / A100 and flags ambiguous SKUs (RTX 3080, A100) as needs-vram', () => {
    expect(
      matchDetectedSignals({ gpuRenderer: 'NVIDIA H100 80GB HBM3', webgpuAvailable: true, os: 'linux' }).profile.id
    ).toBe('nvidia-h100-80gb');
    expect(
      matchDetectedSignals({ gpuRenderer: 'NVIDIA A100-SXM4-80GB', webgpuAvailable: true, os: 'linux' }).profile
        .memoryBandwidthGBs
    ).toBe(2039);
    expect(
      matchDetectedSignals({ gpuRenderer: 'NVIDIA A100-PCIE', webgpuAvailable: true, os: 'linux' }).certaintyMode
    ).toBe('needs-vram');
    expect(
      matchDetectedSignals({ gpuRenderer: 'NVIDIA GeForce RTX 3080', webgpuAvailable: true, os: 'windows' }).certaintyMode
    ).toBe('needs-vram');
  });

  it('treats integrated Radeon 890M / Arc 140V as unified graphics that still need the device RAM', () => {
    const r = matchDetectedSignals({ gpuRenderer: 'AMD Radeon 890M Graphics', webgpuAvailable: true, os: 'windows' });
    expect(r.detectedFamily).toBe('amd');
    expect(r.certaintyMode).toBe('needs-device');
    expect(r.profile.unifiedMemory).toBe(true);
    expect(r.profile.vramPerGpuGb).toBe(0);

    const lunar = matchDetectedSignals({ gpuRenderer: 'Intel(R) Arc(TM) 140V GPU (16GB)', webgpuAvailable: true, os: 'windows' });
    expect(lunar.certaintyMode).toBe('needs-device');
    expect(lunar.profile.memoryBandwidthGBs).toBe(136);
  });

  it('surfaces WebGPU adapter.limits signals without breaking older callers', () => {
    const withLimits = matchDetectedSignals({
      gpuRenderer: 'NVIDIA GeForce RTX 4090',
      webgpuAvailable: true,
      os: 'linux',
      maxBufferSizeGb: 4,
      maxStorageBufferBindingSizeGb: 2,
      webgpuAdapterVendor: 'nvidia',
      webgpuAdapterArchitecture: 'lovelace',
    });
    expect(withLimits.profile.id).toBe('nvidia-rtx-4090-24gb');
    expect(withLimits.signals.maxBufferSizeGb).toBe(4);
    expect(withLimits.explanation).toContain('maxBufferSize 4 GB');
    expect(withLimits.explanation).toContain('maxStorageBufferBindingSize 2 GB');

    const storageOnly = matchDetectedSignals({
      webgpuAvailable: true,
      os: 'linux',
      maxStorageBufferBindingSizeGb: 2,
      webgpuAdapterVendor: 'nvidia',
    });
    expect(storageOnly.signals.maxBufferSizeGb).toBe(2);
    expect(storageOnly.detectedFamily).toBe('nvidia');
    expect(storageOnly.certaintyMode).toBe('needs-vram');

    const legacy = matchDetectedSignals({ gpuRenderer: 'NVIDIA GeForce RTX 4090', webgpuAvailable: true, os: 'linux' });
    expect(legacy.explanation).not.toContain('WebGPU adapter limits');
  });

  it('uses userAgentData architecture to tell Apple Silicon (arm) from Intel Macs (x86) behind masked GPUs', () => {
    const masked = 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)';
    const arm = matchDetectedSignals({
      gpuRenderer: masked,
      webgpuAvailable: false,
      os: 'macos',
      architectureHint: 'arm',
      bitnessHint: '64',
    });
    expect(arm.detectedFamily).toBe('apple');
    expect(arm.certaintyMode).toBe('needs-ram');
    expect(arm.explanation).toContain('architecture=arm');

    const intel = matchDetectedSignals({ webgpuAvailable: false, os: 'macos', architectureHint: 'x86', bitnessHint: '64' });
    expect(intel.detectedFamily).toBe('cpu');
    expect(intel.certaintyMode).toBe('needs-device');
    expect(intel.explanation).toContain('Intel-based Mac');

    // Without a high-entropy hint, an unmasked macOS visitor keeps the legacy Apple Silicon default.
    expect(matchDetectedSignals({ webgpuAvailable: false, os: 'macos' }).detectedFamily).toBe('apple');
  });

  it('maps exact Apple chips to accurate bandwidth and shipped RAM tiers', () => {
    expect(lookupAppleChip('Apple M4 Max')?.bandwidthGBs).toBe(546);
    expect(lookupAppleChip('Apple M3 Ultra')?.bandwidthGBs).toBe(819);
    expect(lookupAppleChip('Apple M1')?.ramOptionsGb).toEqual([8, 16]);
    expect(lookupAppleChip('Apple M3 Pro')?.ramOptionsGb).toEqual([18, 36]);

    const r = matchDetectedSignals({
      gpuRenderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Max, Unspecified Version)',
      webgpuAvailable: true,
      os: 'macos',
    });
    expect(r.certaintyMode).toBe('needs-ram');
    expect(r.profile.id).toBe('apple-m4-max-128gb');
    expect(r.profile.memoryBandwidthGBs).toBe(546);
    expect(r.explanation).toContain('36 / 48 / 64 / 128 GB');
  });

  it('detectBrowserHardware reads high-entropy ARM64 hints, sync adapter.info and adapter.limits', async () => {
    vi.stubGlobal('navigator', {
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
      platform: 'MacIntel',
      hardwareConcurrency: 10,
      maxTouchPoints: 0,
      userAgentData: {
        platform: 'macOS',
        mobile: false,
        getHighEntropyValues: async () => ({ platform: 'macOS', architecture: 'arm', bitness: '64' }),
      },
      gpu: {
        requestAdapter: async () => ({
          info: { vendor: 'apple', architecture: 'metal-3', device: '', description: '' },
          limits: { maxBufferSize: 4 * 1024 ** 3, maxStorageBufferBindingSize: 2 * 1024 ** 3 },
        }),
      },
    });

    const r = await detectBrowserHardware();
    expect(r.signals.os).toBe('macos');
    expect(r.signals.webgpuAvailable).toBe(true);
    expect(r.signals.architectureHint).toBe('arm');
    expect(r.signals.maxBufferSizeGb).toBe(4);
    expect(r.detectedFamily).toBe('apple');
    expect(r.certaintyMode).toBe('needs-ram');
  });

  it('detectBrowserHardware survives a rejected getHighEntropyValues and legacy requestAdapterInfo', async () => {
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
      platform: 'Linux x86_64',
      hardwareConcurrency: 16,
      maxTouchPoints: 0,
      userAgentData: {
        platform: 'Linux',
        mobile: false,
        getHighEntropyValues: async () => {
          throw new Error('NotAllowedError');
        },
      },
      gpu: {
        requestAdapter: async () => ({
          requestAdapterInfo: async () => ({ vendor: 'nvidia', architecture: 'blackwell', description: 'NVIDIA GeForce RTX 5090' }),
          limits: { maxBufferSize: 2 * 1024 ** 3 },
        }),
      },
    });

    const r = await detectBrowserHardware();
    expect(r.signals.os).toBe('linux');
    expect(r.signals.architectureHint).toBeUndefined();
    expect(r.profile.id).toBe('nvidia-rtx-5090-32gb');
    expect(r.signals.maxBufferSizeGb).toBe(2);
  });
});

describe('exact receipt audit fixtures (P0-5, P1-21, P2-6)', () => {
  const run = (text: string, os: 'linux' | 'windows' | 'macos') => {
    const r = parseExactHardwareReceipt(text, os);
    expect(r).not.toBeNull();
    return r!;
  };

  it('RX 6700 XT + 32GB RAM -> 12 GB VRAM (not RAM)', () => {
    const r = run('OS:Windows\nRAM:32GB\nGPU:AMD Radeon RX 6700 XT', 'windows');
    expect(r.profile.vramPerGpuGb).toBe(12);
    expect(r.profile.systemRamGb).toBe(32);
    expect(r.summary.gpuLabel).toContain('12 GB VRAM');
  });

  it('Arc A770 + 32GB RAM -> 16 GB VRAM', () => {
    const r = run('OS:Windows\nRAM:32GB\nGPU:Intel(R) Arc(TM) A770 Graphics', 'windows');
    expect(r.profile.vramPerGpuGb).toBe(16);
  });

  it('RX 7900 XTX + 64GB RAM -> 24 GB VRAM', () => {
    const r = run('OS:Windows\nRAM:64GB\nGPU:AMD Radeon RX 7900 XTX', 'windows');
    expect(r.profile.vramPerGpuGb).toBe(24);
    expect(r.profile.systemRamGb).toBe(64);
  });

  it('ambiguous lspci 7900 XT/XTX never overstates VRAM', () => {
    const r = run(
      'OS:Linux\nRAM:31GB\nGPU:03:00.0 VGA compatible controller: Advanced Micro Devices, Inc. [AMD/ATI] Navi 31 [Radeon RX 7900 XT/7900 XTX/7900M] (rev c8);',
      'linux'
    );
    expect(r.profile.vramPerGpuGb).toBeLessThanOrEqual(24);
    expect(r.profile.vramPerGpuGb).not.toBe(31);
  });

  it('RTX 3050 Laptop + 16GB RAM -> 4 GB VRAM', () => {
    const r = run('OS:Windows\nRAM:16GB\nGPU:Intel UHD;NVIDIA GeForce RTX 3050 Laptop GPU', 'windows');
    expect(r.profile.vramPerGpuGb).toBe(4);
    expect(r.profile.systemRamGb).toBe(16);
  });

  it('Strix Halo 8060S + 128GB RAM -> unified 128 GB', () => {
    for (const gpu of [
      '[Radeon 8060S]',
      'c5:00.0 Display controller: Advanced Micro Devices, Inc. [AMD/ATI] Strix Halo [Radeon Graphics / Radeon 8050S Graphics / Radeon 8060S Graphics] (rev c1);',
    ]) {
      const r = run(`OS:Linux\nRAM:128GB\nGPU:${gpu}`, 'linux');
      expect(r.profile.unifiedMemory).toBe(true);
      expect(r.profile.systemRamGb).toBe(128);
      expect(r.profile.backend).not.toBe('cpu');
      expect(r.summary.gpuLabel).not.toMatch(/0 GB VRAM/);
    }
  });

  it('mixed RTX 4090 + RTX 3060 sums to 36 GB and is labelled honestly', () => {
    const r = run(
      'OS:Linux\nRAM:64GB\nGPU:NVIDIA GeForce RTX 4090, 24564 MiB\nNVIDIA GeForce RTX 3060, 12288 MiB',
      'linux'
    );
    expect(r.profile.vramPerGpuGb * r.profile.gpuCount).toBe(36);
    expect(r.summary.gpuLabel).toBe('RTX 4090 + RTX 3060 · 36 GB');
    expect(r.summary.gpuLabel).not.toContain('48');
  });

  it('identical multi-GPU rigs still read 2× ...', () => {
    const r = run(
      'OS:Linux\nRAM:128GB\nGPU:NVIDIA GeForce RTX 3090, 24576 MiB\nNVIDIA GeForce RTX 3090, 24576 MiB',
      'linux'
    );
    expect(r.profile.vramPerGpuGb * r.profile.gpuCount).toBe(48);
    expect(r.summary.gpuLabel).toMatch(/^2× /);
  });

  it('rounds free -g RAM to standard tiers (31 -> 32, 63 -> 64, 15 -> 16, 127 -> 128)', () => {
    for (const [raw, want] of [[31, 32], [63, 64], [15, 16], [127, 128], [20, 20]] as const) {
      const r = run(`OS:Linux\nRAM:${raw}GB\nGPU:NVIDIA GeForce RTX 3060, 12288 MiB`, 'linux');
      expect(r.summary.ramLabel).toBe(`${want} GB`);
    }
  });

  it('never prints "0 GB VRAM" for integrated GPUs on shared RAM', () => {
    const r = run(
      'OS:Linux\nRAM:63GB\nGPU:00:02.0 VGA compatible controller: Intel Corporation Meteor Lake-P [Intel Arc Graphics] (rev 08)',
      'linux'
    );
    expect(r.summary.gpuLabel).not.toMatch(/0 GB VRAM/);
    expect(r.summary.gpuLabel).toMatch(/Shared RAM/);
  });

  it('recognizes a discrete Radeon Pro on an Intel Mac', () => {
    const r = run(
      'OS:macOS\nCPU:Intel(R) Core(TM) i9-9980HK\nRAM:32GB\nGPU:AMD Radeon Pro 5500M',
      'macos'
    );
    expect(r.summary.gpuLabel).not.toBe('No dedicated GPU');
    expect(r.profile.vramPerGpuGb).toBeGreaterThan(0);
  });

  it('honours an explicit VRAM:<n>GB probe line (rocm-smi / registry)', () => {
    const r = run('OS:Linux\nRAM:64GB\nVRAM:16GB\nGPU:AMD Radeon RX 7800 XT', 'linux');
    expect(r.profile.vramPerGpuGb).toBe(16);
  });
});
