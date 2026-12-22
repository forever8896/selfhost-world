export type PlaybookDifficulty = 'Beginner' | 'Easy' | 'Intermediate';

export interface PlaybookGuiOption {
  name: string;
  url: string;
  platforms: string;
  note: string;
}

export interface PlaybookCliOption {
  label: string;
  installCmd: string;
  runCmd: string;
}

export interface PlaybookStep {
  title: string;
  detail: string;
  command?: string;
}

export interface PlaybookEntry {
  slug: string;
  title: string;
  /** Ultra-short 5–8 word human promise shown on bento cards */
  shortTitle: string;
  /** 1-sentence plain-English hook with zero jargon */
  hook: string;
  /** Cloud subscriptions or paid apps this replaces (e.g., ["Otter.ai", "Rev"]) */
  replacesTools: string[];
  /** Typical monthly cost saved (e.g., "$16–$20/mo") */
  monthlySavings: string;
  /** True if even an 8 GB MacBook or regular CPU laptop runs this smoothly */
  runsOnAlmostAnything: boolean;
  /** Short hardware floor note (e.g., "Any laptop (2 GB RAM)") */
  hardwareFloorLabel: string;
  /** Realistic first-time setup duration in minutes */
  setupMinutes: number;
  difficulty: PlaybookDifficulty;
  /** Lucide icon hint key */
  icon: 'mic' | 'volume' | 'file-text' | 'keyboard' | 'message' | 'code' | 'eye' | 'image';
  /** Canonical primary model slug from ALL_MODELS */
  primaryModelSlug: string;
  /** Lighter fallback model slug for 8 GB / CPU machines */
  fallbackModelSlug?: string;
  /** Optional supporting model slugs (e.g., embedder for RAG) */
  supportingModelSlugs?: string[];
  /** Easiest point-and-click desktop GUI route (zero terminal required) */
  bestGuiApp: PlaybookGuiOption;
  /** Clean 1-command terminal alternative */
  quickCli: PlaybookCliOption;
  /** 3–4 dead-simple plain-English walkthrough steps */
  steps: PlaybookStep[];
  /** 3 concrete everyday ideas a beginner can try immediately */
  realWorldExamples: string[];
  /** Related guide slug from ALL_GUIDES */
  relatedGuideSlug: string;
  /** Natural-language search & concierge routing keywords */
  tags: string[];
}
