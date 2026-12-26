#!/usr/bin/env node
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MODELS_DIR = join(__dirname, '..', 'src', 'data', 'models');
const CONCURRENCY = 12;

function extractLinks() {
  const ollamaTags = new Set();
  const hfRepos = new Set();

  for (const file of readdirSync(MODELS_DIR)) {
    if (!file.endsWith('.ts') || file === 'index.ts') continue;
    const src = readFileSync(join(MODELS_DIR, file), 'utf8');
    for (const m of src.matchAll(/ollamaTag:\s*'([^']+)'/g)) {
      ollamaTags.add(m[1]);
    }
    for (const m of src.matchAll(/(?:hfRepo|hfGgufRepo|mlxRepo):\s*'([^']+)'/g)) {
      hfRepos.add(m[1]);
    }
  }

  return {
    ollamaTags: [...ollamaTags].sort(),
    hfRepos: [...hfRepos].sort(),
  };
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let next = 0;

  async function worker() {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await fn(items[idx]);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

async function checkOllamaTag(tag) {
  const url = `https://ollama.com/library/${tag}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'OpenWeightsWiki-LinkVerifier/1.0' },
    });
    return { kind: 'ollama', target: tag, status: res.status, ok: res.ok };
  } catch (err) {
    return { kind: 'ollama', target: tag, status: 0, ok: false, error: String(err?.message || err) };
  } finally {
    clearTimeout(timer);
  }
}

async function checkHfRepo(repo) {
  const url = `https://huggingface.co/api/models/${repo}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'OpenWeightsWiki-LinkVerifier/1.0' },
    });
    return { kind: 'hf', target: repo, status: res.status, ok: res.ok };
  } catch (err) {
    return { kind: 'hf', target: repo, status: 0, ok: false, error: String(err?.message || err) };
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const { ollamaTags, hfRepos } = extractLinks();
  console.log(`Checking ${ollamaTags.length} Ollama tags and ${hfRepos.length} Hugging Face repos...`);

  const [ollamaResults, hfResults] = await Promise.all([
    runPool(ollamaTags, CONCURRENCY, checkOllamaTag),
    runPool(hfRepos, CONCURRENCY, checkHfRepo),
  ]);

  const brokenOllama = ollamaResults.filter((r) => !r.ok);
  const brokenHf = hfResults.filter((r) => !r.ok);

  if (brokenOllama.length > 0) {
    console.error(`\nBroken Ollama tags (${brokenOllama.length}):`);
    for (const r of brokenOllama) {
      console.error(`  [${r.status}] ${r.target}${r.error ? ` (${r.error})` : ''}`);
    }
  }

  if (brokenHf.length > 0) {
    console.error(`\nBroken HF repos (${brokenHf.length}):`);
    for (const r of brokenHf) {
      console.error(`  [${r.status}] ${r.target}${r.error ? ` (${r.error})` : ''}`);
    }
  }

  console.log(
    `\nSummary: Ollama ${ollamaResults.length - brokenOllama.length}/${ollamaResults.length} OK (${brokenOllama.length} broken), ` +
      `HF ${hfResults.length - brokenHf.length}/${hfResults.length} OK (${brokenHf.length} broken).`
  );

  if (brokenOllama.length > 0 || brokenHf.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('verify-catalog-links failed:', err);
  process.exit(1);
});
