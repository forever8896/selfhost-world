#!/usr/bin/env node
/**
 * Reproducible Alpine Editorial Atlas art generation & WebP optimization pipeline.
 *
 * Uses Google Gemini Nano Banana (`gemini-nano-banana-3` or override via `NANO_BANANA_MODEL`)
 * with the Master Style Plate passed as a visual style reference for every subsequent plate.
 *
 * Usage:
 *   GEMINI_API_KEY=... node tools/generate-art.mjs --all
 *   GEMINI_API_KEY=... node tools/generate-art.mjs --only guide-quantization
 *   node tools/generate-art.mjs --optimize-only   # Re-optimizes existing source plates in public/art/
 *
 * Never hardcode GEMINI_API_KEY in source files.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(process.cwd());
const PUBLIC_ART = path.join(ROOT, 'public', 'art');
const MODEL = process.env.NANO_BANANA_MODEL || 'gemini-nano-banana-3';
const API_KEY = process.env.GEMINI_API_KEY || '';

export const STYLE_BIBLE = [
  'Modern Swiss mid-century editorial lithograph meets clean architectural risograph and flat matte gouache on fine uncoated warm cotton paper.',
  'Mineral Pigment palette strictly locked: warm stone #f5f3ee, espresso #161512, charcoal ink #141311, vermilion signal #a83b1c / #e86a42, botanical forest #175745 / #3db893, burnished ochre #8f5e11 / #e0a84b, ultramarine #1e3f8a, oxblood plum #7f2f4c.',
  'Zero text, zero letters, zero numbers, zero logos, zero watermarks, zero photographic realism, zero neon/cyberpunk/purple AI slop.',
].join(' ');

export const ASSET_MANIFEST = [
  {
    id: 'hero-light',
    out: 'hero/hero-light.webp',
    aspect: '16:9',
    maxWidth: 1600,
    maxKb: 160,
    quality: 82,
    prompt: `${STYLE_BIBLE} Wide Alpine Editorial Atlas light-mode panorama on clean warm stone #f5f3ee sky, upper-right matte vermilion sun disc with delicate halo ring, faceted sage/slate/ochre/evergreen peaks framing an open central valley, soft grainy dissolve into #f5f3ee at the bottom.`,
  },
  {
    id: 'hero-dark',
    out: 'hero/hero-dark.webp',
    aspect: '16:9',
    maxWidth: 1600,
    maxKb: 160,
    quality: 82,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Twilight dark-mode twin of the reference panorama on deep espresso #161512 sky, warm luminous terracotta-amber sun disc #e86a42 in upper-right third, nocturnal slate-teal and evergreen peaks with muted parchment snow and ochre sunlit edges dissolving into #111110 at the bottom.`,
  },
  {
    id: 'hero-mid-ridge',
    out: 'hero/mid-ridge.webp',
    aspect: '16:9',
    maxWidth: 1440,
    maxKb: 160,
    quality: 82,
    alphaKeyWhite: true,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Isolated mid-ground faceted sage/slate/ochre alpine ridge silhouettes flanking left and right edges, low central valley, on 100% pure flat #FFFFFF white sky for clean transparent alpha extraction.`,
  },
  {
    id: 'hero-near-pines',
    out: 'hero/near-pines.webp',
    aspect: '16:9',
    maxWidth: 1440,
    maxKb: 160,
    quality: 82,
    alphaKeyWhite: true,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Isolated foreground botanical evergreen pine treeline silhouettes (#175745 and #123c33) framing the lower left and right 30% on 100% pure flat #FFFFFF white sky for transparent parallax overlay.`,
  },
  {
    id: 'hw-apple',
    out: 'hardware/apple.webp',
    aspect: '4:3',
    maxWidth: 480,
    maxKb: 45,
    quality: 84,
    alphaKeyWhite: true,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Isometric architectural unibody aluminum laptop paired with a compact machined aluminum compute block, ultramarine #1e3f8a silicon accent, centered on pure flat #FFFFFF white background with zero floor shadow.`,
  },
  {
    id: 'hw-nvidia',
    out: 'hardware/nvidia.webp',
    aspect: '4:3',
    maxWidth: 480,
    maxKb: 45,
    quality: 84,
    alphaKeyWhite: true,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Isometric precision workstation dual-fan GPU shroud in matte charcoal with botanical forest #175745 accent bar and burnished ochre #a9711b PCIe edge connector, centered on pure flat #FFFFFF white background with zero floor shadow.`,
  },
  {
    id: 'hw-workstation',
    out: 'hardware/workstation.webp',
    aspect: '4:3',
    maxWidth: 480,
    maxKb: 45,
    quality: 84,
    alphaKeyWhite: true,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Isometric minimalist multi-GPU compute tower monolith in charcoal and stone steel with vertical intake louvers and oxblood plum #7f2f4c accent stripe, centered on pure flat #FFFFFF white background with zero floor shadow.`,
  },
  {
    id: 'hw-cpu',
    out: 'hardware/cpu.webp',
    aspect: '4:3',
    maxWidth: 480,
    maxKb: 45,
    quality: 84,
    alphaKeyWhite: true,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Isometric compact slim everyday laptop in warm stone-bronze and charcoal facets with burnished ochre #a9711b hinge accent, centered on pure flat #FFFFFF white background with zero floor shadow.`,
  },
  {
    id: 'guide-quantization',
    out: 'guides/quantization.webp',
    aspect: '16:9',
    maxWidth: 1024,
    maxKb: 70,
    quality: 80,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Editorial plate: layered geometric stone and mineral slabs compressing from wide 16-part parchment/slate blocks on the left into dense vermilion and forest architectural cubes on the right on #f5f3ee paper.`,
  },
  {
    id: 'guide-vram-kv-cache',
    out: 'guides/vram-kv-cache.webp',
    aspect: '16:9',
    maxWidth: 1024,
    maxKb: 70,
    quality: 80,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Editorial plate: architectural cutaway cross-section of a Swiss precision vessel filled with solid deep forest #175745 base weights, stacked burnished ochre #d6a256 wave bands, thin vermilion marker line, and stone headroom on #f5f3ee paper.`,
  },
  {
    id: 'guide-runtimes',
    out: 'guides/runtimes.webp',
    aspect: '16:9',
    maxWidth: 1024,
    maxKb: 70,
    quality: 80,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Editorial plate: interlocking Swiss mechanical railway switches and parallel precision tracks in ink, botanical forest, vermilion, ultramarine, and ochre on #f5f3ee cotton paper.`,
  },
  {
    id: 'guide-coding-agents',
    out: 'guides/coding-agents.webp',
    aspect: '16:9',
    maxWidth: 1024,
    maxKb: 70,
    quality: 80,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Editorial plate: isometric Swiss architect drafting desk with minimalist abstract charcoal blueprint linked by vermilion and forest signal paths to a compact brushed-stone local compute block on #f5f3ee paper.`,
  },
  {
    id: 'guide-rag-privacy',
    out: 'guides/rag-privacy.webp',
    aspect: '16:9',
    maxWidth: 1024,
    maxKb: 70,
    quality: 80,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Editorial plate: air-gapped Alpine stone library vault nestled in geometric evergreen foothills with indexed parchment folios and a closed vermilion perimeter contour ring on #f5f3ee paper.`,
  },
  {
    id: 'guide-multi-gpu',
    out: 'guides/multi-gpu.webp',
    aspect: '16:9',
    maxWidth: 1024,
    maxKb: 70,
    quality: 80,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Editorial plate: twin faceted alpine peaks bridged by a Swiss stone-and-vermilion suspension viaduct carrying balanced parallel ochre and ultramarine conduits between symmetric monolith towers on #f5f3ee paper.`,
  },
  {
    id: 'plate-library',
    out: 'plates/library.webp',
    aspect: '16:9',
    maxWidth: 1200,
    maxKb: 70,
    quality: 78,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Low-contrast dark espresso #161512 vignette: subtle warm stone archival index shelves and topographic arcs on right 40%, fading into solid #161512 across left 60%.`,
  },
  {
    id: 'plate-hardware',
    out: 'plates/hardware.webp',
    aspect: '16:9',
    maxWidth: 1200,
    maxKb: 70,
    quality: 78,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Low-contrast dark espresso #161512 vignette: subtle warm ochre/stone isometric silicon wafer grid and alpine elevation ridges on right 40%, fading into solid #161512 across left 60%.`,
  },
  {
    id: 'plate-guides',
    out: 'plates/guides.webp',
    aspect: '16:9',
    maxWidth: 1200,
    maxKb: 70,
    quality: 78,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Low-contrast dark espresso #161512 vignette: subtle warm stone elevation profile, dashed mountain pass route, and muted forest contours on right 40%, fading into solid #161512 across left 60%.`,
  },
  {
    id: 'plate-studio',
    out: 'plates/studio.webp',
    aspect: '16:9',
    maxWidth: 1200,
    maxKb: 70,
    quality: 78,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Low-contrast dark espresso #161512 vignette: subtle warm stone Swiss compass arcs and architectural grid with muted ochre intersection nodes on right 40%, fading into solid #161512 across left 60%.`,
  },
  {
    id: 'plate-compare',
    out: 'plates/compare.webp',
    aspect: '16:9',
    maxWidth: 1200,
    maxKb: 70,
    quality: 78,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Low-contrast dark espresso #161512 vignette: subtle warm stone geometric balance scales and twin elevation bars with muted plum/forest ticks on right 40%, fading into solid #161512 across left 60%.`,
  },
  {
    id: 'plate-playbooks',
    out: 'plates/playbooks.webp',
    aspect: '16:9',
    maxWidth: 1200,
    maxKb: 70,
    quality: 78,
    ref: 'hero-light',
    prompt: `${STYLE_BIBLE} Low-contrast dark espresso #161512 vignette: subtle warm stone field-manual compass dial, elevation contour map, and muted vermilion trail waypoints on right 40%, fading into solid #161512 across left 60%.`,
  },
];

function optimizeToWebp(inputPath, outPath, { maxWidth, maxKb, quality = 82, alphaKeyWhite = false }) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  let q = quality;
  while (q >= 48) {
    const args = [inputPath];
    if (alphaKeyWhite) {
      // Flood-fill corner white pixels cleanly into alpha, shave 1px fringe so dark cards have zero white halo
      args.push(
        '-alpha', 'set',
        '-fuzz', '9%',
        '-fill', 'none',
        '-draw', 'color 0,0 floodfill',
        '-draw', 'color 1,1 floodfill',
        '-channel', 'A',
        '-morphology', 'Erode', 'Disk:0.8',
        '-blur', '0x0.4',
        '+channel'
      );
    }
    args.push('-resize', `${maxWidth}x${maxWidth}>`, '-strip', '-quality', String(q), '-define', 'webp:method=6', outPath);
    execFileSync('convert', args, { stdio: 'pipe' });
    const kb = Math.ceil(fs.statSync(outPath).size / 1024);
    if (kb <= maxKb || q <= 50) {
      console.log(`  optimized ${path.relative(ROOT, outPath)} -> ${kb} KB (q=${q})`);
      return kb;
    }
    q -= 6;
  }
  return Math.ceil(fs.statSync(outPath).size / 1024);
}

async function generateWithGemini(asset, refPath) {
  if (!API_KEY) {
    throw new Error('GEMINI_API_KEY is required in environment to call Gemini API directly.');
  }
  const parts = [{ text: asset.prompt }];
  if (refPath && fs.existsSync(refPath)) {
    const b64 = fs.readFileSync(refPath).toString('base64');
    const mimeType = refPath.endsWith('.webp') ? 'image/webp' : refPath.endsWith('.png') ? 'image/png' : 'image/jpeg';
    parts.unshift({ inlineData: { mimeType, data: b64 } });
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(API_KEY)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseModalities: ['IMAGE'],
        imageConfig: { aspectRatio: asset.aspect },
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Gemini API ${res.status}: ${await res.text()}`);
  }
  const json = await res.json();
  const imgPart = json?.candidates?.[0]?.content?.parts?.find((p) => p?.inlineData?.data);
  if (!imgPart) throw new Error(`No image returned for ${asset.id}`);
  const tmpOut = path.join('/tmp', `ow-gen-${asset.id}.png`);
  fs.writeFileSync(tmpOut, Buffer.from(imgPart.inlineData.data, 'base64'));
  return tmpOut;
}

async function main() {
  const args = process.argv.slice(2);
  const onlyIdx = args.indexOf('--only');
  const onlyId = onlyIdx >= 0 ? args[onlyIdx + 1] : null;
  const optimizeOnly = args.includes('--optimize-only');

  const targets = onlyId ? ASSET_MANIFEST.filter((a) => a.id === onlyId) : ASSET_MANIFEST;
  if (targets.length === 0) {
    console.error(`Unknown asset id: ${onlyId}`);
    process.exit(1);
  }

  for (const asset of targets) {
    const outPath = path.join(PUBLIC_ART, asset.out);
    if (optimizeOnly) {
      if (!fs.existsSync(outPath)) {
        console.warn(`  skip missing ${asset.out}`);
        continue;
      }
      optimizeToWebp(outPath, outPath, asset);
      continue;
    }
    const refAsset = asset.ref ? ASSET_MANIFEST.find((a) => a.id === asset.ref) : null;
    const refPath = refAsset ? path.join(PUBLIC_ART, refAsset.out) : null;
    console.log(`Generating ${asset.id} via ${MODEL}...`);
    const rawPath = await generateWithGemini(asset, refPath);
    optimizeToWebp(rawPath, outPath, asset);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}
