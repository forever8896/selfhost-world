import { describe, expect, it } from 'vitest';
import { DEFAULT_PAIRING_PREFS, getPresetById } from '../hardwarePresets';
import { getModelBySlug } from '../../data/models';
import {
  HYBRID_GOAL_CHIPS,
  HYBRID_INTERFACE_CHIPS,
  LOCAL_WEBGPU_MODEL_ID,
  isWebGpuAvailable,
  routeHybridIntent,
  routeUserQuery,
  type ConciergeRecommendation,
} from '../concierge';

const mac16 = getPresetById('apple-m2-16gb')!;
const rtx4090 = getPresetById('nvidia-rtx-4090-24gb')!;
const cpuLaptop = getPresetById('cpu-laptop-16gb')!;
const mac8 = getPresetById('apple-m1-8gb')!;

function expectVerifiedStack(res: ConciergeRecommendation) {
  expect(res.stackModelSlugs.length).toBeGreaterThan(0);
  for (const slug of res.stackModelSlugs) {
    expect(getModelBySlug(slug), `unknown slug ${slug}`).toBeDefined();
  }
  expect(new Set(res.stackModelSlugs).size).toBe(res.stackModelSlugs.length);
  expect(res.stackRoles.map((r) => r.slug)).toEqual(res.stackModelSlugs);
  expect(res.recommendedAppTip.name.length).toBeGreaterThan(0);
  expect(res.recommendedAppTip.why.length).toBeGreaterThan(0);
  expect(res.estimatedTimeFeel.length).toBeGreaterThan(0);
}

describe('routeUserQuery — intent & tool-replacement routing', () => {
  it('routes transcription / Otter.ai queries to Whisper and transcription playbook', () => {
    const res = routeUserQuery(
      'I want to transcribe my meetings offline instead of paying for Otter.ai',
      mac16,
      DEFAULT_PAIRING_PREFS
    );
    expect(res.models.some((m) => m.model.slug === 'whisper-large-v3-turbo')).toBe(true);
    expect(res.playbooks.some((p) => p.slug === 'offline-meeting-transcripts')).toBe(true);
    expect(res.answer.toLowerCase()).toContain('transcri');
    expect(res.followUpChips).toHaveLength(3);
  });

  it('routes ElevenLabs / audiobook / TTS queries to Kokoro-82M and audiobook playbook', () => {
    const res = routeUserQuery(
      'Replace ElevenLabs to read articles aloud as an audiobook',
      mac16,
      DEFAULT_PAIRING_PREFS
    );
    expect(res.models[0]?.model.slug).toBe('kokoro-82m');
    expect(res.playbooks.some((p) => p.slug === 'natural-local-audiobooks')).toBe(true);
    expect(res.answer.toLowerCase()).toContain('audio');
  });

  it('routes private PDF / NotebookLM queries to local RAG guide and embedding/chat models', () => {
    const res = routeUserQuery(
      'Chat with my tax PDFs offline like NotebookLM',
      mac16,
      DEFAULT_PAIRING_PREFS
    );
    expect(res.models.some((m) => m.model.slug === 'nomic-embed-text-v1-5' || m.model.slug === 'qwen3-8b')).toBe(true);
    expect(res.guides.some((g) => g.slug === 'local-rag-and-privacy')).toBe(true);
    expect(res.answer.toLowerCase()).toContain('pdf');
  });

  it('routes coding / Cursor queries to fitting coding models and coding guide', () => {
    const res = routeUserQuery(
      'Replace Cursor and GitHub Copilot for Python coding locally',
      rtx4090,
      DEFAULT_PAIRING_PREFS
    );
    expect(res.models.some((m) => m.model.modality === 'coding')).toBe(true);
    expect(res.guides.some((g) => g.slug === 'local-coding-agents')).toBe(true);
    expect(res.answer.toLowerCase()).toContain('coding');
  });

  it('routes Midjourney / image generation queries to image models', () => {
    const res = routeUserQuery(
      'Make thumbnails locally instead of Midjourney or Flux',
      rtx4090,
      DEFAULT_PAIRING_PREFS
    );
    expect(res.models.some((m) => m.model.modality === 'image')).toBe(true);
    expect(res.answer.toLowerCase()).toContain('image');
  });

  it('routes screenshot / receipt OCR queries to vision models', () => {
    const res = routeUserQuery(
      'Scan receipts and screenshots with OCR privately',
      mac16,
      DEFAULT_PAIRING_PREFS
    );
    expect(res.models.some((m) => m.model.modality === 'vision')).toBe(true);
    expect(res.answer.toLowerCase()).toContain('receipt');
  });

  it('routes Sora / video queries to video models with an honest hardware note on modest laptops', () => {
    const res = routeUserQuery(
      'Generate videos like Sora on my laptop',
      mac16,
      DEFAULT_PAIRING_PREFS
    );
    expect(res.models.some((m) => m.model.modality === 'video')).toBe(true);
    expect(res.answer.toLowerCase()).toContain('video');
    expect(res.answer.toLowerCase()).toMatch(/slow|demanding|offload|gpu/);
  });

  it('routes ChatGPT replacement queries to fitting general LLMs', () => {
    const res = routeUserQuery(
      'Best private ChatGPT replacement for writing emails offline',
      mac16,
      DEFAULT_PAIRING_PREFS
    );
    expect(res.models.some((m) => m.model.modality === 'llm')).toBe(true);
    expect(res.answer.toLowerCase()).toContain('chatgpt');
  });
});

describe('routeUserQuery — hardware extraction & fallbacks', () => {
  it('detects 8GB MacBook Air in natural language and returns apple-m1-8gb', () => {
    const res = routeUserQuery(
      'What can my 8GB MacBook Air actually run?',
      rtx4090,
      DEFAULT_PAIRING_PREFS
    );
    expect(res.detectedHardware?.id).toBe('apple-m1-8gb');
    expect(res.answer).toContain(res.detectedHardware!.shortName);
    expect(res.playbooks.some((p) => p.runsOnAlmostAnything)).toBe(true);
  });

  it('detects RTX 4090 and dual 3090 rigs from free-form text', () => {
    const single = routeUserQuery(
      'Best coding model for an RTX 4090',
      mac16,
      DEFAULT_PAIRING_PREFS
    );
    expect(single.detectedHardware?.id).toBe('nvidia-rtx-4090-24gb');

    const dual = routeUserQuery(
      'I have dual 3090 cards for local ChatGPT',
      mac16,
      DEFAULT_PAIRING_PREFS
    );
    expect(dual.detectedHardware?.id).toBe('nvidia-2x-3090-48gb');
  });

  it('detects old laptop with no GPU and routes to CPU profile', () => {
    const res = routeUserQuery(
      'I have an old laptop with no GPU, what runs smoothly?',
      rtx4090,
      DEFAULT_PAIRING_PREFS
    );
    expect(res.detectedHardware?.id).toBe('cpu-laptop-16gb');
    expect(res.playbooks.some((p) => p.runsOnAlmostAnything)).toBe(true);
  });

  it('handles empty or gibberish queries gracefully with beginner-friendly playbooks', () => {
    const empty = routeUserQuery('   ', mac16, DEFAULT_PAIRING_PREFS);
    expect(empty.playbooks.length).toBeGreaterThan(0);
    expect(empty.models.length).toBeGreaterThan(0);
    expect(empty.followUpChips).toHaveLength(3);

    const gibberish = routeUserQuery('zxqjkwp 98765 ???', mac16, DEFAULT_PAIRING_PREFS);
    expect(gibberish.playbooks.some((p) => p.runsOnAlmostAnything)).toBe(true);
    expect(gibberish.models.length).toBeGreaterThan(0);
    expect(gibberish.answer).not.toContain('Q4_K_M');
    expect(gibberish.answer).not.toContain('KV cache');
  });

  it('keeps beginner answers jargon-free and exposes WebGPU contract exports', () => {
    const res = routeUserQuery(
      'Transcribe my podcasts offline',
      mac16,
      DEFAULT_PAIRING_PREFS
    );
    expect(res.answer).not.toContain('Q4_K_M');
    expect(res.answer).not.toContain('KV cache');
    expect(res.mode).toBe('instant');
    expect(LOCAL_WEBGPU_MODEL_ID).toBe('Qwen2.5-0.5B-Instruct-q4f16_1-MLC');
    expect(typeof isWebGpuAvailable()).toBe('boolean');
  });
});


describe('routeHybridIntent — visual chips + free-text hybrid routing', () => {
  it('exposes the six goal chips and five established interface chips', () => {
    expect(HYBRID_GOAL_CHIPS.map((c) => c.id)).toEqual(['chat', 'coding', 'transcribe', 'voice', 'documents', 'creative']);
    expect(HYBRID_INTERFACE_CHIPS.map((c) => c.id)).toEqual(['auto', 'lm-studio', 'anythingllm', 'open-webui', 'opencode']);
  });

  it('returns a verified starter chat stack in LM Studio when nothing is selected', () => {
    const res = routeHybridIntent({ hardware: mac16, prefs: DEFAULT_PAIRING_PREFS });
    expectVerifiedStack(res);
    expect(res.resolvedGoals).toEqual(['chat']);
    expect(res.recommendedInterfaceId).toBe('lm-studio');
    expect(res.answer).toContain(mac16.shortName);
  });

  it('routes multi-chip chat + transcribe + voice mixes to LM Studio with dedicated companion apps', () => {
    const res = routeHybridIntent({
      selectedGoals: ['chat', 'transcribe', 'voice'],
      hardware: mac16,
      prefs: DEFAULT_PAIRING_PREFS,
    });
    expectVerifiedStack(res);
    expect(res.recommendedInterfaceId).toBe('lm-studio');
    expect(res.recommendedAppTip.name).toContain('LM Studio');
    const roles = Object.fromEntries(res.stackRoles.map((r) => [r.slug, r.roleLabel]));
    expect(roles['whisper-large-v3-turbo']).toBe('Transcribe');
    expect(roles['kokoro-82m']).toBe('Voice');
    expect(res.stackRoles.some((r) => r.goal === 'chat' && r.roleLabel === 'Chat')).toBe(true);
    expect(res.companionAppTips.some((t) => t.name.includes('Vibe'))).toBe(true);
    expect(res.companionAppTips.some((t) => t.name.includes('Audiblez'))).toBe(true);
  });

  it('merges free text with selected chips (code in VS Code + transcribe calls)', () => {
    const res = routeHybridIntent({
      selectedGoals: ['voice'],
      queryText: 'code in VS Code + transcribe calls on my 16 GB laptop',
      hardware: rtx4090,
      prefs: DEFAULT_PAIRING_PREFS,
    });
    expectVerifiedStack(res);
    expect(res.goalsFromText).toEqual(expect.arrayContaining(['coding', 'transcribe']));
    expect(res.resolvedGoals).toEqual(['coding', 'transcribe', 'voice']);
    expect(res.stackModelSlugs.some((s) => getModelBySlug(s)!.modality === 'coding')).toBe(true);
    expect(res.stackModelSlugs).toContain('whisper-large-v3-turbo');
    expect(res.stackModelSlugs).toContain('kokoro-82m');
    expect(res.recommendedInterfaceId).toBe('lm-studio');
    expect(res.companionAppTips.some((t) => /Cline|OpenCode/.test(t.name))).toBe(true);
  });

  it('routes coding-only mixes to the OpenCode / Cline / Aider interface with a fitted coder model', () => {
    const res = routeHybridIntent({
      selectedGoals: ['coding'],
      hardware: rtx4090,
      prefs: DEFAULT_PAIRING_PREFS,
    });
    expectVerifiedStack(res);
    expect(res.recommendedInterfaceId).toBe('opencode');
    expect(res.recommendedAppTip.name).toContain('OpenCode');
    const coder = res.models[0];
    expect(coder.model.modality).toBe('coding');
    expect(['runs-great', 'tight-fit']).toContain(coder.pairing.bestStatus);
    expect(['qwen3-coder-30b-a3b', 'qwen2-5-coder-32b', 'devstral-small-24b', 'qwen2-5-coder-14b', 'qwen2-5-coder-7b']).toContain(coder.model.slug);
  });

  it('routes free-text coding requests with no chips to the coding agent interface', () => {
    const res = routeHybridIntent({
      queryText: 'Replace Cursor and Copilot for my Python repo',
      hardware: rtx4090,
      prefs: DEFAULT_PAIRING_PREFS,
    });
    expect(res.resolvedGoals).toEqual(['coding']);
    expect(res.recommendedInterfaceId).toBe('opencode');
  });

  it('routes pure PDF vaults to AnythingLLM with an embedding model', () => {
    const res = routeHybridIntent({
      selectedGoals: ['documents'],
      hardware: mac16,
      prefs: DEFAULT_PAIRING_PREFS,
    });
    expectVerifiedStack(res);
    expect(res.recommendedInterfaceId).toBe('anythingllm');
    expect(res.stackModelSlugs).toContain('nomic-embed-text-v1-5');
    expect(res.stackRoles.some((r) => r.roleLabel === 'PDFs')).toBe(true);
  });

  it('shares one chat model across Chat + PDFs in AnythingLLM instead of duplicating it', () => {
    const res = routeHybridIntent({
      selectedGoals: ['chat', 'documents'],
      hardware: mac16,
      prefs: DEFAULT_PAIRING_PREFS,
    });
    expectVerifiedStack(res);
    expect(res.stackRoles[0].roleLabel).toBe('Chat + PDFs');
    expect(res.recommendedInterfaceId).toBe('anythingllm');
  });

  it('honors an explicit interface chip over the automatic pick', () => {
    const res = routeHybridIntent({
      selectedGoals: ['coding'],
      selectedInterface: 'lm-studio',
      hardware: rtx4090,
      prefs: DEFAULT_PAIRING_PREFS,
    });
    expect(res.recommendedInterfaceId).toBe('lm-studio');
    expect(res.recommendedAppTip.name).toContain('LM Studio');
  });

  it('picks up explicit app names from free text when the interface chip is on auto', () => {
    const res = routeHybridIntent({
      queryText: 'chat with my pdfs in AnythingLLM and transcribe meetings',
      hardware: mac16,
      prefs: DEFAULT_PAIRING_PREFS,
    });
    expect(res.resolvedGoals).toEqual(expect.arrayContaining(['documents', 'transcribe']));
    expect(res.recommendedInterfaceId).toBe('anythingllm');
  });

  it('is CPU-honest: picks fast non-thinking llama-3-2-3b for chat and says so', () => {
    const res = routeHybridIntent({
      selectedGoals: ['chat'],
      hardware: cpuLaptop,
      prefs: DEFAULT_PAIRING_PREFS,
    });
    expectVerifiedStack(res);
    expect(res.stackModelSlugs[0]).toBe('llama-3-2-3b');
    expect(res.answer.toLowerCase()).toContain('no dedicated gpu');
    expect(res.answer.toLowerCase()).toContain('non-thinking');
    expect(res.estimatedTimeFeel).toContain('Llama 3.2 3B');
  });

  it('detects CPU-only hardware from text and applies the non-thinking pick', () => {
    const res = routeHybridIntent({
      queryText: 'Chat with my tax PDFs on an old laptop with no GPU',
      hardware: rtx4090,
      prefs: DEFAULT_PAIRING_PREFS,
    });
    expect(res.detectedHardware?.id).toBe('cpu-laptop-16gb');
    expect(res.resolvedGoals).toContain('documents');
    expect(res.stackModelSlugs).toContain('llama-3-2-3b');
    expect(res.stackModelSlugs).toContain('nomic-embed-text-v1-5');
    expect(res.estimatedTimeFeel.length).toBeGreaterThan(0);
  });

  it('keeps small machines in memory: every everyday pick fits an 8 GB Mac', () => {
    const res = routeHybridIntent({
      selectedGoals: ['chat', 'transcribe', 'voice', 'documents'],
      hardware: mac8,
      prefs: DEFAULT_PAIRING_PREFS,
    });
    expectVerifiedStack(res);
    for (const { pairing } of res.models) {
      expect(['runs-great', 'tight-fit']).toContain(pairing.bestStatus);
    }
  });

  it('routes creative goals to a fitted image model with a matching app tip', () => {
    const res = routeHybridIntent({
      selectedGoals: ['creative'],
      hardware: rtx4090,
      prefs: DEFAULT_PAIRING_PREFS,
    });
    expectVerifiedStack(res);
    expect(res.models[0].model.modality).toBe('image');
    expect(res.companionAppTips.some((t) => t.name === 'ComfyUI')).toBe(true);
  });

  it('is deterministic for identical inputs', () => {
    const input = {
      selectedGoals: ['coding', 'transcribe'] as const,
      queryText: 'dictate notes',
      hardware: mac16,
      prefs: DEFAULT_PAIRING_PREFS,
    };
    const a = routeHybridIntent({ ...input, selectedGoals: [...input.selectedGoals] });
    const b = routeHybridIntent({ ...input, selectedGoals: [...input.selectedGoals] });
    expect(a).toEqual(b);
  });

  it('adds verified stack cards to legacy routeUserQuery results too', () => {
    const transcribe = routeUserQuery('Transcribe my meetings offline', mac16, DEFAULT_PAIRING_PREFS);
    expectVerifiedStack(transcribe);
    expect(transcribe.stackModelSlugs).toContain('whisper-large-v3-turbo');
    expect(transcribe.recommendedInterfaceId).not.toBe('lm-studio');

    const coding = routeUserQuery('Replace Cursor for Python coding', rtx4090, DEFAULT_PAIRING_PREFS);
    expect(coding.recommendedInterfaceId).toBe('opencode');

    const pdf = routeUserQuery('Chat with my tax PDFs offline', mac16, DEFAULT_PAIRING_PREFS);
    expect(pdf.recommendedInterfaceId).toBe('anythingllm');
  });
});

describe('router audit regressions (P1-3, P1-4, P1-7, P1-19)', () => {
  const modalities = (res: ConciergeRecommendation) => res.models.map((m) => m.model.modality);
  const slugs = (res: ConciergeRecommendation) => res.models.map((m) => m.model.slug);

  it('1: "I have an M1 MacBook Air 8GB and want to chat" -> chat model, never SDXL, M1 8GB detected', () => {
    const q = 'I have an M1 MacBook Air 8GB and want to chat';
    for (const res of [
      routeUserQuery(q, rtx4090, DEFAULT_PAIRING_PREFS),
      routeHybridIntent({ queryText: q, hardware: rtx4090, prefs: DEFAULT_PAIRING_PREFS }),
    ]) {
      expect(res.detectedHardware?.id).toBe('apple-m1-8gb');
      expect(res.resolvedGoals).toContain('chat');
      expect(res.resolvedGoals).not.toContain('creative');
      expect(slugs(res)).not.toContain('sdxl-1-0');
      expect(modalities(res)).not.toContain('image');
      expect(modalities(res)).not.toContain('video');
    }
  });

  it('"want" never matches "wan" and "video" never matches "ide"', () => {
    const want = routeUserQuery('I want a friendly assistant', mac16, DEFAULT_PAIRING_PREFS);
    expect(modalities(want)).not.toContain('video');
    const video = routeUserQuery('make a short video from text', mac16, DEFAULT_PAIRING_PREFS);
    expect(video.resolvedGoals).not.toContain('coding');
  });

  it('2: "make a short video from text" -> video model, not coding or image-only', () => {
    const q = 'make a short video from text';
    const legacy = routeUserQuery(q, rtx4090, DEFAULT_PAIRING_PREFS);
    expect(legacy.models[0].model.modality).toBe('video');
    expect(legacy.resolvedGoals).not.toContain('coding');
    const hybrid = routeHybridIntent({ queryText: q, hardware: rtx4090, prefs: DEFAULT_PAIRING_PREFS });
    expect(hybrid.models.some((m) => m.model.modality === 'video')).toBe(true);
    expect(hybrid.resolvedGoals).not.toContain('coding');
    expect(slugs(hybrid)).not.toContain('sdxl-1-0');
    expect(slugs(hybrid)).not.toContain('flux-1-dev');
  });

  it('3: "clone my voice for youtube narration" -> clone-capable, non-retired TTS (not Kokoro/Chatterbox)', () => {
    const q = 'clone my voice for youtube narration';
    const legacy = routeUserQuery(q, rtx4090, DEFAULT_PAIRING_PREFS);
    const hybrid = routeHybridIntent({ queryText: q, hardware: rtx4090, prefs: DEFAULT_PAIRING_PREFS });
    for (const res of [legacy, hybrid]) {
      expect(res.models.length).toBeGreaterThan(0);
      expect(slugs(res)).not.toContain('kokoro-82m');
      expect(slugs(res)).not.toContain('chatterbox-tts');
      expect(res.models.every((m) => !m.model.deprecatedNote)).toBe(true);
      expect(res.models[0].model.modality).toBe('audio');
      expect(['qwen3-tts-1-7b', 'orpheus-3b-tts', 'f5-tts']).toContain(res.models[0].model.slug);
    }
  });

  it('never recommends retired models for generic TTS queries', () => {
    const res = routeUserQuery('best tts for audiobooks', rtx4090, DEFAULT_PAIRING_PREFS);
    expect(res.models.every((m) => !m.model.deprecatedNote)).toBe(true);
    expect(slugs(res)).not.toContain('chatterbox-tts');
  });

  it('4: "read handwritten receipts" -> vision / OCR model, not text-only Llama 3.2', () => {
    const q = 'read handwritten receipts';
    const legacy = routeUserQuery(q, mac16, DEFAULT_PAIRING_PREFS);
    const hybrid = routeHybridIntent({ queryText: q, hardware: mac16, prefs: DEFAULT_PAIRING_PREFS });
    for (const res of [legacy, hybrid]) {
      expect(res.models[0].model.modality).toBe('vision');
      expect(slugs(res)).not.toContain('llama-3-2-3b');
    }
  });

  it('5: "build a discord bot" -> coding model + OpenCode', () => {
    const q = 'build a discord bot';
    const legacy = routeUserQuery(q, rtx4090, DEFAULT_PAIRING_PREFS);
    const hybrid = routeHybridIntent({ queryText: q, hardware: rtx4090, prefs: DEFAULT_PAIRING_PREFS });
    for (const res of [legacy, hybrid]) {
      expect(res.resolvedGoals).toEqual(['coding']);
      expect(res.models[0].model.modality).toBe('coding');
      expect(res.recommendedInterfaceId).toBe('opencode');
    }
  });

  it('6: "transcribe podcasts on old laptop" -> Whisper, not LM Studio, and keeps confirmed RTX 4090', () => {
    const q = 'transcribe podcasts on old laptop';
    const legacy = routeUserQuery(q, rtx4090, DEFAULT_PAIRING_PREFS);
    const hybrid = routeHybridIntent({ queryText: q, hardware: rtx4090, prefs: DEFAULT_PAIRING_PREFS });
    for (const res of [legacy, hybrid]) {
      expect(res.detectedHardware).toBeUndefined();
      expect(slugs(res)).toContain('whisper-large-v3-turbo');
      expect(res.recommendedInterfaceId).not.toBe('lm-studio');
    }
    expect(hybrid.companionAppTips.some((t) => /Vibe/.test(t.name))).toBe(true);
  });

  it('a generic "laptop" or "MacBook" never overrides confirmed hardware, explicit specs still do', () => {
    expect(routeUserQuery('chat on my laptop', rtx4090, DEFAULT_PAIRING_PREFS).detectedHardware).toBeUndefined();
    expect(routeUserQuery('chat on my cheap laptop', rtx4090, DEFAULT_PAIRING_PREFS).detectedHardware).toBeUndefined();
    expect(routeUserQuery('chat on my macbook', rtx4090, DEFAULT_PAIRING_PREFS).detectedHardware).toBeUndefined();
    expect(routeUserQuery('chat on CPU only', rtx4090, DEFAULT_PAIRING_PREFS).detectedHardware?.id).toBe('cpu-laptop-16gb');
    expect(routeUserQuery('chat on a 4090', mac16, DEFAULT_PAIRING_PREFS).detectedHardware?.id).toBe('nvidia-rtx-4090-24gb');
  });

  it('never picks LM Studio for stacks with no chat/coding model', () => {
    const base = { hardware: rtx4090, prefs: DEFAULT_PAIRING_PREFS };
    expect(routeHybridIntent({ ...base, selectedGoals: ['transcribe'] }).recommendedInterfaceId).not.toBe('lm-studio');
    expect(routeHybridIntent({ ...base, selectedGoals: ['voice'] }).recommendedInterfaceId).toBe('open-webui');
    expect(routeHybridIntent({ ...base, selectedGoals: ['creative'] }).recommendedInterfaceId).toBe('open-webui');
    expect(routeHybridIntent({ ...base, selectedGoals: ['chat', 'voice'] }).recommendedInterfaceId).toBe('lm-studio');
  });
});
