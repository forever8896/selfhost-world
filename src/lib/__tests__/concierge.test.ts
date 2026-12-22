import { describe, expect, it } from 'vitest';
import { DEFAULT_PAIRING_PREFS, getPresetById } from '../hardwarePresets';
import {
  LOCAL_WEBGPU_MODEL_ID,
  isWebGpuAvailable,
  routeUserQuery,
} from '../concierge';

const mac16 = getPresetById('apple-m2-16gb')!;
const rtx4090 = getPresetById('nvidia-rtx-4090-24gb')!;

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
