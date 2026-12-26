import { useEffect, useState } from 'react';
import { ArrowUpRight, Download, Heart } from 'lucide-react';

type PulseTab = 'gguf' | 'tts' | 'stt' | 'image';

interface PulseModel {
  id: string;
  downloads: number;
  likes: number;
  license: string;
}

const TABS: { id: PulseTab; label: string; query: string }[] = [
  { id: 'gguf', label: 'Top GGUF', query: 'filter=gguf' },
  { id: 'tts', label: 'Voice & TTS', query: 'pipeline_tag=text-to-speech' },
  { id: 'stt', label: 'Speech & STT', query: 'pipeline_tag=automatic-speech-recognition' },
  { id: 'image', label: 'Image & Video', query: 'pipeline_tag=text-to-image' },
];

const FALLBACK: Record<PulseTab, PulseModel[]> = {
  gguf: [
    { id: 'unsloth/Qwen4-35B-A3B-GGUF', downloads: 41200000, likes: 3120, license: 'apache-2.0' },
    { id: 'unsloth/gpt-oss-20b-GGUF', downloads: 18600000, likes: 1480, license: 'apache-2.0' },
    { id: 'bartowski/Llama-3.3-70B-Instruct-GGUF', downloads: 9400000, likes: 920, license: 'llama3.3' },
    { id: 'unsloth/gemma-3-12b-it-GGUF', downloads: 6100000, likes: 710, license: 'gemma' },
  ],
  tts: [
    { id: 'hexgrad/Kokoro-82M', downloads: 5300000, likes: 4100, license: 'apache-2.0' },
    { id: 'Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice', downloads: 2100000, likes: 1260, license: 'apache-2.0' },
    { id: 'k2-fsa/OmniVoice', downloads: 2970000, likes: 1847, license: 'apache-2.0' },
    { id: 'canopylabs/orpheus-3b-0.1-ft', downloads: 820000, likes: 740, license: 'apache-2.0' },
  ],
  stt: [
    { id: 'openai/whisper-large-v3-turbo', downloads: 7800000, likes: 2700, license: 'mit' },
    { id: 'openai/whisper-large-v3', downloads: 5200000, likes: 5100, license: 'apache-2.0' },
    { id: 'nvidia/parakeet-tdt-0.6b-v2', downloads: 3400000, likes: 1250, license: 'cc-by-4.0' },
    { id: 'Systran/faster-whisper-large-v3', downloads: 2900000, likes: 480, license: 'mit' },
  ],
  image: [
    { id: 'Qwen/Qwen-Image-2.1', downloads: 3600000, likes: 2480, license: 'apache-2.0' },
    { id: 'Wan-AI/Wan2.2-TI2V-5B', downloads: 1900000, likes: 1130, license: 'apache-2.0' },
    { id: 'black-forest-labs/FLUX.1-schnell', downloads: 1500000, likes: 4300, license: 'apache-2.0' },
    { id: 'stabilityai/stable-diffusion-xl-base-1.0', downloads: 1200000, likes: 6900, license: 'openrail++' },
  ],
};

const CACHE_TTL_MS = 15 * 60 * 1000;

function cacheKey(tab: PulseTab) {
  return `ow-hf-pulse-v1-${tab}`;
}

function readCache(tab: PulseTab): PulseModel[] | null {
  try {
    const raw = localStorage.getItem(cacheKey(tab));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { t: number; items: PulseModel[] };
    if (Date.now() - parsed.t > CACHE_TTL_MS || !Array.isArray(parsed.items) || parsed.items.length === 0) return null;
    return parsed.items;
  } catch {
    return null;
  }
}

function writeCache(tab: PulseTab, items: PulseModel[]) {
  try {
    localStorage.setItem(cacheKey(tab), JSON.stringify({ t: Date.now(), items }));
  } catch {
    /* storage unavailable */
  }
}

export function formatPulls(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B pulls`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M pulls`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K pulls`;
  return `${n} pulls`;
}

function formatLikes(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n);
}

const MODERATION_RE = /uncensored|abliterat|nsfw|lewd|erotica|heretic|jailbreak/i;
const MIN_LIKES = 50;

function parseModels(data: unknown): PulseModel[] {
  if (!Array.isArray(data)) return [];
  const out: PulseModel[] = [];
  for (const row of data) {
    if (!row || typeof row !== 'object') continue;
    const r = row as { id?: unknown; modelId?: unknown; downloads?: unknown; likes?: unknown; tags?: unknown };
    const id = typeof r.id === 'string' ? r.id : typeof r.modelId === 'string' ? r.modelId : null;
    if (!id || MODERATION_RE.test(id)) continue;
    const likes = typeof r.likes === 'number' ? r.likes : 0;
    if (likes < MIN_LIKES) continue;
    const tags = Array.isArray(r.tags) ? (r.tags as unknown[]) : [];
    const lic = tags.find((t) => typeof t === 'string' && t.startsWith('license:')) as string | undefined;
    out.push({
      id,
      downloads: typeof r.downloads === 'number' ? r.downloads : 0,
      likes,
      license: lic ? lic.slice(8) : 'unspecified',
    });
    if (out.length === 4) break;
  }
  return out;
}

export function LiveHuggingFacePulse() {
  const [tab, setTab] = useState<PulseTab>('gguf');
  const [live, setLive] = useState<Partial<Record<PulseTab, PulseModel[]>>>({});

  useEffect(() => {
    const cached = readCache(tab);
    if (cached) {
      setLive((prev) => ({ ...prev, [tab]: cached }));
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4500);
    const query = TABS.find((t) => t.id === tab)!.query;
    const url = `https://huggingface.co/api/models?${query}&sort=trendingScore&direction=-1&limit=20`;
    fetch(url, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data) => {
        const items = parseModels(data);
        if (items.length >= 2) {
          writeCache(tab, items);
          setLive((prev) => ({ ...prev, [tab]: items }));
        }
      })
      .catch(() => {
        /* keep curated fallback */
      })
      .finally(() => window.clearTimeout(timer));
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [tab]);

  const items = live[tab] ?? FALLBACK[tab];

  return (
    <section className="atlas-wrap atlas-pulse" aria-label="Trending on Hugging Face">
      <div className="grid gap-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
        <div className="atlas-pulse-head !mb-0 !gap-4 sm:!gap-6">
          <div className="flex items-center gap-3">
            <span className="atlas-pulse-dot" aria-hidden="true" />
            <h2 className="font-display">Trending on Hugging Face</h2>
          </div>
          <div className="atlas-pulse-tabs !gap-2" role="group" aria-label="Pulse modality">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={tab === t.id}
                onClick={() => setTab(t.id)}
                className="!min-h-[36px] !rounded-full !px-3 !py-1 !text-xs"
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <ul className="atlas-pulse-grid !gap-4 lg:!gap-6">
          {items.slice(0, 4).map((m) => {
            const [org, ...rest] = m.id.split('/');
            const name = rest.join('/') || org;
            return (
              <li key={m.id}>
                <a
                  href={`https://huggingface.co/${m.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${m.id} on Hugging Face (opens in new tab)`}
                  className="!gap-2 !rounded-xl !p-4"
                >
                  <small className="!text-xs">{rest.length ? org : 'huggingface'}</small>
                  <strong className="font-display">{name}</strong>
                  <span className="atlas-pulse-stats !gap-x-4 !gap-y-1 !text-xs tabular-nums">
                    <span className="!gap-1"><Download size={13} aria-hidden="true" /> {formatPulls(m.downloads)}</span>
                    <span className="!gap-1"><Heart size={13} aria-hidden="true" /> {formatLikes(m.likes)}</span>
                  </span>
                  <span className="atlas-pulse-foot">
                    <em className="!px-2 !py-1">{m.license}</em>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
