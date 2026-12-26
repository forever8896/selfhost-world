#!/usr/bin/env node
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const MODELS_DIR = join(ROOT, 'src', 'data', 'models');
const OUT_FILE = join(ROOT, 'src', 'data', 'liveSignals.json');

const OPEN_WEIGHT_PREFIXES = [
  'qwen/',
  'meta-llama/',
  'deepseek/',
  'mistralai/',
  'google/gemma',
  'microsoft/phi',
  'nvidia/',
  'cohere/',
  'allenai/',
  'nousresearch/',
  'moonshotai/',
  'z-ai/',
  'minimax/',
  'bytedance/',
  'tencent/',
  'baidu/',
  'openrouter/auto',
];

function extractHfRepos() {
  const repos = new Set();
  for (const file of readdirSync(MODELS_DIR)) {
    if (!file.endsWith('.ts') || file === 'index.ts') continue;
    const src = readFileSync(join(MODELS_DIR, file), 'utf8');
    for (const match of src.matchAll(/hfRepo:\s*'([^']+)'/g)) {
      repos.add(match[1]);
    }
  }
  return [...repos].sort();
}

const MODERATION_RE = /uncensored|abliterat|nsfw|lewd|erotica|heretic|jailbreak/i;
const MIN_TRENDING_LIKES = 50;

async function fetchJson(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'OpenWeightsWiki-OpenDataSync/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeLicense(data) {
  if (!data) return null;
  if (typeof data.cardData?.license === 'string') return data.cardData.license;
  if (Array.isArray(data.cardData?.license) && data.cardData.license.length > 0) {
    return String(data.cardData.license[0]);
  }
  if (Array.isArray(data.tags)) {
    const tag = data.tags.find((t) => typeof t === 'string' && t.startsWith('license:'));
    if (tag) return tag.slice('license:'.length);
  }
  return null;
}

async function fetchRepoSignals(repos) {
  const byHfRepo = {};
  const batchSize = 5;
  let found = 0;

  for (let i = 0; i < repos.length; i += batchSize) {
    const batch = repos.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (repo) => {
        const data = await fetchJson(`https://huggingface.co/api/models/${repo}`);
        if (!data || typeof data !== 'object') return;
        found += 1;
        byHfRepo[repo] = {
          downloads: typeof data.downloads === 'number' ? data.downloads : 0,
          likes: typeof data.likes === 'number' ? data.likes : 0,
          trendingScore: typeof data.trendingScore === 'number' ? data.trendingScore : 0,
          license: normalizeLicense(data),
          pipelineTag: typeof data.pipeline_tag === 'string' ? data.pipeline_tag : null,
        };
      })
    );
    if (i + batchSize < repos.length) {
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  return { byHfRepo, found };
}

async function fetchTrendingCategory(query) {
  const url = `https://huggingface.co/api/models?${query}&sort=trendingScore&direction=-1&limit=24`;
  const list = await fetchJson(url, 12000);
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => {
      if (!item || typeof item.id !== 'string') return false;
      if (MODERATION_RE.test(item.id)) return false;
      const likes = typeof item.likes === 'number' ? item.likes : 0;
      return likes >= MIN_TRENDING_LIKES;
    })
    .slice(0, 8)
    .map((item) => ({
      id: item.id,
      downloads: typeof item.downloads === 'number' ? item.downloads : 0,
      likes: typeof item.likes === 'number' ? item.likes : 0,
      trendingScore: typeof item.trendingScore === 'number' ? item.trendingScore : 0,
      pipelineTag: typeof item.pipeline_tag === 'string' ? item.pipeline_tag : null,
    }));
}

async function fetchOpenRouterOpenWeightCount() {
  const json = await fetchJson('https://openrouter.ai/api/v1/models', 12000);
  if (!json || !Array.isArray(json.data)) return 0;
  let count = 0;
  for (const model of json.data) {
    const id = String(model?.id || '').toLowerCase();
    if (OPEN_WEIGHT_PREFIXES.some((prefix) => id.startsWith(prefix))) {
      count += 1;
    }
  }
  return count;
}

async function main() {
  const repos = extractHfRepos();
  console.log(`Syncing live open-data signals for ${repos.length} catalog HF repos...`);

  const [{ byHfRepo, found }, openRouterOpenWeightCount, gguf, tts, stt, image, video, music] =
    await Promise.all([
      fetchRepoSignals(repos),
      fetchOpenRouterOpenWeightCount(),
      fetchTrendingCategory('filter=gguf'),
      fetchTrendingCategory('pipeline_tag=text-to-speech'),
      fetchTrendingCategory('pipeline_tag=automatic-speech-recognition'),
      fetchTrendingCategory('pipeline_tag=text-to-image'),
      fetchTrendingCategory('pipeline_tag=text-to-video'),
      fetchTrendingCategory('pipeline_tag=text-to-audio'),
    ]);

  const payload = {
    syncedAt: new Date().toISOString(),
    openRouterOpenWeightCount,
    byHfRepo,
    trendingByCategory: {
      gguf,
      tts,
      stt,
      image,
      video,
      music,
    },
  };

  writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(
    `Wrote ${OUT_FILE}: ${found}/${repos.length} HF repos resolved, OpenRouter open-weight count=${openRouterOpenWeightCount}, trending=${
      gguf.length + tts.length + stt.length + image.length + video.length + music.length
    } items.`
  );
}

main().catch((err) => {
  console.error('sync-open-data failed:', err);
  process.exit(1);
});
