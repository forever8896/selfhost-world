#!/usr/bin/env node
/**
 * Reproducible Alpine Editorial Atlas art generation & Retina WebP pipeline.
 *
 * Uses Google Gemini Nano Banana 3 (`gemini-nano-banana-3`) directly via the Gemini API:
 *   - True 4K (`imageSize: "4K"`) 21:9 ultra-wide hero plates
 *   - True native RGBA transparency (`background: "transparent"`) — zero white-halo chroma-keying
 *   - Style-Bible Lock: every asset passes the locked Master Style Plate as inline visual reference
 *
 * Usage:
 *   GEMINI_API_KEY=... node tools/generate-art.mjs --only hero-far-light
 *   GEMINI_API_KEY=... node tools/generate-art.mjs --group hero
 *   GEMINI_API_KEY=... node tools/generate-art.mjs --all --concurrency 4
 *   node tools/generate-art.mjs --list
 *
 * Never hardcode GEMINI_API_KEY in source files.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(process.cwd());
const PUBLIC_ART = path.join(ROOT, 'public', 'art');
const MASTERS_DIR = process.env.NB3_MASTERS_DIR || '/tmp/nb3-masters';
const MODEL = process.env.NANO_BANANA_MODEL || 'gemini-nano-banana-3';
const API_KEY = process.env.GEMINI_API_KEY || '';

export const STYLE_BIBLE = [
  'Museum-grade modern Swiss mid-century editorial lithograph meets crisp architectural risograph and flat matte gouache on fine uncoated warm cotton paper (Swiss National Atlas, Stripe Press, Monocle aesthetic, modernized for 2026).',
  'Strictly locked Mineral Pigment palette: warm stone #f5f3ee, espresso #161512, charcoal ink #141311, vermilion signal #a83b1c / #e86a42, botanical forest #175745 / #3db893, burnished ochre #8f5e11 / #e0a84b, ultramarine #1e3f8a / #7aa2ff, oxblood plum #7f2f4c / #e07b9d.',
  'Razor-sharp geometric faceted ink-and-gouache draftsmanship, calm architectural poise, generous negative space.',
  'STRICTLY ZERO text, ZERO letters, ZERO words, ZERO numbers, ZERO watermarks, ZERO logos, ZERO photorealism, ZERO lens flare, ZERO neon glow, ZERO cyberpunk, ZERO purple/cyan AI slop.',
].join(' ');

export const ASSET_MANIFEST = [
  // ── 1. HERO 4K 21:9 TRUE 3-PLANE PARALLAX (LIGHT & DARK) ─────────────────
  {
    id: 'hero-far-light',
    group: 'hero',
    out: 'hero/hero-far-light.webp',
    aspect: '21:9',
    imageSize: '4K',
    maxWidth: 2880,
    maxKb: 260,
    quality: 88,
    prompt: `${STYLE_BIBLE} Ultra-wide 21:9 panoramic Alpine Editorial Atlas FAR BACKGROUND plate for LIGHT MODE — rich flat-matte Swiss alpine lithograph poster gouache (inspired by 1950s Swiss National Atlas and Matterhorn travel lithographs modernized for 2026, rich solid painted planes rather than thin outline drawings). Clean, serene, completely uncluttered warm architectural stone sky (#f5f3ee) with subtle warm uncoated cotton paper grain across the upper-center so dark charcoal headline text reads with >=10:1 contrast. In the upper-right third (around x=85%, y=30%), a crisp matte terracotta-vermilion sun disc (#c84b28) encircled by a delicate thin ochre hairline halo ring. Monumental, dramatic snow-capped faceted Alpine mountain massifs rising tall (up to 72% height) on the left and right flanks and descending steeply into a broad, open, sunlit misty central valley across the middle 42% of the frame. Rich, painterly flat-matte gouache facets in atmospheric misty sage (#9eb5aa), cool alpine slate-teal (#52776e), warm sunlit cream-parchment snow planes (#f7f2e4), rich burnished ochre sunlit rock faces (#d49d4f), and soft golden-stone atmospheric valley mist, with delicate architectural contour hairlines along the far edges. Rich painted mountain mass fills cleanly down to the bottom edge before gently misting into warm stone (#f5f3ee) at the very bottom 6%. IMPORTANT: Sky, sun disc, and monumental distant snow peaks ONLY — do NOT draw dark foreground pine trees (those will be composited as separate native-alpha foreground parallax planes).`,
  },
  {
    id: 'hero-far-dark',
    group: 'hero',
    out: 'hero/hero-far-dark.webp',
    aspect: '21:9',
    imageSize: '4K',
    maxWidth: 2880,
    maxKb: 260,
    quality: 88,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Exact twilight DARK MODE twin of the reference 21:9 Alpine panorama. Deep espresso twilight sky (#161512) completely open and uncluttered across the upper-center so warm alabaster (#f4f1ea) headline typography reads effortlessly. Keep the exact same mountain silhouette rhythm and wide central valley, with a warm luminous matte terracotta-amber sun disc (#e86a42) and delicate gold-ochre hairline halo ring in the upper-right third (x=84%, y=36%). Distant faceted Alpine peaks in nocturnal slate-teal (#2b453e), deep sage (#3c5c52), muted parchment-moonlit snow facets (#d8cfb8), and warm amber-ochre ridge highlights (#c28a3a). Softly dissolve the bottom edge into solid espresso (#111110). Distant sky and far mountain peaks ONLY — NO foreground pine trees.`,
  },
  {
    id: 'hero-mid-light',
    group: 'hero',
    out: 'hero/hero-mid-light.webp',
    aspect: '21:9',
    imageSize: '4K',
    background: 'transparent',
    maxWidth: 2880,
    maxKb: 220,
    quality: 88,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Native transparent RGBA midground parallax layer matching the reference 21:9 Alpine panorama for LIGHT MODE. Paint ONLY crisp geometric faceted mid-ground mountain ridges and rocky foothills in cool botanical slate-green (#3c665a), deep forest shadow (#1e4a3d), and sunlit burnished ochre facets (#c89242) along the lower-left 34% and lower-right 34% of the frame, sweeping down very low across the center valley floor (leaving the entire upper 65% and center completely 100% transparent empty alpha so the sky, sun disc, and headline shine through unobstructed). Razor-clean faceted gouache edges against pure transparent alpha, ZERO background sky, ZERO sun, ZERO haze fill in the transparent area.`,
  },
  {
    id: 'hero-mid-dark',
    group: 'hero',
    out: 'hero/hero-mid-dark.webp',
    aspect: '21:9',
    imageSize: '4K',
    background: 'transparent',
    maxWidth: 2880,
    maxKb: 220,
    quality: 88,
    ref: 'hero-far-dark',
    prompt: `${STYLE_BIBLE} Native transparent RGBA midground parallax layer matching the reference 21:9 twilight Alpine panorama for DARK MODE. Paint ONLY crisp geometric faceted nocturnal mid-ground mountain ridges in deep slate-pine (#1c3831), dark teal-charcoal shadow (#132520), and warm twilight ochre ridge highlights (#a9712b) along the lower-left 34% and lower-right 34% of the frame, dipping very low across the center valley (leaving the entire upper 65% and center 100% transparent empty alpha). Razor-clean edges against pure transparent alpha, ZERO background sky, ZERO haze fill in the transparent area.`,
  },
  {
    id: 'hero-near-light',
    group: 'hero',
    out: 'hero/hero-near-light.webp',
    aspect: '21:9',
    imageSize: '4K',
    background: 'transparent',
    maxWidth: 2880,
    maxKb: 220,
    quality: 88,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Native transparent RGBA foreground parallax layer matching the reference 21:9 Alpine panorama for LIGHT MODE. Paint ONLY stylized geometric Swiss-lithograph evergreen spruce and pine treeline silhouettes in deep botanical forest green (#175745, #123f35, and subtle ochre-lit needle facets #2a6e59) framing ONLY the far lower-left 28% and far lower-right 28% corners, sloping cleanly down toward the bottom edge with the entire center 44% and upper 60% completely 100% transparent empty alpha. Crisp architectural gouache silhouettes with clean edges on native alpha — ZERO sky, ZERO background box, ZERO mist over the transparent area.`,
  },
  {
    id: 'hero-near-dark',
    group: 'hero',
    out: 'hero/hero-near-dark.webp',
    aspect: '21:9',
    imageSize: '4K',
    background: 'transparent',
    maxWidth: 2880,
    maxKb: 220,
    quality: 88,
    ref: 'hero-far-dark',
    prompt: `${STYLE_BIBLE} Native transparent RGBA foreground parallax layer matching the reference 21:9 twilight Alpine panorama for DARK MODE. Paint ONLY stylized geometric Swiss-lithograph nocturnal evergreen spruce and pine treeline silhouettes in deep nocturnal pine (#0e2b24, #143b31, with delicate muted moonlight-sage needle facets #285649) framing ONLY the far lower-left 28% and far lower-right 28% corners, sloping cleanly down toward the bottom edge with the entire center 44% and upper 60% completely 100% transparent empty alpha. Crisp edges on native alpha — ZERO sky, ZERO mist over the transparent area.`,
  },

  // ── 2. HARDWARE OBJECTS (TRUE NATIVE RGBA 2K -> RETINA 768x576) ──────────
  {
    id: 'hw-apple',
    group: 'hardware',
    out: 'hardware/apple.webp',
    aspect: '4:3',
    imageSize: '2K',
    background: 'transparent',
    maxWidth: 768,
    maxKb: 65,
    quality: 88,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Standalone isometric architectural studio object on a 100% transparent background: a sleek machined unibody silver-stone laptop open at 110 degrees next to a compact anodized aluminum Mac Studio desktop cube, rendered in flat matte Swiss editorial gouache with fine charcoal ink drafting lines, subtle ultramarine (#1e3f8a) unified-silicon indicator accent, and warm stone metallic facets. Generous transparent margin around all sides, ZERO floor shadow, ZERO background rectangle.`,
  },
  {
    id: 'hw-nvidia',
    group: 'hardware',
    out: 'hardware/nvidia.webp',
    aspect: '4:3',
    imageSize: '2K',
    background: 'transparent',
    maxWidth: 768,
    maxKb: 65,
    quality: 88,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Standalone isometric architectural studio object on a 100% transparent background: a precision dual-axial-fan flagship discrete workstation GPU shroud in matte espresso-charcoal aluminum with crisp heatsink fins, a botanical forest green (#175745) geometric accent stripe, and a burnished ochre-gold (#b37a24) PCIe connector edge. Generous transparent margin around all sides, ZERO floor shadow, ZERO background rectangle.`,
  },
  {
    id: 'hw-workstation',
    group: 'hardware',
    out: 'hardware/workstation.webp',
    aspect: '4:3',
    imageSize: '2K',
    background: 'transparent',
    maxWidth: 768,
    maxKb: 65,
    quality: 88,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Standalone isometric architectural studio object on a 100% transparent background: a precision monolithic multi-GPU workstation compute tower in charcoal and warm stone brushed steel, with crisp vertical architectural intake louvers, machined aluminum handles, and a subtle oxblood plum (#7f2f4c) status bar. Generous transparent margin around all sides, ZERO floor shadow, ZERO background rectangle.`,
  },
  {
    id: 'hw-cpu',
    group: 'hardware',
    out: 'hardware/cpu.webp',
    aspect: '4:3',
    imageSize: '2K',
    background: 'transparent',
    maxWidth: 768,
    maxKb: 65,
    quality: 88,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Standalone isometric architectural studio object on a 100% transparent background: a compact slim everyday travel notebook computer in warm stone-taupe and matte charcoal facets with a burnished ochre (#a9711b) precision hinge accent and clean geometric keyboard grid. Generous transparent margin around all sides, ZERO floor shadow, ZERO background rectangle.`,
  },

  // ── 3. STARTER STACK CUSTOM EMBLEMS (TRUE NATIVE RGBA 2K -> 512x384) ─────
  {
    id: 'stack-everyday',
    group: 'stacks',
    out: 'stacks/everyday-complete.webp',
    aspect: '4:3',
    imageSize: '2K',
    background: 'transparent',
    maxWidth: 512,
    maxKb: 55,
    quality: 88,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Standalone isometric architectural editorial emblem on a 100% transparent background representing Everyday Local AI (Chat & Vision): a crisp warm-stone architectural dialogue card overlapping a geometric brass-and-vermilion (#a83b1c) optical aperture lens and fine compass crosshair. Generous transparent margin, ZERO floor shadow, ZERO text.`,
  },
  {
    id: 'stack-coding',
    group: 'stacks',
    out: 'stacks/coding-studio.webp',
    aspect: '4:3',
    imageSize: '2K',
    background: 'transparent',
    maxWidth: 512,
    maxKb: 55,
    quality: 88,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Standalone isometric architectural editorial emblem on a 100% transparent background representing Local Coding Studio: a compact matte charcoal precision terminal slate with crisp botanical forest green (#175745) abstract geometric bracket blocks and interlocking brass mechanical gear switches. Generous transparent margin, ZERO floor shadow, ZERO text.`,
  },
  {
    id: 'stack-research',
    group: 'stacks',
    out: 'stacks/private-research.webp',
    aspect: '4:3',
    imageSize: '2K',
    background: 'transparent',
    maxWidth: 512,
    maxKb: 55,
    quality: 88,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Standalone isometric architectural editorial emblem on a 100% transparent background representing Private Document Research & RAG: a neatly stacked architectural folio of warm parchment dossiers bound with an ultramarine (#1e3f8a) index ribbon and a burnished ochre (#a9711b) precision magnifying loupe resting beside it. Generous transparent margin, ZERO floor shadow, ZERO text.`,
  },
  {
    id: 'stack-creator',
    group: 'stacks',
    out: 'stacks/creator-multimodal.webp',
    aspect: '4:3',
    imageSize: '2K',
    background: 'transparent',
    maxWidth: 512,
    maxKb: 55,
    quality: 88,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Standalone isometric architectural editorial emblem on a 100% transparent background representing Local Creative Studio (Images, Audio & Voice): a matte oxblood plum (#7f2f4c) and warm stone analog studio acoustic wave prism paired with a framed geometric color-swatched gouache print plate and brass dial. Generous transparent margin, ZERO floor shadow, ZERO text.`,
  },
  {
    id: 'stack-custom',
    group: 'stacks',
    out: 'stacks/build-your-own.webp',
    aspect: '4:3',
    imageSize: '2K',
    background: 'transparent',
    maxWidth: 512,
    maxKb: 55,
    quality: 88,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Standalone isometric architectural editorial emblem on a 100% transparent background representing Custom Local Web App & API: modular interlocking architectural drafting tiles in warm stone, charcoal ink, burnished ochre (#a9711b), and vermilion (#a83b1c) snapping together like a Swiss modular grid instrument. Generous transparent margin, ZERO floor shadow, ZERO text.`,
  },

  // ── 4. 6 GUIDE EDITORIAL PLATES (2K 16:9 -> RETINA 1440x810) ─────────────
  {
    id: 'guide-quantization',
    group: 'guides',
    out: 'guides/quantization.webp',
    aspect: '16:9',
    imageSize: '2K',
    maxWidth: 1440,
    maxKb: 110,
    quality: 86,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Wide 16:9 Swiss editorial book-cover plate on warm stone cotton paper (#f5f3ee): architectural perspective of precision layered mineral slabs compressing progressively from left to right — tall 16-part ultramarine and parchment slabs on the left condensing smoothly into compact, dense botanical forest (#175745) and vermilion (#a83b1c) calibrated architectural cubes on the right, with fine drafting ruler ticks along the base.`,
  },
  {
    id: 'guide-vram-kv-cache',
    group: 'guides',
    out: 'guides/vram-kv-cache.webp',
    aspect: '16:9',
    imageSize: '2K',
    maxWidth: 1440,
    maxKb: 110,
    quality: 86,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Wide 16:9 Swiss editorial book-cover plate on warm stone cotton paper (#f5f3ee): crisp architectural cutaway cross-section of a precision cylindrical glass-and-stone gauge vessel resting on an alpine drafting plinth — solid deep botanical forest (#175745) foundation weights at the bottom, layered burnished ochre (#c89242) horizontal context strata rising above, a delicate vermilion (#a83b1c) dashed ceiling marker near the rim, and calm warm stone headroom.`,
  },
  {
    id: 'guide-runtimes',
    group: 'guides',
    out: 'guides/runtimes.webp',
    aspect: '16:9',
    imageSize: '2K',
    maxWidth: 1440,
    maxKb: 110,
    quality: 86,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Wide 16:9 Swiss editorial book-cover plate on warm stone cotton paper (#f5f3ee): overhead architectural isometric diagram of interlocking Swiss alpine railway switches and four parallel precision steel tracks color-coded in charcoal ink, botanical forest (#175745), vermilion (#a83b1c), ultramarine (#1e3f8a), and ochre (#a9711b) converging smoothly through a clean brass signal junction.`,
  },
  {
    id: 'guide-coding-agents',
    group: 'guides',
    out: 'guides/coding-agents.webp',
    aspect: '16:9',
    imageSize: '2K',
    maxWidth: 1440,
    maxKb: 110,
    quality: 86,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Wide 16:9 Swiss editorial book-cover plate on warm stone cotton paper (#f5f3ee): isometric Swiss architect drafting studio desk with a crisp charcoal architectural blueprint sheet connected by clean vermilion (#a83b1c) and botanical forest (#175745) precision signal conduits to a compact brushed-aluminum local workstation monolith beside alpine window light.`,
  },
  {
    id: 'guide-rag-privacy',
    group: 'guides',
    out: 'guides/rag-privacy.webp',
    aspect: '16:9',
    imageSize: '2K',
    maxWidth: 1440,
    maxKb: 110,
    quality: 86,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Wide 16:9 Swiss editorial book-cover plate on warm stone cotton paper (#f5f3ee): an architectural air-gapped Alpine stone library pavilion nestled among geometric faceted evergreen foothills, featuring neatly indexed warm parchment archive folios inside a crisp circular vermilion (#a83b1c) perimeter contour ring symbolizing complete offline privacy.`,
  },
  {
    id: 'guide-multi-gpu',
    group: 'guides',
    out: 'guides/multi-gpu.webp',
    aspect: '16:9',
    imageSize: '2K',
    maxWidth: 1440,
    maxKb: 110,
    quality: 86,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Wide 16:9 Swiss editorial book-cover plate on warm stone cotton paper (#f5f3ee): twin symmetrical faceted Alpine peaks crowned with sleek charcoal compute monoliths, linked across a serene mountain gorge by a monumental Swiss stone-and-vermilion (#a83b1c) arched viaduct carrying balanced parallel ochre and ultramarine conduits.`,
  },

  // ── 5. 8 PRACTICAL PLAYBOOK PLATES (2K 16:9 -> RETINA 1280x720) ──────────
  {
    id: 'playbook-transcripts',
    group: 'playbooks',
    out: 'playbooks/offline-meeting-transcripts.webp',
    aspect: '16:9',
    imageSize: '2K',
    maxWidth: 1280,
    maxKb: 95,
    quality: 85,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Wide 16:9 Swiss editorial plate on warm stone cotton paper (#f5f3ee): a matte charcoal studio condenser microphone emitting crisp concentric botanical forest (#175745) and ochre acoustic waveform arcs that transform seamlessly into neat ruled parchment transcript cards with vermilion timestamp markers.`,
  },
  {
    id: 'playbook-audiobooks',
    group: 'playbooks',
    out: 'playbooks/natural-local-audiobooks.webp',
    aspect: '16:9',
    imageSize: '2K',
    maxWidth: 1280,
    maxKb: 95,
    quality: 85,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Wide 16:9 Swiss editorial plate on warm stone cotton paper (#f5f3ee): an open cloth-bound linen hardcover book resting beside sculptural matte charcoal studio headphones, with warm flowing burnished ochre (#c89242) and oxblood plum (#7f2f4c) harmonic sound ribbons arching gracefully from the pages into the earcups.`,
  },
  {
    id: 'playbook-pdf-chat',
    group: 'playbooks',
    out: 'playbooks/private-pdf-chat.webp',
    aspect: '16:9',
    imageSize: '2K',
    maxWidth: 1280,
    maxKb: 95,
    quality: 85,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Wide 16:9 Swiss editorial plate on warm stone cotton paper (#f5f3ee): an isometric architectural filing cabinet of warm parchment folders illuminated by a clean ultramarine (#1e3f8a) and vermilion (#a83b1c) optical prism ray linking key document tabs into a single crisp dialogue card, sealed within a calm offline perimeter line.`,
  },
  {
    id: 'playbook-dictation',
    group: 'playbooks',
    out: 'playbooks/offline-voice-dictation.webp',
    aspect: '16:9',
    imageSize: '2K',
    maxWidth: 1280,
    maxKb: 95,
    quality: 85,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Wide 16:9 Swiss editorial plate on warm stone cotton paper (#f5f3ee): a precision Dieter-Rams-inspired matte stone and charcoal desktop mechanical keyboard with one prominent vermilion (#a83b1c) hotkey cap radiating rhythmic botanical forest (#175745) voice ripples across a serene architectural drafting plane.`,
  },
  {
    id: 'playbook-everyday-chat',
    group: 'playbooks',
    out: 'playbooks/private-everyday-chatgpt.webp',
    aspect: '16:9',
    imageSize: '2K',
    maxWidth: 1280,
    maxKb: 95,
    quality: 85,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Wide 16:9 Swiss editorial plate on warm stone cotton paper (#f5f3ee): a quiet minimalist alpine timber-and-stone study desk featuring an open unibody aluminum laptop displaying abstract geometric conversational blocks in forest green and ochre, framed by distant sunlit mountain peaks through an architectural window.`,
  },
  {
    id: 'playbook-vision-ocr',
    group: 'playbooks',
    out: 'playbooks/scan-screenshots-and-receipts.webp',
    aspect: '16:9',
    imageSize: '2K',
    maxWidth: 1280,
    maxKb: 95,
    quality: 85,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Wide 16:9 Swiss editorial plate on warm stone cotton paper (#f5f3ee): a brass-and-charcoal optical rangefinder lens hovering cleanly above fanned paper receipts, botanical sketches, and geometric charts, projecting a crisp ultramarine (#1e3f8a) and vermilion (#a83b1c) drafting alignment grid across the table.`,
  },
  {
    id: 'playbook-coding-copilot',
    group: 'playbooks',
    out: 'playbooks/offline-coding-copilot.webp',
    aspect: '16:9',
    imageSize: '2K',
    maxWidth: 1280,
    maxKb: 95,
    quality: 85,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Wide 16:9 Swiss editorial plate on warm stone cotton paper (#f5f3ee): two precision interlocking drafting compasses and architectural modular code blocks in matte charcoal, botanical forest (#175745), and burnished ochre (#c89242) assembling an ordered geometric lattice inside a sealed private studio frame.`,
  },
  {
    id: 'playbook-local-images',
    group: 'playbooks',
    out: 'playbooks/unlimited-local-images.webp',
    aspect: '16:9',
    imageSize: '2K',
    maxWidth: 1280,
    maxKb: 95,
    quality: 85,
    ref: 'hero-far-light',
    prompt: `${STYLE_BIBLE} Close-up isometric tabletop Swiss printmaking studio scene on warm stone cotton paper (#f5f3ee) — match the reference's flat matte gouache texture and pigment palette only, NOT its landscape composition. Centerpiece: a sleek matte charcoal and brass lithograph brayer roller resting beside five stepped mineral pigment ink trays in vermilion (#a83b1c), botanical forest (#175745), ultramarine (#1e3f8a), burnished ochre (#c89242), and oxblood plum (#7f2f4c), pressing freshly printed geometric Bauhaus and botanical poster sheets onto fine cotton paper.`,
  },

  // ── 6. 6 DARK ALPINE HERO PLATE VIGNETTES (2K 21:9 -> 2048x878) ──────────
  {
    id: 'plate-library',
    group: 'plates',
    out: 'plates/library.webp',
    aspect: '21:9',
    imageSize: '2K',
    maxWidth: 2048,
    maxKb: 110,
    quality: 84,
    ref: 'hero-far-dark',
    prompt: `${STYLE_BIBLE} Ultra-wide 21:9 low-contrast DARK ESPRESSO (#161512) editorial banner plate. Left 55% is calm, quiet solid espresso #161512 for crisp headline legibility. Right 45% depicts refined architectural archival index cabinets, stacked geometric folios, and delicate topographic contour arcs in warm muted stone (#9f9686), deep botanical forest (#2b5e4e), and subtle burnished ochre (#a87b36) linework, fading seamlessly into #161512.`,
  },
  {
    id: 'plate-hardware',
    group: 'plates',
    out: 'plates/hardware.webp',
    aspect: '21:9',
    imageSize: '2K',
    maxWidth: 2048,
    maxKb: 110,
    quality: 84,
    ref: 'hero-far-dark',
    prompt: `${STYLE_BIBLE} Ultra-wide 21:9 low-contrast DARK ESPRESSO (#161512) editorial banner plate. Left 55% is calm solid espresso #161512 for crisp headline legibility. Right 45% depicts an architectural isometric silicon die wafer matrix and stepped aluminum cooling fins meeting nocturnal Alpine elevation contours in warm muted stone, subtle ultramarine (#4d6fae), and burnished ochre (#b88639) hairline precision.`,
  },
  {
    id: 'plate-guides',
    group: 'plates',
    out: 'plates/guides.webp',
    aspect: '21:9',
    imageSize: '2K',
    maxWidth: 2048,
    maxKb: 110,
    quality: 84,
    ref: 'hero-far-dark',
    prompt: `${STYLE_BIBLE} Ultra-wide 21:9 low-contrast DARK ESPRESSO (#161512) editorial banner plate. Left 55% is calm solid espresso #161512 for crisp headline legibility. Right 45% depicts a nocturnal Swiss elevation cross-section profile, clean dashed mountain pass route with vermilion (#c85a38) waypoint ticks, and layered botanical forest contours fading seamlessly into #161512.`,
  },
  {
    id: 'plate-studio',
    group: 'plates',
    out: 'plates/studio.webp',
    aspect: '21:9',
    imageSize: '2K',
    maxWidth: 2048,
    maxKb: 110,
    quality: 84,
    ref: 'hero-far-dark',
    prompt: `${STYLE_BIBLE} Ultra-wide 21:9 low-contrast DARK ESPRESSO (#161512) editorial banner plate. Left 55% is calm solid espresso #161512 for crisp headline legibility. Right 45% depicts precision Swiss drafting compass arcs, modular UI wireframe layout grids, and subtle burnished ochre (#c08e40) and sage-forest node markers fading seamlessly into #161512.`,
  },
  {
    id: 'plate-compare',
    group: 'plates',
    out: 'plates/compare.webp',
    aspect: '21:9',
    imageSize: '2K',
    maxWidth: 2048,
    maxKb: 110,
    quality: 84,
    ref: 'hero-far-dark',
    prompt: `${STYLE_BIBLE} Ultra-wide 21:9 low-contrast DARK ESPRESSO (#161512) editorial banner plate. Left 55% is calm solid espresso #161512 for crisp headline legibility. Right 45% depicts twin geometric elevation bar columns, architectural balance scales, and subtle oxblood plum (#a8516e) and forest (#38886e) vernier calibration ticks fading seamlessly into #161512.`,
  },
  {
    id: 'plate-playbooks',
    group: 'plates',
    out: 'plates/playbooks.webp',
    aspect: '21:9',
    imageSize: '2K',
    maxWidth: 2048,
    maxKb: 110,
    quality: 84,
    ref: 'hero-far-dark',
    prompt: `${STYLE_BIBLE} Ultra-wide 21:9 low-contrast DARK ESPRESSO (#161512) editorial banner plate. Left 55% is calm solid espresso #161512 for crisp headline legibility. Right 45% depicts a nocturnal field-manual compass dial, crisp topographic contour map rings, and subtle vermilion (#d4623d) trail waypoints fading seamlessly into #161512.`,
  },
];

function optimizeToWebp(inputPath, outPath, { maxWidth, maxKb, quality = 86, background }) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const isTransparent = background === 'transparent';
  let q = quality;
  while (q >= 62) {
    const args = [inputPath];
    if (isTransparent) {
      // Preserve native RGBA alpha cleanly without any chroma-keying or fringe erosion
      args.push(
        '-resize', `${maxWidth}x${maxWidth}>`,
        '-strip',
        '-quality', String(q),
        '-define', 'webp:method=6',
        '-define', 'webp:alpha-quality=100',
        '-define', 'webp:alpha-compression=1',
        outPath
      );
    } else {
      args.push(
        '-resize', `${maxWidth}x${maxWidth}>`,
        '-strip',
        '-quality', String(q),
        '-define', 'webp:method=6',
        outPath
      );
    }
    execFileSync('convert', args, { stdio: 'pipe' });
    const kb = Math.ceil(fs.statSync(outPath).size / 1024);
    if (kb <= maxKb || q <= 64) {
      const dims = execFileSync('identify', ['-format', '%wx%h %[channels]', outPath], { encoding: 'utf8' }).trim();
      console.log(`  optimized ${path.relative(ROOT, outPath)} -> ${dims}, ${kb} KB (q=${q})`);
      return kb;
    }
    q -= 5;
  }
  return Math.ceil(fs.statSync(outPath).size / 1024);
}

async function generateWithGemini(asset, refPath, attempt = 1) {
  if (!API_KEY) {
    throw new Error('GEMINI_API_KEY is required in environment to call Gemini API directly.');
  }
  fs.mkdirSync(MASTERS_DIR, { recursive: true });

  const parts = [{ text: asset.prompt }];
  if (refPath && fs.existsSync(refPath)) {
    // Downscale massive 4K references to <=1600px PNG/JPG for fast, clean API upload while preserving full style fidelity
    const refUpload = path.join(MASTERS_DIR, `_ref_${path.basename(refPath, path.extname(refPath))}.jpg`);
    if (!fs.existsSync(refUpload)) {
      execFileSync('convert', [refPath, '-resize', '1600x1600>', '-background', '#f5f3ee', '-flatten', '-quality', '90', refUpload], { stdio: 'pipe' });
    }
    const b64 = fs.readFileSync(refUpload).toString('base64');
    parts.unshift({ inlineData: { mimeType: 'image/jpeg', data: b64 } });
  }

  const imageConfig = {
    aspectRatio: asset.aspect,
    imageSize: asset.imageSize || '2K',
  };
  if (asset.background) {
    imageConfig.background = asset.background;
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(API_KEY)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseModalities: ['IMAGE'],
        imageConfig,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      const waitMs = attempt * 4000;
      console.warn(`  retrying ${asset.id} after HTTP ${res.status} in ${waitMs}ms...`);
      await new Promise((r) => setTimeout(r, waitMs));
      return generateWithGemini(asset, refPath, attempt + 1);
    }
    throw new Error(`Gemini API ${res.status} (${asset.id}): ${errText.slice(0, 400)}`);
  }

  const json = await res.json();
  const imgPart = json?.candidates?.[0]?.content?.parts?.find((p) => p?.inlineData?.data);
  if (!imgPart) {
    if (attempt < 3) {
      console.warn(`  no image part for ${asset.id}, retrying (${attempt})...`);
      await new Promise((r) => setTimeout(r, 2500));
      return generateWithGemini(asset, refPath, attempt + 1);
    }
    throw new Error(`No image returned for ${asset.id}`);
  }

  const mime = imgPart.inlineData.mimeType || 'image/png';
  const ext = mime.includes('png') ? 'png' : 'jpg';
  const masterOut = path.join(MASTERS_DIR, `${asset.id}.${ext}`);
  fs.writeFileSync(masterOut, Buffer.from(imgPart.inlineData.data, 'base64'));
  const info = execFileSync('identify', ['-format', '%wx%h %[channels] alpha=%[fx:mean.a]', masterOut], { encoding: 'utf8' }).trim();
  console.log(`  generated ${asset.id} (${MODEL}, ${imageConfig.imageSize}, ${imageConfig.aspectRatio}${asset.background ? ', ' + asset.background : ''}) -> ${info}`);
  return masterOut;
}

function resolveRefPath(refId) {
  if (!refId) return null;
  for (const ext of ['png', 'jpg']) {
    const masterCandidate = path.join(MASTERS_DIR, `${refId}.${ext}`);
    if (fs.existsSync(masterCandidate)) return masterCandidate;
  }
  const refAsset = ASSET_MANIFEST.find((a) => a.id === refId);
  if (!refAsset) return null;
  const pubCandidate = path.join(PUBLIC_ART, refAsset.out);
  return fs.existsSync(pubCandidate) ? pubCandidate : null;
}

async function runPool(items, concurrency, fn) {
  const results = [];
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--list')) {
    for (const a of ASSET_MANIFEST) {
      console.log(`${a.group.padEnd(10)} ${a.id.padEnd(24)} ${a.aspect.padEnd(5)} ${(a.imageSize || '2K').padEnd(3)} ${a.background === 'transparent' ? 'RGBA' : 'RGB '} -> public/art/${a.out}`);
    }
    return;
  }

  const onlyIdx = args.indexOf('--only');
  const onlyIds = onlyIdx >= 0 ? args[onlyIdx + 1].split(',').map((s) => s.trim()) : null;
  const groupIdx = args.indexOf('--group');
  const groupName = groupIdx >= 0 ? args[groupIdx + 1] : null;
  const concIdx = args.indexOf('--concurrency');
  const concurrency = concIdx >= 0 ? Math.max(1, Number(args[concIdx + 1]) || 4) : 4;
  const optimizeOnly = args.includes('--optimize-only');

  let targets = ASSET_MANIFEST;
  if (onlyIds) targets = targets.filter((a) => onlyIds.includes(a.id));
  if (groupName) targets = targets.filter((a) => a.group === groupName);

  if (targets.length === 0) {
    console.error('No matching assets.');
    process.exit(1);
  }

  await runPool(targets, optimizeOnly ? 4 : concurrency, async (asset) => {
    const outPath = path.join(PUBLIC_ART, asset.out);
    if (optimizeOnly) {
      const master = resolveRefPath(asset.id);
      if (!master) {
        console.warn(`  skip missing ${asset.id}`);
        return;
      }
      optimizeToWebp(master, outPath, asset);
      return;
    }
    const refPath = resolveRefPath(asset.ref);
    console.log(`Generating ${asset.id}...`);
    const rawPath = await generateWithGemini(asset, refPath);
    optimizeToWebp(rawPath, outPath, asset);
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}
