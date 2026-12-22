import { describe, expect, it } from 'vitest';
import { ALL_MODELS, MODEL_BY_SLUG } from '../../data/models';
import { getPresetById } from '../hardwarePresets';
import { generateStackBundle, getRecommendedStacksForHardware } from '../stackScript';

describe('Local AI Stack Cart & Interface Launcher Engine', () => {
  const mac8 = getPresetById('apple-m1-8gb')!;
  const mac16 = getPresetById('apple-m2-16gb')!;
  const rtx4090 = getPresetById('nvidia-rtx-4090-24gb')!;
  const cpu16 = getPresetById('cpu-laptop-16gb')!;

  it('builds 5 hardware-adapted stacks for every tier from 8 GB laptop to RTX 4090', () => {
    for (const hw of [mac8, mac16, rtx4090, cpu16]) {
      const stacks = getRecommendedStacksForHardware(hw, ALL_MODELS);
      expect(stacks.length).toBeGreaterThanOrEqual(5);
      for (const s of stacks) {
        expect(s.modelSlugs.length).toBeGreaterThanOrEqual(2);
        for (const slug of s.modelSlugs) {
          expect(MODEL_BY_SLUG[slug]).toBeDefined();
        }
      }
    }
  });

  it('picks smaller models on 8 GB Mac and larger 32B models on RTX 4090', () => {
    const mac8Stacks = getRecommendedStacksForHardware(mac8, ALL_MODELS);
    const rtxStacks = getRecommendedStacksForHardware(rtx4090, ALL_MODELS);
    expect(mac8Stacks[0].modelSlugs).not.toContain('qwen3-32b');
    expect(rtxStacks[0].modelSlugs).toContain('qwen3-32b');
  });

  it('generates an Open WebUI one-line command + downloadable script for macOS', () => {
    const models = [MODEL_BY_SLUG['qwen3-8b'], MODEL_BY_SLUG['whisper-large-v3-turbo'], MODEL_BY_SLUG['kokoro-82m']];
    const bundle = generateStackBundle(models, 'open-webui', mac16);
    expect(bundle.oneLineCommand).toContain('ollama pull');
    expect(bundle.oneLineCommand).toContain('faster-whisper');
    expect(bundle.oneLineCommand).toContain('kokoro');
    expect(bundle.oneLineCommand).toContain('open-webui serve');
    expect(bundle.scriptFilename).toBe('setup-my-local-ai.sh');
    expect(bundle.openTarget).toBe('http://localhost:8080');
    expect(bundle.verdictTone).toBe('great');
  });

  it('generates a custom single-file Web UI starter + CORS Ollama launch for build-your-own interface', () => {
    const models = [MODEL_BY_SLUG['qwen3-8b']];
    const bundle = generateStackBundle(models, 'custom-web-ui', mac16);
    expect(bundle.oneLineCommand).toContain('OLLAMA_ORIGINS="*"');
    expect(bundle.customUiStarterHtml).toContain('http://localhost:11434/v1/chat/completions');
    expect(bundle.apiSnippet).toContain('/v1/chat/completions');
  });

  it('generates Windows PowerShell script when OS is windows', () => {
    const winPc = { ...rtx4090, os: 'windows' as const };
    const bundle = generateStackBundle([MODEL_BY_SLUG['qwen3-32b']], 'anythingllm', winPc);
    expect(bundle.scriptFilename).toBe('setup-my-local-ai.ps1');
    expect(bundle.downloadScript).toContain('winget install');
  });
});
