import type { HardwareProfile, PairingPreferences } from '../types/hardware';
import type { ModelEntry } from '../types/model';
import type { GuideEntry } from '../types/guide';
import type { PlaybookEntry } from '../types/playbook';
import type { ModelPairingResult } from '../types/hardware';
import { PLAYBOOKS } from '../data/playbooks';
import { ALL_MODELS } from '../data/models';
import { ALL_GUIDES } from '../data/guides';
import { evaluateModelPairing } from './pairing';

export interface ConciergeRecommendation {
  answer: string;
  playbooks: PlaybookEntry[];
  models: Array<{ model: ModelEntry; pairing: ModelPairingResult }>;
  guides: GuideEntry[];
  detectedHardware?: HardwareProfile;
  followUpChips: string[];
}

// Contract stub — Task 15 (ow-helium) replaces this file with the full hybrid Semantic + WebGPU LLM router.
export function routeUserQuery(
  _query: string,
  hardware: HardwareProfile,
  prefs: PairingPreferences
): ConciergeRecommendation {
  const models = ALL_MODELS.slice(0, 2).map((model) => ({
    model,
    pairing: evaluateModelPairing(model, hardware, prefs),
  }));
  return {
    answer: 'Here are the best local AI workflows matched to your device.',
    playbooks: PLAYBOOKS.slice(0, 2),
    models,
    guides: ALL_GUIDES.slice(0, 1),
    followUpChips: ['Transcribe my meetings offline', 'Turn PDFs into an audiobook'],
  };
}

export function isWebGpuAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}
