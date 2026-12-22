import type { GuideEntry } from '../../types/guide';
import { GUIDE_QUANTIZATION } from './quantization';
import { GUIDE_VRAM_KV_CACHE } from './vram-kv-cache';
import { GUIDE_RUNTIMES } from './runtimes';
import { GUIDE_CODING_AGENTS } from './coding-agents';
import { GUIDE_RAG_PRIVACY } from './rag-privacy';
import { GUIDE_MULTI_GPU } from './multi-gpu';

export const ALL_GUIDES: GuideEntry[] = [
  GUIDE_QUANTIZATION,
  GUIDE_VRAM_KV_CACHE,
  GUIDE_RUNTIMES,
  GUIDE_CODING_AGENTS,
  GUIDE_RAG_PRIVACY,
  GUIDE_MULTI_GPU,
].filter((g): g is GuideEntry => Boolean(g));

export const GUIDE_BY_SLUG: Record<string, GuideEntry> = Object.fromEntries(
  ALL_GUIDES.map((g) => [g.slug, g])
);

export function getGuideBySlug(slug: string): GuideEntry | undefined {
  return GUIDE_BY_SLUG[slug];
}
