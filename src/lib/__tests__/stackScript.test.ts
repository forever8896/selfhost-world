import { execSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { ALL_MODELS, MODEL_BY_SLUG } from '../../data/models';
import { getPresetById } from '../hardwarePresets';
import { generateStackBundle, getModelWorkspaceRole, getRecommendedStacksForHardware } from '../stackScript';

describe('Local AI Stack Cart & Interface Launcher Engine', () => {
  const mac8 = getPresetById('apple-m1-8gb')!;
  const mac16 = getPresetById('apple-m2-16gb')!;
  const rtx4090 = getPresetById('nvidia-rtx-4090-24gb')!;
  const cpu16 = getPresetById('cpu-laptop-16gb')!;

  it('builds 5 hardware-adapted stacks for every tier from 8 GB laptop to RTX 4090', () => {
    for (const hw of [mac8, mac16, rtx4090, cpu16]) {
      const stacks = getRecommendedStacksForHardware(hw, ALL_MODELS);
      expect(stacks.length).toBeGreaterThanOrEqual(5);
      expect(stacks[0].interfaceId).toBe('openweights-studio');
      for (const s of stacks) {
        expect(s.modelSlugs.length).toBeGreaterThanOrEqual(2);
        for (const slug of s.modelSlugs) {
          expect(MODEL_BY_SLUG[slug]).toBeDefined();
        }
      }
    }
  });

  it('picks smaller models on 8 GB Mac, non-thinking fast models on CPU, and 32B models on RTX 4090', () => {
    const mac8Stacks = getRecommendedStacksForHardware(mac8, ALL_MODELS);
    const cpuStacks = getRecommendedStacksForHardware(cpu16, ALL_MODELS);
    const rtxStacks = getRecommendedStacksForHardware(rtx4090, ALL_MODELS);
    expect(mac8Stacks[0].modelSlugs).not.toContain('qwen3-32b');
    expect(cpuStacks[0].modelSlugs).toContain('llama-3-2-3b');
    expect(cpuStacks[0].modelSlugs).not.toContain('qwen3-4b');
    expect(rtxStacks[0].modelSlugs).toContain('qwen3-32b');
  });

  it('wires Chat, Whisper, Kokoro, and Nomic Embed directly into self-contained OpenWeights Studio', () => {
    const models = [
      MODEL_BY_SLUG['llama-3-2-3b'],
      MODEL_BY_SLUG['whisper-large-v3-turbo'],
      MODEL_BY_SLUG['kokoro-82m'],
      MODEL_BY_SLUG['nomic-embed-text-v1-5'],
    ];
    const bundle = generateStackBundle(models, 'openweights-studio', mac16);
    expect(bundle.downloadScript).toContain('ollama pull llama3.2:3b');
    expect(bundle.downloadScript).toContain('ollama pull nomic-embed-text:v1.5');
    expect(bundle.downloadScript).toContain('faster-whisper kokoro soundfile pypdf');
    expect(bundle.downloadScript).toContain("cat <<'OPENWEIGHTS_STUDIO_PY'");
    expect(bundle.downloadScript).toContain('OpenWeights Local Studio');
    expect(bundle.downloadScript).toContain('OW_CHAT_MODEL="llama3.2:3b"');
    expect(bundle.downloadScript).toContain('OW_EMBED_MODEL="nomic-embed-text:v1.5"');
    expect(bundle.oneLineCommand).toBe('bash ~/Downloads/setup-my-local-ai.sh');
    expect(bundle.openTarget).toBe('http://localhost:8080');
    expect(getModelWorkspaceRole(MODEL_BY_SLUG['whisper-large-v3-turbo'], 'openweights-studio').wiredInUi).toBe(true);
    expect(getModelWorkspaceRole(MODEL_BY_SLUG['kokoro-82m'], 'openweights-studio').wiredInUi).toBe(true);
    expect(getModelWorkspaceRole(MODEL_BY_SLUG['nomic-embed-text-v1-5'], 'openweights-studio').wiredInUi).toBe(true);
  });

  it('skips uv completely for chat-only OpenWeights Studio stacks', () => {
    const linuxCpu = { ...cpu16, os: 'linux' as const };
    const bundle = generateStackBundle([MODEL_BY_SLUG['llama-3-2-3b']], 'openweights-studio', linuxCpu);
    expect(bundle.downloadScript).not.toContain('astral.sh/uv');
    expect(bundle.downloadScript).toContain('python3 "$HOME/.openweights/studio.py"');
  });

  it('generates de-bloated Open WebUI launch without calendar/automation tools or bare pip', () => {
    const models = [MODEL_BY_SLUG['qwen3-8b'], MODEL_BY_SLUG['whisper-large-v3-turbo'], MODEL_BY_SLUG['kokoro-82m']];
    const bundle = generateStackBundle(models, 'open-webui', mac16);
    expect(bundle.oneLineCommand).toContain('ollama pull');
    expect(bundle.oneLineCommand).toContain('astral.sh/uv/install.sh');
    expect(bundle.oneLineCommand).toContain('export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$PATH"');
    expect(bundle.oneLineCommand).not.toMatch(/(?:^|&&\s*)pip install/);
    expect(bundle.oneLineCommand).toContain('ENABLE_CALENDAR=false');
    expect(bundle.oneLineCommand).toContain('ENABLE_AUTOMATIONS=false');
    expect(bundle.oneLineCommand).toContain('WEBUI_AUTH=false');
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

  it('generates native Windows PowerShell commands without bash && or bare pip when OS is windows', () => {
    const winPc = { ...rtx4090, os: 'windows' as const };
    const bundle = generateStackBundle(
      [MODEL_BY_SLUG['qwen3-32b'], MODEL_BY_SLUG['whisper-large-v3-turbo']],
      'openweights-studio',
      winPc
    );
    expect(bundle.scriptFilename).toBe('setup-my-local-ai.ps1');
    expect(bundle.downloadScript).toContain('winget install');
    expect(bundle.downloadScript).toContain('astral.sh/uv/install.ps1');
    expect(bundle.downloadScript).toContain('Set-Content -Encoding UTF8');
    expect(bundle.oneLineCommand).toContain('setup-my-local-ai.ps1');
    expect(bundle.oneLineCommand).not.toContain('&&');
    expect(bundle.downloadScript).not.toContain('curl -fsSL');
    expect(bundle.downloadScript).not.toMatch(/(?:^|;\s*)pip install/);
  });

  it('produces valid bash syntax across all 6 interfaces on Linux and macOS', () => {
    const linuxCpu = { ...cpu16, os: 'linux' as const };
    const models = [
      MODEL_BY_SLUG['llama-3-2-3b'],
      MODEL_BY_SLUG['nomic-embed-text-v1-5'],
      MODEL_BY_SLUG['whisper-large-v3-turbo'],
      MODEL_BY_SLUG['kokoro-82m'],
    ];
    for (const hw of [linuxCpu, mac16]) {
      for (const iface of ['openweights-studio', 'open-webui', 'lm-studio', 'anythingllm', 'opencode', 'custom-web-ui'] as const) {
        const bundle = generateStackBundle(models, iface, hw);
        execSync('bash -n', { input: bundle.oneLineCommand });
        execSync('bash -n', { input: bundle.downloadScript });
      }
    }
  });
});
