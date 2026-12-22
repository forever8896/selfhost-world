import { describe, expect, it } from 'vitest';
import { PLAYBOOKS, PLAYBOOK_BY_SLUG, getPlaybookBySlug } from '../playbooks';
import { MODEL_BY_SLUG } from '../models';
import { GUIDE_BY_SLUG } from '../guides';
import type { PlaybookDifficulty } from '../../types/playbook';

const VALID_ICONS = ['mic', 'volume', 'file-text', 'keyboard', 'message', 'code', 'eye', 'image'];
const VALID_DIFFICULTIES: PlaybookDifficulty[] = ['Beginner', 'Easy', 'Intermediate'];

const REQUIRED_PLAYBOOKS: Record<
  string,
  {
    icon: string;
    runsOnAlmostAnything: boolean;
    setupMinutes: number;
    difficulty: PlaybookDifficulty;
    primaryModelSlug: string;
    fallbackModelSlug: string;
    supportingModelSlugs?: string[];
    relatedGuideSlug: string;
    replacesTools: string[];
  }
> = {
  'offline-meeting-transcripts': {
    icon: 'mic',
    runsOnAlmostAnything: true,
    setupMinutes: 3,
    difficulty: 'Beginner',
    primaryModelSlug: 'whisper-large-v3-turbo',
    fallbackModelSlug: 'whisper-large-v3-turbo',
    supportingModelSlugs: ['whisper-large-v3'],
    relatedGuideSlug: 'choosing-a-runtime',
    replacesTools: ['Otter.ai', 'Rev', 'Descript'],
  },
  'natural-local-audiobooks': {
    icon: 'volume',
    runsOnAlmostAnything: true,
    setupMinutes: 3,
    difficulty: 'Beginner',
    primaryModelSlug: 'kokoro-82m',
    fallbackModelSlug: 'kokoro-82m',
    supportingModelSlugs: ['chatterbox-tts'],
    relatedGuideSlug: 'choosing-a-runtime',
    replacesTools: ['ElevenLabs', 'Speechify'],
  },
  'private-pdf-chat': {
    icon: 'file-text',
    runsOnAlmostAnything: true,
    setupMinutes: 5,
    difficulty: 'Beginner',
    primaryModelSlug: 'qwen3-8b',
    fallbackModelSlug: 'qwen3-4b',
    supportingModelSlugs: ['nomic-embed-text-v1-5', 'bge-m3'],
    relatedGuideSlug: 'local-rag-and-privacy',
    replacesTools: ['NotebookLM', 'ChatPDF', 'Adobe AI'],
  },
  'offline-voice-dictation': {
    icon: 'keyboard',
    runsOnAlmostAnything: true,
    setupMinutes: 2,
    difficulty: 'Beginner',
    primaryModelSlug: 'whisper-large-v3-turbo',
    fallbackModelSlug: 'whisper-large-v3-turbo',
    supportingModelSlugs: ['whisper-large-v3'],
    relatedGuideSlug: 'choosing-a-runtime',
    replacesTools: ['Wispr Flow', 'Superwhisper Pro'],
  },
  'private-everyday-chatgpt': {
    icon: 'message',
    runsOnAlmostAnything: true,
    setupMinutes: 3,
    difficulty: 'Beginner',
    primaryModelSlug: 'qwen3-8b',
    fallbackModelSlug: 'qwen3-4b',
    supportingModelSlugs: ['gemma-3-12b', 'qwen3-32b'],
    relatedGuideSlug: 'choosing-a-runtime',
    replacesTools: ['ChatGPT Plus', 'Claude Pro'],
  },
  'scan-screenshots-and-receipts': {
    icon: 'eye',
    runsOnAlmostAnything: true,
    setupMinutes: 3,
    difficulty: 'Easy',
    primaryModelSlug: 'qwen2-5-vl-7b',
    fallbackModelSlug: 'gemma-3-4b',
    relatedGuideSlug: 'quantization-explained',
    replacesTools: ['Cloud OCR', 'ChatGPT Vision'],
  },
  'offline-coding-copilot': {
    icon: 'code',
    runsOnAlmostAnything: false,
    setupMinutes: 5,
    difficulty: 'Easy',
    primaryModelSlug: 'qwen2-5-coder-7b',
    fallbackModelSlug: 'qwen3-4b',
    supportingModelSlugs: ['qwen2-5-coder-32b', 'qwen3-coder-30b-a3b'],
    relatedGuideSlug: 'local-coding-agents',
    replacesTools: ['GitHub Copilot', 'Cursor Cloud'],
  },
  'unlimited-local-images': {
    icon: 'image',
    runsOnAlmostAnything: false,
    setupMinutes: 5,
    difficulty: 'Easy',
    primaryModelSlug: 'flux-1-schnell',
    fallbackModelSlug: 'sdxl-1-0',
    supportingModelSlugs: ['flux-1-dev'],
    relatedGuideSlug: 'vram-kv-cache-math',
    replacesTools: ['Midjourney', 'Adobe Firefly'],
  },
};

describe('PLAYBOOKS catalog', () => {
  it('contains at least 8 unique playbooks with complete, beginner-friendly fields', () => {
    expect(PLAYBOOKS.length).toBeGreaterThanOrEqual(8);

    const slugs = new Set<string>();
    for (const playbook of PLAYBOOKS) {
      expect(slugs.has(playbook.slug), `Duplicate playbook slug: ${playbook.slug}`).toBe(false);
      slugs.add(playbook.slug);

      expect(playbook.slug).toMatch(/^[a-z0-9-]+$/);
      expect(playbook.title.trim().length).toBeGreaterThan(10);
      expect(playbook.shortTitle.trim().length).toBeGreaterThan(2);
      expect(playbook.hook.trim().length).toBeGreaterThan(20);
      expect(playbook.replacesTools.length).toBeGreaterThanOrEqual(1);
      expect(playbook.monthlySavings).toMatch(/\$/);
      expect(playbook.hardwareFloorLabel.trim().length).toBeGreaterThan(5);
      expect(playbook.setupMinutes).toBeGreaterThan(0);
      expect(playbook.setupMinutes).toBeLessThanOrEqual(30);
      expect(VALID_DIFFICULTIES).toContain(playbook.difficulty);
      expect(VALID_ICONS).toContain(playbook.icon);

      expect(playbook.bestGuiApp.name.trim().length).toBeGreaterThan(1);
      expect(playbook.bestGuiApp.url).toMatch(/^https:\/\//);
      expect(playbook.bestGuiApp.platforms.trim().length).toBeGreaterThan(1);
      expect(playbook.bestGuiApp.note.trim().length).toBeGreaterThan(10);

      expect(playbook.quickCli.label.trim().length).toBeGreaterThan(1);
      expect(playbook.quickCli.installCmd.trim().length).toBeGreaterThan(1);
      expect(playbook.quickCli.runCmd.trim().length).toBeGreaterThan(1);

      expect(playbook.steps.length, `${playbook.slug} needs >= 3 steps`).toBeGreaterThanOrEqual(3);
      for (const step of playbook.steps) {
        expect(step.title.trim().length).toBeGreaterThan(3);
        expect(step.detail.trim().length).toBeGreaterThan(15);
      }

      expect(
        playbook.realWorldExamples.length,
        `${playbook.slug} needs >= 3 examples`
      ).toBeGreaterThanOrEqual(3);
      for (const example of playbook.realWorldExamples) {
        expect(example.trim().length).toBeGreaterThan(15);
      }

      expect(playbook.tags.length).toBeGreaterThanOrEqual(5);
      expect(PLAYBOOK_BY_SLUG[playbook.slug]).toBe(playbook);
      expect(getPlaybookBySlug(playbook.slug)).toBe(playbook);
    }
  });

  it('references only canonical model slugs and guide slugs from the live catalogs', () => {
    for (const playbook of PLAYBOOKS) {
      expect(
        MODEL_BY_SLUG[playbook.primaryModelSlug],
        `${playbook.slug} has unknown primaryModelSlug: ${playbook.primaryModelSlug}`
      ).toBeDefined();

      if (playbook.fallbackModelSlug !== undefined) {
        expect(
          MODEL_BY_SLUG[playbook.fallbackModelSlug],
          `${playbook.slug} has unknown fallbackModelSlug: ${playbook.fallbackModelSlug}`
        ).toBeDefined();
      }

      for (const modelSlug of playbook.supportingModelSlugs ?? []) {
        expect(
          MODEL_BY_SLUG[modelSlug],
          `${playbook.slug} has unknown supportingModelSlug: ${modelSlug}`
        ).toBeDefined();
      }

      expect(
        GUIDE_BY_SLUG[playbook.relatedGuideSlug],
        `${playbook.slug} has unknown relatedGuideSlug: ${playbook.relatedGuideSlug}`
      ).toBeDefined();
    }
  });

  it('covers all 8 required everyday playbooks with the intended model and guide routing', () => {
    for (const [slug, expected] of Object.entries(REQUIRED_PLAYBOOKS)) {
      const playbook = PLAYBOOK_BY_SLUG[slug];
      expect(playbook, `Missing required playbook: ${slug}`).toBeDefined();
      expect(playbook!.icon).toBe(expected.icon);
      expect(playbook!.runsOnAlmostAnything).toBe(expected.runsOnAlmostAnything);
      expect(playbook!.setupMinutes).toBe(expected.setupMinutes);
      expect(playbook!.difficulty).toBe(expected.difficulty);
      expect(playbook!.primaryModelSlug).toBe(expected.primaryModelSlug);
      expect(playbook!.fallbackModelSlug).toBe(expected.fallbackModelSlug);
      expect(playbook!.supportingModelSlugs ?? []).toEqual(expected.supportingModelSlugs ?? []);
      expect(playbook!.relatedGuideSlug).toBe(expected.relatedGuideSlug);
      expect(playbook!.replacesTools).toEqual(expected.replacesTools);
    }
  });

  it('marks at least 4 playbooks as running on almost any laptop', () => {
    const universalCount = PLAYBOOKS.filter((playbook) => playbook.runsOnAlmostAnything).length;
    expect(universalCount).toBeGreaterThanOrEqual(4);
  });
});
