import type { ModelEntry, Modality } from '../../types/model';
import { LLM_GENERAL_MODELS } from './llm-general';
import { CODING_MODELS } from './coding';
import { REASONING_MODELS } from './reasoning';
import { VISION_MODELS } from './vision';
import { IMAGE_GEN_MODELS } from './image-gen';
import { AUDIO_MODELS } from './audio';
import { VIDEO_MODELS } from './video';
import { EMBEDDING_MODELS } from './embeddings';
import { EDGE_MODELS } from './edge';

export const ALL_MODELS: ModelEntry[] = [
  ...LLM_GENERAL_MODELS,
  ...CODING_MODELS,
  ...REASONING_MODELS,
  ...VISION_MODELS,
  ...IMAGE_GEN_MODELS,
  ...AUDIO_MODELS,
  ...VIDEO_MODELS,
  ...EMBEDDING_MODELS,
  ...EDGE_MODELS,
];

export const MODEL_BY_SLUG: Record<string, ModelEntry> = Object.fromEntries(
  ALL_MODELS.map((m) => [m.slug, m])
);

export function getModelBySlug(slug: string): ModelEntry | undefined {
  return MODEL_BY_SLUG[slug];
}

export function getModelsByModality(modality: Modality): ModelEntry[] {
  return ALL_MODELS.filter(
    (m) => m.modality === modality || m.secondaryModalities?.includes(modality)
  );
}
