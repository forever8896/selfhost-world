import liveSignalsData from '../data/liveSignals.json';

export interface LiveRepoSignal {
  downloads: number;
  likes: number;
  trendingScore: number;
  license: string | null;
  pipelineTag: string | null;
}

export interface TrendingModelPulseItem {
  id: string;
  downloads: number;
  likes: number;
  trendingScore: number;
  pipelineTag: string | null;
}

export type TrendingCategory = 'gguf' | 'tts' | 'stt' | 'image' | 'video' | 'music';

export interface LiveSignalsDataset {
  syncedAt: string;
  openRouterOpenWeightCount: number;
  byHfRepo: Record<string, LiveRepoSignal>;
  trendingByCategory: Record<TrendingCategory, TrendingModelPulseItem[]>;
}

const SNAPSHOT = liveSignalsData as LiveSignalsDataset;
const PULSE_CACHE_KEY = 'ow-wiki-live-trending-pulse-v1';
const PULSE_TTL_MS = 15 * 60 * 1000;

export function getLiveSignalForModel(hfRepo: string): LiveRepoSignal | undefined {
  return SNAPSHOT.byHfRepo[hfRepo];
}

export const LIVE_SIGNALS_SUMMARY = {
  syncedAt: SNAPSHOT.syncedAt,
  openRouterOpenWeightCount: SNAPSHOT.openRouterOpenWeightCount,
  trackedRepoCount: Object.keys(SNAPSHOT.byHfRepo).length,
  trendingByCategory: SNAPSHOT.trendingByCategory,
};

export function formatCompactDownloads(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return '0';
  if (count >= 1_000_000) {
    const val = count / 1_000_000;
    return `${val >= 10 ? Math.round(val) : val.toFixed(1)}M`;
  }
  if (count >= 1_000) {
    const val = count / 1_000;
    return `${val >= 10 ? Math.round(val) : val.toFixed(1)}K`;
  }
  return String(Math.round(count));
}

export interface LiveTrendingPulse {
  source: 'live' | 'snapshot';
  fetchedAt: string;
  items: TrendingModelPulseItem[];
}

export async function fetchLiveTrendingPulse(
  category: TrendingCategory = 'gguf'
): Promise<LiveTrendingPulse> {
  const fallback: LiveTrendingPulse = {
    source: 'snapshot',
    fetchedAt: SNAPSHOT.syncedAt,
    items: SNAPSHOT.trendingByCategory[category] ?? [],
  };

  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return fallback;
  }

  const cacheKey = `${PULSE_CACHE_KEY}:${category}`;
  try {
    const raw = window.localStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { savedAt?: number; pulse?: LiveTrendingPulse };
      if (
        typeof parsed.savedAt === 'number' &&
        Date.now() - parsed.savedAt < PULSE_TTL_MS &&
        parsed.pulse &&
        Array.isArray(parsed.pulse.items)
      ) {
        return parsed.pulse;
      }
    }
  } catch {
    // Ignore localStorage access errors.
  }

  const queryByCategory: Record<TrendingCategory, string> = {
    gguf: 'filter=gguf',
    tts: 'pipeline_tag=text-to-speech',
    stt: 'pipeline_tag=automatic-speech-recognition',
    image: 'pipeline_tag=text-to-image',
    video: 'pipeline_tag=text-to-video',
    music: 'pipeline_tag=text-to-audio',
  };

  try {
    const res = await fetch(
      `https://huggingface.co/api/models?${queryByCategory[category]}&sort=trendingScore&direction=-1&limit=8`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return fallback;
    const data = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(data)) return fallback;

    const items: TrendingModelPulseItem[] = data
      .filter((entry) => entry && typeof entry.id === 'string')
      .map((entry) => ({
        id: String(entry.id),
        downloads: typeof entry.downloads === 'number' ? entry.downloads : 0,
        likes: typeof entry.likes === 'number' ? entry.likes : 0,
        trendingScore: typeof entry.trendingScore === 'number' ? entry.trendingScore : 0,
        pipelineTag: typeof entry.pipeline_tag === 'string' ? entry.pipeline_tag : null,
      }));

    if (items.length === 0) return fallback;

    const pulse: LiveTrendingPulse = {
      source: 'live',
      fetchedAt: new Date().toISOString(),
      items,
    };

    try {
      window.localStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), pulse }));
    } catch {
      // Ignore storage quota errors.
    }

    return pulse;
  } catch {
    return fallback;
  }
}
