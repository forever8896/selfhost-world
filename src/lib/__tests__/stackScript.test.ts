import { execSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { ALL_MODELS, MODEL_BY_SLUG } from '../../data/models';
import { HARDWARE_PRESETS, getPresetById } from '../hardwarePresets';
import { buildLocalAiHtml } from '../localAiHtml';
import { generateStackBundle, getModelWorkspaceRole, getRecommendedStacksForHardware } from '../stackScript';
import { isThinkingByDefault } from '../plainEnglish';
import type { InterfaceChoiceId } from '../../types/cart';
import type { HostOS } from '../../types/hardware';

const ALL_IFACES: InterfaceChoiceId[] = ['lm-studio', 'anythingllm', 'open-webui', 'opencode', 'custom-web-ui'];
const OLLAMA_IFACES: InterfaceChoiceId[] = ['anythingllm', 'open-webui', 'opencode', 'custom-web-ui'];
const ALL_OSES: HostOS[] = ['macos', 'linux', 'windows'];

describe('Local AI Stack Cart & Interface Launcher Engine', () => {
  const mac8 = getPresetById('apple-m1-8gb')!;
  const mac16 = getPresetById('apple-m2-16gb')!;
  const rtx4090 = getPresetById('nvidia-rtx-4090-24gb')!;
  const cpu16 = getPresetById('cpu-laptop-16gb')!;
  const linuxCpu = { ...cpu16, os: 'linux' as const };

  const mixedCart = [
    MODEL_BY_SLUG['llama-3-2-3b'],
    MODEL_BY_SLUG['nomic-embed-text-v1-5'],
    MODEL_BY_SLUG['whisper-large-v3-turbo'],
    MODEL_BY_SLUG['kokoro-82m'],
  ];

  it('builds 5 hardware-adapted stacks for every tier from 8 GB laptop to RTX 4090', () => {
    for (const hw of [mac8, mac16, rtx4090, cpu16]) {
      const stacks = getRecommendedStacksForHardware(hw, ALL_MODELS);
      expect(stacks.length).toBeGreaterThanOrEqual(5);
      expect(stacks[0].interfaceId).toBe('lm-studio');
      for (const s of stacks) {
        expect(s.modelSlugs.length).toBeGreaterThanOrEqual(1);
        for (const slug of s.modelSlugs) {
          expect(MODEL_BY_SLUG[slug]).toBeDefined();
        }
      }
    }
  });

  it('picks smaller models on 8 GB Mac, non-thinking fast models on CPU, and large non-thinking models on RTX 4090', () => {
    const mac8Stacks = getRecommendedStacksForHardware(mac8, ALL_MODELS);
    const cpuStacks = getRecommendedStacksForHardware(cpu16, ALL_MODELS);
    const rtxStacks = getRecommendedStacksForHardware(rtx4090, ALL_MODELS);
    expect(mac8Stacks[0].modelSlugs).not.toContain('qwen3-32b');
    expect(cpuStacks[0].modelSlugs).toContain('llama-3-2-3b');
    expect(cpuStacks[0].modelSlugs).not.toContain('qwen3-4b');
    expect(rtxStacks[0].modelSlugs).toContain('gemma-3-27b');
  });

  it('only uses Ollama-tagged vision candidates (no internvl3 / pixtral)', () => {
    for (const hw of HARDWARE_PRESETS) {
      for (const s of getRecommendedStacksForHardware(hw, ALL_MODELS)) {
        expect(s.modelSlugs).not.toContain('internvl3-14b');
        expect(s.modelSlugs).not.toContain('pixtral-12b');
      }
    }
  });

  it('every recommended stack x every hardware preset pulls at least 1 Ollama model on Ollama interfaces', () => {
    for (const hw of HARDWARE_PRESETS) {
      for (const s of getRecommendedStacksForHardware(hw, ALL_MODELS)) {
        const models = s.modelSlugs.map((slug) => MODEL_BY_SLUG[slug]);
        const ifaces = OLLAMA_IFACES.includes(s.interfaceId) ? [s.interfaceId, ...OLLAMA_IFACES] : OLLAMA_IFACES;
        for (const iface of ifaces) {
          const bundle = generateStackBundle(models, iface, hw);
          expect(bundle.downloadScript, `${hw.id} / ${s.id} / ${iface}`).toMatch(/^ollama pull \S+$/m);
          expect(bundle.oneLineCommand, `${hw.id} / ${s.id} / ${iface}`).toContain('ollama pull ');
        }
        // The recommended stack's own models must be pullable (no fallback needed)
        if (OLLAMA_IFACES.includes(s.interfaceId)) {
          const bundle = generateStackBundle(models, s.interfaceId, hw);
          expect(bundle.downloadScript, `${hw.id} / ${s.id}`).not.toContain('No Ollama-ready chat model');
        }
      }
    }
  });

  it('never emits OLLAMA_ORIGINS, echo-only installers or LAN-exposed servers on any interface x OS', () => {
    for (const os of ALL_OSES) {
      const hw = { ...rtx4090, os };
      for (const iface of ALL_IFACES) {
        const bundle = generateStackBundle(mixedCart, iface, hw);
        for (const text of [bundle.oneLineCommand, bundle.downloadScript, bundle.customUiStarterHtml]) {
          expect(text, `${iface}/${os}`).not.toMatch(/OLLAMA_ORIGINS/);
          expect(text, `${iface}/${os}`).not.toContain('echo "Download LM Studio');
          expect(text, `${iface}/${os}`).not.toContain('echo "Download AnythingLLM');
          expect(text, `${iface}/${os}`).not.toContain('0.0.0.0');
          expect(text, `${iface}/${os}`).not.toContain('ENABLE_PERSISTENT_CONFIG');
          // Every http.server must be bound to loopback and serve a dedicated folder
          const servers = text.match(/http\.server[^\n;&]*/g) ?? [];
          for (const srv of servers) {
            expect(srv).toContain('--bind 127.0.0.1');
            expect(srv).toContain('--directory');
          }
        }
      }
    }
  });

  it('maps established companion apps honestly instead of installing unwired Python packages', () => {
    const bundle = generateStackBundle(mixedCart, 'anythingllm', mac16);
    expect(bundle.downloadScript).toContain('ollama pull llama3.2:3b');
    expect(bundle.downloadScript).toContain('ollama pull nomic-embed-text:v1.5');
    expect(bundle.downloadScript).not.toContain('studio.py');
    expect(bundle.downloadScript).toContain('Vibe');
    expect(bundle.downloadScript).toContain('Audiblez');
    expect(bundle.openTarget).toBe('AnythingLLM Desktop');
    expect(getModelWorkspaceRole(MODEL_BY_SLUG['nomic-embed-text-v1-5'], 'anythingllm').wiredInUi).toBe(true);
    expect(getModelWorkspaceRole(MODEL_BY_SLUG['whisper-large-v3-turbo'], 'lm-studio').wiredInUi).toBe(false);
    expect(getModelWorkspaceRole(MODEL_BY_SLUG['kokoro-82m'], 'lm-studio').wiredInUi).toBe(false);
  });

  it('installs AnythingLLM for real on every OS (official Linux installer, brew guard on macOS)', () => {
    const linux = generateStackBundle(mixedCart, 'anythingllm', linuxCpu);
    expect(linux.downloadScript).toContain('curl -fsSL https://cdn.anythingllm.com/latest/installer.sh | sh');
    const mac = generateStackBundle(mixedCart, 'anythingllm', mac16);
    expect(mac.downloadScript).toContain('command -v brew >/dev/null || {');
    expect(mac.downloadScript).toContain('brew install --cask anythingllm');
    const win = generateStackBundle(mixedCart, 'anythingllm', { ...rtx4090, os: 'windows' });
    expect(win.downloadScript).toContain('winget install -e --id MintplexLabs.AnythingLLM');
  });

  it('LM Studio always installs the app/CLI and emits real lms get pulls on every OS', () => {
    for (const os of ALL_OSES) {
      const hw = { ...mac16, os };
      for (const s of getRecommendedStacksForHardware(hw, ALL_MODELS)) {
        const models = s.modelSlugs.map((slug) => MODEL_BY_SLUG[slug]);
        const bundle = generateStackBundle(models, 'lm-studio', hw);
        expect(bundle.downloadScript, `${os}/${s.id}`).toMatch(/^lms get https:\/\/huggingface\.co\/\S+ -y$/m);
        expect(bundle.oneLineCommand, `${os}/${s.id}`).toContain('lms get https://huggingface.co/');
        expect(bundle.downloadScript).not.toContain('# Optional CLI pull');
        expect(bundle.downloadScript).not.toContain('astral.sh/uv');
      }
    }
    const everyday = generateStackBundle(
      [MODEL_BY_SLUG['gemma-3-12b'], MODEL_BY_SLUG['qwen2-5-vl-7b']],
      'lm-studio',
      linuxCpu
    );
    expect(everyday.downloadScript).toContain('lms get https://huggingface.co/ggml-org/gemma-3-12b-it-GGUF -y');
    expect(everyday.downloadScript).toContain('lms get https://huggingface.co/unsloth/Qwen2.5-VL-7B-Instruct-GGUF -y');
    expect(everyday.downloadScript).toContain('LM-Studio.AppImage');
    expect(everyday.downloadScript).toContain('--appimage-extract-and-run');
    expect(everyday.downloadScript).toContain('https://lmstudio.ai/install.sh');
    expect(everyday.oneLineCommand).not.toContain('or open the LM Studio desktop AppImage from');
    expect(everyday.openTarget).toBe('LM Studio Desktop → Chat');

    const mac = generateStackBundle([MODEL_BY_SLUG['qwen3-8b']], 'lm-studio', mac16);
    expect(mac.downloadScript).toContain('command -v brew >/dev/null || { echo "Homebrew is required');
    expect(mac.downloadScript).toContain('brew install --cask lm-studio');
    expect(mac.downloadScript).toContain('lms" bootstrap -y');
    expect(mac.downloadScript).toContain('open -a "LM Studio"');

    const win = generateStackBundle([MODEL_BY_SLUG['qwen3-8b']], 'lm-studio', { ...rtx4090, os: 'windows' });
    expect(win.downloadScript).toContain('winget install -e --id ElementLabs.LMStudio');
    expect(win.downloadScript).toContain('lms get https://huggingface.co/Qwen/Qwen3-8B-GGUF -y');
  });

  it('generates de-bloated, loopback-only Open WebUI launch with persistent settings', () => {
    const models = [MODEL_BY_SLUG['qwen3-8b'], MODEL_BY_SLUG['whisper-large-v3-turbo'], MODEL_BY_SLUG['kokoro-82m']];
    const bundle = generateStackBundle(models, 'open-webui', mac16);
    expect(bundle.oneLineCommand).toContain('ollama pull');
    expect(bundle.oneLineCommand).toContain('astral.sh/uv/install.sh');
    expect(bundle.oneLineCommand).toContain('export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$PATH"');
    expect(bundle.oneLineCommand).not.toMatch(/(?:^|&&\s*)pip install/);
    expect(bundle.oneLineCommand).toContain('ENABLE_CALENDAR=false');
    expect(bundle.oneLineCommand).toContain('ENABLE_AUTOMATIONS=false');
    expect(bundle.oneLineCommand).toContain('ENABLE_NOTES=false');
    expect(bundle.oneLineCommand).toContain('WEBUI_AUTH=false');
    expect(bundle.oneLineCommand).toContain('open-webui serve --host 127.0.0.1 --port 8080');
    expect(bundle.downloadScript).toContain('~1-2 GB of Python wheels');
    expect(bundle.downloadScript).toContain('command -v brew >/dev/null');
    expect(bundle.scriptFilename).toBe('setup-my-local-ai.sh');
    expect(bundle.openTarget).toBe('http://127.0.0.1:8080');
    expect(bundle.verdictTone).toBe('great');

    for (const os of ALL_OSES) {
      const b = generateStackBundle(models, 'open-webui', { ...rtx4090, os });
      expect(b.oneLineCommand).toContain('--host 127.0.0.1');
      expect(b.downloadScript).toContain('--host 127.0.0.1');
    }
  });

  it('Creator Open WebUI stack installs Ollama and pulls a vision model on every preset', () => {
    for (const hw of HARDWARE_PRESETS) {
      const creator = getRecommendedStacksForHardware(hw, ALL_MODELS).find((s) => s.id === 'creator-multimodal')!;
      const bundle = generateStackBundle(creator.modelSlugs.map((s) => MODEL_BY_SLUG[s]), 'open-webui', hw);
      expect(bundle.downloadScript, hw.id).toMatch(/ollama/);
      expect(bundle.downloadScript, hw.id).toMatch(/^ollama pull (qwen2\.5vl|gemma3|llama3\.2-vision)/m);
    }
  });

  it('serves the custom Web UI from ~/my-local-ai on 127.0.0.1 and the one-liner really writes local-ai.html', () => {
    const models = [MODEL_BY_SLUG['qwen3-8b']];
    const bundle = generateStackBundle(models, 'custom-web-ui', mac16);
    expect(bundle.oneLineCommand).toContain('mkdir -p "$HOME/my-local-ai"');
    expect(bundle.oneLineCommand).toContain('base64 --decode > "$HOME/my-local-ai/local-ai.html"');
    expect(bundle.oneLineCommand).toContain(
      'python3 -m http.server 5500 --bind 127.0.0.1 --directory "$HOME/my-local-ai"'
    );
    // No backgrounding `&` that would swallow the && chain
    expect(bundle.oneLineCommand).not.toMatch(/[^&>]&\s+python3/);
    expect(bundle.downloadScript).toContain('cat > "$HOME/my-local-ai/local-ai.html" <<\'HTML\'');
    expect(bundle.customUiStarterHtml).toContain('http://127.0.0.1:11434/v1');
    expect(bundle.customUiStarterHtml).toContain('qwen3:8b');
    expect(bundle.apiSnippet).toContain('/v1/chat/completions');
    expect(bundle.openTarget).toBe('http://127.0.0.1:5500');

    // The base64 payload decodes to exactly the starter HTML
    const b64 = bundle.oneLineCommand.match(/printf '%s' '([A-Za-z0-9+/=]+)'/)![1];
    expect(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)))).toBe(
      bundle.customUiStarterHtml
    );

    const win = generateStackBundle(models, 'custom-web-ui', { ...rtx4090, os: 'windows' });
    expect(win.downloadScript).toContain('py -3 -m http.server 5500 --bind 127.0.0.1 --directory "$d"');
    expect(win.downloadScript).toContain('$d = "$HOME\\my-local-ai"');
  });

  it('honours customUiPort and customUiHtml without touching unrelated text (e.g. RX 5500 XT)', () => {
    const rx5500 = { ...linuxCpu, name: 'AMD Radeon RX 5500 XT 8 GB' };
    const html = buildLocalAiHtml({ title: 'Mine', models: [{ name: 'Q', tag: 'qwen3:8b' }] });
    const bundle = generateStackBundle([MODEL_BY_SLUG['qwen3-8b']], 'custom-web-ui', rx5500, undefined, {
      customUiPort: 3000,
      customUiHtml: html,
    });
    expect(bundle.downloadScript).toContain('RX 5500 XT');
    expect(bundle.downloadScript).toContain('http.server 3000 --bind 127.0.0.1');
    expect(bundle.downloadScript).toContain('http://127.0.0.1:3000/local-ai.html');
    expect(bundle.downloadScript).not.toContain('http.server 5500');
    expect(bundle.downloadScript).toContain(html);
    expect(bundle.customUiStarterHtml).toBe(html);
  });

  it('OpenCode writes opencode.json wired to 127.0.0.1:11434/v1 with real context and launches without invalid -m flag', () => {
    const models = [MODEL_BY_SLUG['qwen3-coder-30b-a3b'], MODEL_BY_SLUG['nomic-embed-text-v1-5']];
    for (const os of ALL_OSES) {
      const bundle = generateStackBundle(models, 'opencode', { ...rtx4090, os });
      for (const text of [bundle.downloadScript, bundle.oneLineCommand]) {
        expect(text, os).toContain('opencode.json');
        expect(text, os).toContain('"baseURL":"http://127.0.0.1:11434/v1"');
        expect(text, os).toContain('"npm":"@ai-sdk/openai-compatible"');
        expect(text, os).toContain('"limit":{"context":32768,"output":8192}');
        expect(text, os).toContain('"model":"ollama/qwen3-coder-30b-ctx32k"');
        expect(text, os).toContain('ollama create qwen3-coder-30b-ctx32k -f');
        expect(text, os).not.toContain('opencode -m ');
        expect(text, os).not.toContain('nomic-embed-text-v1.5-ctx');
      }
    }
    const unix = generateStackBundle(models, 'opencode', mac16);
    expect(unix.downloadScript).toContain('mkdir -p "$HOME/.config/opencode"');
    expect(unix.downloadScript).toContain('opencode.json.bak');
    expect(unix.oneLineCommand.endsWith('&& opencode')).toBe(true);
    const win = generateStackBundle(models, 'opencode', { ...rtx4090, os: 'windows' });
    expect(win.downloadScript).toContain('$env:USERPROFILE\\.config\\opencode');
    expect(win.oneLineCommand.endsWith('; opencode')).toBe(true);
    expect(win.downloadScript).not.toMatch(/npm install -g opencode-ai }; \$env:OLLAMA_HOST/);
    expect(getModelWorkspaceRole(MODEL_BY_SLUG['nomic-embed-text-v1-5'], 'opencode').wiredInUi).toBe(false);
  });

  it('OpenCode skips non-tool and tiny <=4B models (like Gemma 3 and Llama 3.2 3B) and pulls a 7B+ coder fallback', () => {
    const badForOpencode = [MODEL_BY_SLUG['gemma-3-12b'], MODEL_BY_SLUG['llama-3-2-3b']];
    const macAir24 = { ...mac16, systemRamGb: 24, memoryBandwidthGBs: 120 };
    const airBundle = generateStackBundle(badForOpencode, 'opencode', macAir24);
    expect(airBundle.oneLineCommand).toContain('ollama pull qwen2.5-coder:7b');
    expect(airBundle.oneLineCommand).toContain('ollama create qwen2.5-coder-7b-ctx16k -f');
    expect(airBundle.oneLineCommand).toContain('"model":"ollama/qwen2.5-coder-7b-ctx16k"');
    expect(airBundle.oneLineCommand).not.toContain('gemma3-12b-ctx');
    expect(airBundle.oneLineCommand).not.toContain('llama3.2-3b-ctx');
    expect(airBundle.oneLineCommand).not.toContain('opencode -m ');

    const macPro24 = getPresetById('apple-m4-pro-24gb')!;
    const proBundle = generateStackBundle(badForOpencode, 'opencode', macPro24);
    expect(proBundle.oneLineCommand).toContain('ollama pull qwen2.5-coder:14b');
    expect(proBundle.oneLineCommand).toContain('"model":"ollama/qwen2.5-coder-14b-ctx16k"');
  });

  it('uses LM Studio + native MLX on MacBook Air / 16GB Macs and reserves OpenCode for >=200 GB/s rigs', () => {
    const macAir24 = { ...mac16, id: 'apple-air-24gb', systemRamGb: 24, memoryBandwidthGBs: 120 };
    const airCoding = getRecommendedStacksForHardware(macAir24, ALL_MODELS).find((s) => s.id === 'coding-studio')!;
    expect(airCoding.interfaceId).toBe('lm-studio');
    expect(airCoding.modelSlugs).not.toContain('nomic-embed-text-v1-5');

    const airLmsBundle = generateStackBundle([MODEL_BY_SLUG['qwen2-5-coder-7b']], 'lm-studio', macAir24);
    expect(airLmsBundle.oneLineCommand).toContain('lms get https://huggingface.co/mlx-community/Qwen2.5-Coder-7B-Instruct-4bit -y');

    const pro24 = getPresetById('apple-m4-pro-24gb')!;
    const proCoding = getRecommendedStacksForHardware(pro24, ALL_MODELS).find((s) => s.id === 'coding-studio')!;
    expect(proCoding.interfaceId).toBe('opencode');
    expect(proCoding.modelSlugs).not.toContain('nomic-embed-text-v1-5');
  });

  it('Default Chat and Coding stacks avoid thinking-by-default models across hardware tiers', () => {
    const macAir24 = { ...mac16, id: 'apple-air-24gb', systemRamGb: 24, memoryBandwidthGBs: 120 };
    for (const hw of [cpu16, mac8, mac16, macAir24, getPresetById('apple-m4-pro-24gb')!, rtx4090]) {
      const stacks = getRecommendedStacksForHardware(hw, ALL_MODELS);
      for (const id of ['everyday-complete', 'coding-studio', 'private-research']) {
        const s = stacks.find((x) => x.id === id)!;
        for (const slug of s.modelSlugs) {
          expect(isThinkingByDefault(MODEL_BY_SLUG[slug]), `${hw.id} ${id} should not default to thinking model ${slug}`).toBe(false);
        }
      }
    }
  });

  it('generates reliable Windows PowerShell (Stop on error, PATH refresh, readiness loop, run hint)', () => {
    const winPc = { ...rtx4090, os: 'windows' as const };
    for (const iface of ALL_IFACES) {
      const bundle = generateStackBundle(
        [MODEL_BY_SLUG['qwen3-32b'], MODEL_BY_SLUG['whisper-large-v3-turbo']],
        iface,
        winPc
      );
      expect(bundle.scriptFilename).toBe('setup-my-local-ai.ps1');
      expect(bundle.downloadScript).toContain('# Run with: powershell -ExecutionPolicy Bypass -File .\\setup-my-local-ai.ps1');
      expect(bundle.downloadScript).toContain('$ErrorActionPreference = "Stop"');
      expect(bundle.oneLineCommand.startsWith('$ErrorActionPreference = "Stop"')).toBe(true);
      expect(bundle.downloadScript).toContain('winget install');
      expect(bundle.downloadScript).toContain('[Environment]::GetEnvironmentVariable("Path","Machine")');
      expect(bundle.oneLineCommand).not.toContain('&&');
      expect(bundle.downloadScript).not.toContain('curl -fsSL');
      expect(bundle.downloadScript).not.toMatch(/(?:^|;\s*)pip install/m);
      if (iface !== 'lm-studio') {
        expect(bundle.downloadScript).toContain('Invoke-RestMethod http://127.0.0.1:11434/api/version');
        expect(bundle.downloadScript).not.toContain('Start-Sleep -Seconds 2');
      }
    }
    const owui = generateStackBundle([MODEL_BY_SLUG['qwen3-32b']], 'open-webui', winPc);
    expect(owui.downloadScript).toContain('astral.sh/uv/install.ps1');
  });

  it('creates .lmstudio/.internal/temp and stops headless lms daemon before launching LM Studio Desktop', () => {
    const models = [MODEL_BY_SLUG['llama-3-2-3b']];
    for (const hw of [linuxCpu, mac16]) {
      const b = generateStackBundle(models, 'lm-studio', hw);
      expect(b.oneLineCommand).toContain('mkdir -p "$HOME/.lmstudio/.internal/temp"');
      expect(b.oneLineCommand).toContain('lms daemon down');
    }
    const win = generateStackBundle(models, 'lm-studio', { ...rtx4090, os: 'windows' });
    expect(win.oneLineCommand).toContain('.lmstudio\\.internal\\temp');
    expect(win.oneLineCommand).toContain('lms daemon down');
  });

  it('produces valid bash syntax across all 5 interfaces on Linux and macOS', () => {
    const recommended = getRecommendedStacksForHardware(rtx4090, ALL_MODELS);
    const carts = [mixedCart, ...recommended.map((s) => s.modelSlugs.map((slug) => MODEL_BY_SLUG[slug])), []];
    for (const hw of [linuxCpu, mac16]) {
      for (const iface of ALL_IFACES) {
        for (const models of carts) {
          const bundle = generateStackBundle(models, iface, hw);
          execSync('bash -n', { input: bundle.oneLineCommand });
          execSync('bash -n', { input: bundle.downloadScript });
        }
      }
    }
  });
});

describe('buildLocalAiHtml (single local-ai.html generator)', () => {
  it('escapes the title, JSON-escapes prompt/models and never uses innerHTML or OLLAMA_ORIGINS', () => {
    const html = buildLocalAiHtml({
      title: '<img src=x onerror=alert(1)>',
      accentHex: 'red;}</style><script>alert(1)</script>',
      systemPrompt: '</script><script>alert(2)</script>',
      models: [{ name: '</script>', tag: 'qwen3:8b' }],
    });
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('</script><script>alert(2)');
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(html).toContain('--accent: #c84b28');
    expect(html).not.toContain('innerHTML');
    expect(html).not.toContain('OLLAMA_ORIGINS');
    expect(html).toContain('res.ok');
    expect(html).toContain('Thinking...');
    expect(html).toContain('delta.reasoning');
    expect(html).toContain('reasoning_content');
  });

  it('produces runnable JavaScript', () => {
    const html = buildLocalAiHtml({ title: 'T', systemPrompt: "It's \"quoted\"\n", models: [] });
    const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
    expect(() => new Function(js)).not.toThrow();
  });
});
