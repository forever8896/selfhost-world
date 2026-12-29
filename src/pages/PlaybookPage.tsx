import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Code2,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  Keyboard,
  MessageSquare,
  Mic,
  Monitor,
  Sparkles,
  Terminal,
  Volume2,
  AlertTriangle,
} from 'lucide-react';
import type { PlaybookEntry } from '../types/playbook';
import type { FitStatus, ModelPairingResult } from '../types/hardware';
import type { ModelEntry } from '../types/model';
import { PLAYBOOKS, getPlaybookBySlug } from '../data/playbooks';
import { getModelBySlug } from '../data/models';
import { getGuideBySlug } from '../data/guides';
import { evaluateModelPairing } from '../lib/pairing';
import { useWiki } from '../context/WikiContext';
import { CopyButton } from '../components/CopyButton';
import { AtlasHeroPlate } from '../components/AtlasHeroPlate';
import { NotFoundPage } from './NotFoundPage';
import { PlaybookMiniGraphic } from '../components/VisualGraphics';

interface PlaybookCoverPlate {
  src: string;
  alt: string;
  plateNo: string;
  caption: string;
}

const PLAYBOOK_COVER_PLATES: Record<string, PlaybookCoverPlate> = {
  'offline-meeting-transcripts': {
    src: '/art/playbooks/offline-meeting-transcripts.webp',
    alt: 'Editorial plate of a studio microphone converting acoustic waves into timestamped parchment transcripts.',
    plateNo: 'P1',
    caption: 'Local speech-to-text: turning recordings into clean timestamped transcripts with zero cloud upload.',
  },
  'natural-local-audiobooks': {
    src: '/art/playbooks/natural-local-audiobooks.webp',
    alt: 'Editorial plate of an open hardcover book radiating harmonic sound ribbons into studio headphones.',
    plateNo: 'P2',
    caption: 'Neural voice synthesis: converting articles and books into natural offline audio.',
  },
  'private-pdf-chat': {
    src: '/art/playbooks/private-pdf-chat.webp',
    alt: 'Editorial plate of an architectural archive cabinet illuminated by a local retrieval prism.',
    plateNo: 'P3',
    caption: 'Air-gapped document Q&A: grounded answers with citations from your own PDFs and notes.',
  },
  'offline-voice-dictation': {
    src: '/art/playbooks/offline-voice-dictation.webp',
    alt: 'Editorial plate of a matte mechanical keyboard with a vermilion hotkey emitting calm voice ripples.',
    plateNo: 'P4',
    caption: 'Push-to-talk local dictation: speak into any text field with near-zero latency.',
  },
  'private-everyday-chatgpt': {
    src: '/art/playbooks/private-everyday-chatgpt.webp',
    alt: 'Editorial plate of an alpine study desk with a laptop running a private offline assistant.',
    plateNo: 'P5',
    caption: 'Everyday offline assistant: writing, research, and brainstorming that stays on your machine.',
  },
  'scan-screenshots-and-receipts': {
    src: '/art/playbooks/scan-screenshots-and-receipts.webp',
    alt: 'Editorial plate of a brass rangefinder lens projecting an alignment grid over receipts and charts.',
    plateNo: 'P6',
    caption: 'Local vision and OCR: extract structured numbers, tables, and notes from screenshots and scans.',
  },
  'offline-coding-copilot': {
    src: '/art/playbooks/offline-coding-copilot.webp',
    alt: 'Editorial plate of twin drafting compasses assembling modular geometric code blocks.',
    plateNo: 'P7',
    caption: 'Private repository copilot: autocomplete and refactoring for confidential codebases.',
  },
  'unlimited-local-images': {
    src: '/art/playbooks/unlimited-local-images.webp',
    alt: 'Editorial plate of a Swiss lithograph printmaking roller pressing geometric mineral pigment prints.',
    plateNo: 'P8',
    caption: 'Local image generation: unlimited drafts, illustrations, and edits with zero per-image fees.',
  },
};

interface PlaybookPageProps {
  slug: string;
}

const FRIENDLY_DEVICE_TITLES: Record<string, string> = {
  'apple-m1-8gb': 'MacBook · 8 GB',
  'apple-m2-16gb': 'MacBook · 16 GB',
  'apple-m4-pro-24gb': 'MacBook Pro · 24 GB',
  'apple-m3-pro-36gb': 'MacBook Pro · 36 GB',
  'apple-m4-pro-48gb': 'MacBook Pro · 48 GB',
  'apple-m3-max-64gb': 'MacBook Pro · 64 GB',
  'apple-m4-max-128gb': 'MacBook Pro · 128 GB',
  'apple-m2-ultra-192gb': 'Mac Studio · 192 GB',
  'apple-m3-ultra-512gb': 'Mac Studio · 512 GB',
  'nvidia-rtx-3060-12gb': 'Gaming PC · 12 GB',
  'nvidia-rtx-4060ti-16gb': 'Gaming PC · 16 GB',
  'nvidia-rtx-3090-24gb': 'RTX 3090 · 24 GB',
  'nvidia-rtx-4090-24gb': 'RTX 4090 · 24 GB',
  'nvidia-rtx-5090-32gb': 'RTX 5090 · 32 GB',
  'nvidia-2x-3090-48gb': 'Dual RTX 3090 · 48 GB',
  'nvidia-2x-4090-48gb': 'Dual RTX 4090 · 48 GB',
  'nvidia-rtx-6000-ada-48gb': 'RTX 6000 · 48 GB',
  'nvidia-h100-80gb': 'H100 Server · 80 GB',
  'amd-rx-7900-xtx-24gb': 'Radeon 7900 XTX · 24 GB',
  'amd-strix-halo-128gb': 'Ryzen AI · 128 GB',
  'cpu-laptop-16gb': 'Standard Laptop · 16 GB',
  'cpu-workstation-64gb': 'Desktop PC · 64 GB',
};

function getPlaybookIcon(icon: PlaybookEntry['icon']) {
  switch (icon) {
    case 'mic':
      return Mic;
    case 'volume':
      return Volume2;
    case 'file-text':
      return FileText;
    case 'keyboard':
      return Keyboard;
    case 'message':
      return MessageSquare;
    case 'code':
      return Code2;
    case 'eye':
      return Eye;
    case 'image':
      return ImageIcon;
    default:
      return Sparkles;
  }
}

function formatSizeClean(gb: number): string {
  if (gb <= 0) return 'Tiny';
  if (gb < 1) return `~${Math.max(1, Math.round(gb * 1000))} MB`;
  if (gb < 10) return `~${Number(gb.toFixed(1))} GB`;
  return `~${Math.round(gb)} GB`;
}

function fitRank(status: FitStatus): number {
  switch (status) {
    case 'runs-great':
      return 3;
    case 'tight-fit':
      return 2;
    case 'partial-offload':
      return 1;
    case 'wont-fit':
      return 0;
  }
}

function getStatusPill(status: FitStatus): { label: string; dotClass: string } {
  switch (status) {
    case 'runs-great':
      return { label: 'Runs smoothly', dotClass: 'bg-[var(--forest)]' };
    case 'tight-fit':
      return { label: 'Tight fit', dotClass: 'bg-[var(--ochre)]' };
    case 'partial-offload':
      return { label: 'Slower offload', dotClass: 'bg-[var(--ochre)]' };
    case 'wont-fit':
      return { label: 'Too large', dotClass: 'bg-[var(--plum)]' };
  }
}

export function PlaybookPage({ slug }: PlaybookPageProps) {
  const playbook = getPlaybookBySlug(slug);
  const { hardware, prefs, setHardwareModalOpen } = useWiki();
  const [setupPath, setSetupPath] = useState<'gui' | 'cli'>('gui');

  useEffect(() => {
    setSetupPath('gui');
  }, [slug]);

  const primaryModel = useMemo(
    () => (playbook ? getModelBySlug(playbook.primaryModelSlug) : undefined),
    [playbook]
  );

  const fallbackModel = useMemo(
    () =>
      playbook?.fallbackModelSlug && playbook.fallbackModelSlug !== playbook.primaryModelSlug
        ? getModelBySlug(playbook.fallbackModelSlug)
        : undefined,
    [playbook]
  );

  const compatibility = useMemo(() => {
    if (!primaryModel) return null;
    const primaryEval = evaluateModelPairing(primaryModel, hardware, prefs);
    const fallbackEval = fallbackModel
      ? evaluateModelPairing(fallbackModel, hardware, prefs)
      : null;

    const shouldUseFallback =
      Boolean(fallbackModel && fallbackEval) &&
      fitRank(primaryEval.bestStatus) < 2 &&
      fitRank(fallbackEval!.bestStatus) > fitRank(primaryEval.bestStatus);

    const activeModel: ModelEntry = shouldUseFallback ? fallbackModel! : primaryModel;
    const activeEval: ModelPairingResult = shouldUseFallback ? fallbackEval! : primaryEval;

    return {
      activeModel,
      activeEval,
      usedFallback: shouldUseFallback,
      primaryEval,
      fallbackEval,
    };
  }, [primaryModel, fallbackModel, hardware, prefs]);

  const poweredByModels = useMemo(() => {
    if (!playbook) return [];
    const entries: { model: ModelEntry; role: string; evalResult: ModelPairingResult }[] = [];
    const seen = new Set<string>();

    const pushSlug = (modelSlug: string | undefined, role: string) => {
      if (!modelSlug || seen.has(modelSlug)) return;
      const model = getModelBySlug(modelSlug);
      if (!model) return;
      seen.add(modelSlug);
      entries.push({
        model,
        role,
        evalResult: evaluateModelPairing(model, hardware, prefs),
      });
    };

    pushSlug(playbook.primaryModelSlug, 'Primary Engine');
    if (playbook.fallbackModelSlug && playbook.fallbackModelSlug !== playbook.primaryModelSlug) {
      pushSlug(playbook.fallbackModelSlug, 'Lighter Option');
    }
    for (const sup of playbook.supportingModelSlugs ?? []) {
      pushSlug(sup, 'Supporting Model');
    }

    return entries;
  }, [playbook, hardware, prefs]);

  const relatedGuide = useMemo(
    () => (playbook ? getGuideBySlug(playbook.relatedGuideSlug) : undefined),
    [playbook]
  );

  const morePlaybooks = useMemo(
    () => PLAYBOOKS.filter((p) => p.slug !== slug).slice(0, 3),
    [slug]
  );

  if (!playbook) {
    return <NotFoundPage missingPath={`#/playbook/${slug}`} />;
  }

  const friendlyDevice = FRIENDLY_DEVICE_TITLES[hardware.id] ?? hardware.shortName;
  const fullCliCommand = `${playbook.quickCli.installCmd} && ${playbook.quickCli.runCmd}`;

  const compatStatus = compatibility?.activeEval.bestStatus ?? 'runs-great';
  const compatTone =
    compatStatus === 'runs-great' || compatStatus === 'tight-fit'
      ? {
          wrap: 'border-[var(--forest)]/25 bg-[var(--forest)]/[0.06]',
          iconColor: 'text-[var(--forest)]',
          headline: `Ready for your ${friendlyDevice}`,
        }
      : compatStatus === 'partial-offload'
      ? {
          wrap: 'border-[var(--ochre)]/25 bg-[var(--ochre)]/[0.06]',
          iconColor: 'text-[var(--ochre)]',
          headline: `Runs on your ${friendlyDevice} (slower offload)`,
        }
      : {
          wrap: 'border-[var(--plum)]/25 bg-[var(--plum)]/[0.06]',
          iconColor: 'text-[var(--plum)]',
          headline: `Needs more memory than your ${friendlyDevice}`,
        };

  return (
    <div className="editorial-hero-wash">
      <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-12 space-y-8 lg:space-y-12">
        {/* Clean Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]"
        >
          <a
            href="#/"
            className="text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Finder
          </a>
          <ChevronRight size={13} aria-hidden="true" className="shrink-0 opacity-60" />
          <a
            href="#/"
            className="text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Playbooks
          </a>
          <ChevronRight size={13} aria-hidden="true" className="shrink-0 opacity-60" />
          <span className="truncate font-medium text-[var(--text-primary)]">
            {playbook.shortTitle}
          </span>
        </nav>

        {/* Crisp 2026 Hero Plate */}
        <AtlasHeroPlate
          patternId="playbook-hero-grid"
          variant="playbooks"
          eyebrow={
            <span className="inline-flex flex-wrap items-center gap-2">
              <Clock size={14} aria-hidden="true" />
              <span>
                {playbook.difficulty} Playbook · {playbook.setupMinutes} min setup
              </span>
            </span>
          }
          title={playbook.title}
          subtitle={playbook.hook}
          leftExtra={
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                {playbook.runsOnAlmostAnything ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-[var(--forest)]/20 bg-[var(--forest)]/10 px-3 py-1 text-[11px] font-medium text-[var(--forest)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--forest)]" aria-hidden="true" />
                    <span>Runs on almost any laptop</span>
                  </span>
                ) : null}

                <span className="inline-flex items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
                  {playbook.difficulty}
                </span>

                <span className="inline-flex items-center rounded-full border border-[var(--forest)]/20 bg-[var(--forest)]/[0.08] px-3 py-1 text-[11px] font-semibold tabular-nums text-[var(--forest)]">
                  Saves {playbook.monthlySavings}
                </span>
              </div>

              {playbook.replacesTools.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span className="font-medium">Replaces:</span>
                  {playbook.replacesTools.map((tool) => (
                    <span
                      key={tool}
                      className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/80 px-3 py-1 text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {tool}
                    </span>
                  ))}
                  <span className="text-xs text-[var(--text-muted)]">
                    Minimum: {playbook.hardwareFloorLabel}
                  </span>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-3">
                {relatedGuide ? (
                  <a
                    href={`#/guide/${playbook.relatedGuideSlug}`}
                    className="ow-btn-primary inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold no-underline"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/15">
                      <PlaybookMiniGraphic kind={playbook.icon} className="h-6 w-6" />
                    </span>
                    <span>Read full blueprint</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </a>
                ) : null}
                <a
                  href="#/"
                  className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)]/80 px-4 py-2 text-xs font-semibold text-[var(--text-primary)] no-underline transition-colors hover:border-[var(--ochre)] hover:text-[var(--ochre)]"
                >
                  All playbooks
                  <ChevronRight size={13} aria-hidden="true" />
                </a>
              </div>
            </div>
          }
        />

        {/* Editorial Playbook Cover Plate */}
        {PLAYBOOK_COVER_PLATES[playbook.slug] ? (
          <figure className="wiki-surface overflow-hidden rounded-2xl">
            <img
              src={PLAYBOOK_COVER_PLATES[playbook.slug].src}
              alt={PLAYBOOK_COVER_PLATES[playbook.slug].alt}
              width={1280}
              height={720}
              decoding="async"
              loading="eager"
              className="block aspect-video w-full object-cover"
            />
            <figcaption className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 font-mono text-[11px] text-[var(--text-muted)]">
              PLATE {PLAYBOOK_COVER_PLATES[playbook.slug].plateNo} · {PLAYBOOK_COVER_PLATES[playbook.slug].caption}
            </figcaption>
          </figure>
        ) : null}

        {/* Live Compatibility Banner for Your Device */}
        {compatibility ? (
          <section
            aria-label="Compatibility for your device"
            className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:p-6 ${compatTone.wrap}`}
          >
            <div className="flex min-w-0 items-start gap-3">
              {compatStatus === 'runs-great' || compatStatus === 'tight-fit' ? (
                <CheckCircle2
                  size={19}
                  className={`mt-0.5 shrink-0 ${compatTone.iconColor}`}
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  size={19}
                  className={`mt-0.5 shrink-0 ${compatTone.iconColor}`}
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <p className="m-0 text-sm font-semibold text-[var(--text-primary)]">
                  {compatTone.headline} — uses{' '}
                  <span className="underline decoration-[var(--border-strong)] underline-offset-3">
                    {compatibility.activeModel.name}
                  </span>{' '}
                  <span className="font-normal text-[var(--text-secondary)] tabular-nums">
                    ({formatSizeClean(compatibility.activeEval.bestQuant.diskGb)})
                  </span>
                </p>
                <p className="m-0 mt-1 text-xs leading-relaxed text-[var(--text-secondary)] tabular-nums">
                  {compatibility.usedFallback
                    ? `Automatically selected the lighter fallback model so this runs comfortably on your ${friendlyDevice}.`
                    : compatStatus === 'wont-fit'
                    ? `Needs ~${Number(compatibility.activeEval.bestQuant.memory.totalNeededGb.toFixed(1))} GB memory. Switch to a larger machine preset or try a lighter workflow.`
                    : `Runs privately offline · Uses ${formatSizeClean(
                        compatibility.activeEval.bestQuant.memory.totalNeededGb
                      )} memory · ${compatibility.activeEval.bestQuant.speedLabel}.`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setHardwareModalOpen(true)}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 self-start rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] shadow-2xs transition-colors hover:border-[var(--border-strong)] cursor-pointer sm:self-center"
            >
              <Cpu size={13} aria-hidden="true" />
              <span>Switch device</span>
            </button>
          </section>
        ) : null}

        {/* Two-Path Setup Switcher */}
        <section aria-label="Setup walkthrough" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                Choose your setup style
              </p>
              <h2 className="m-0 mt-1 font-display text-lg font-bold tracking-[-0.025em] text-[var(--text-primary)]">
                Up and running in {playbook.setupMinutes} minutes
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Setup method"
              className="inline-flex w-full items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1 sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={setupPath === 'gui'}
                onClick={() => setSetupPath('gui')}
                className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-2 rounded-full px-4 py-1 text-xs font-medium transition-all duration-150 cursor-pointer sm:flex-none ${
                  setupPath === 'gui'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs ring-1 ring-black/[0.05] dark:ring-white/[0.08]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Monitor size={13} aria-hidden="true" />
                <span>Easiest: Free Desktop App</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={setupPath === 'cli'}
                onClick={() => setSetupPath('cli')}
                className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-2 rounded-full px-4 py-1 text-xs font-medium transition-all duration-150 cursor-pointer sm:flex-none ${
                  setupPath === 'cli'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs ring-1 ring-black/[0.05] dark:ring-white/[0.08]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Terminal size={13} aria-hidden="true" />
                <span>Fastest: 1-Command Terminal</span>
              </button>
            </div>
          </div>

          {setupPath === 'gui' ? (
            <div className="space-y-4">
              {/* Recommended Free Desktop App Card */}
              <div className="studio-surface rounded-2xl p-4 sm:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[var(--forest)]/10 px-2 py-1 font-mono text-[11px] font-semibold uppercase tracking-wide text-[var(--forest)]">
                        No Terminal Needed
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        {playbook.bestGuiApp.platforms}
                      </span>
                    </div>
                    <h3 className="m-0 font-display text-xl font-bold tracking-[-0.025em] text-[var(--text-primary)]">
                      {playbook.bestGuiApp.name}
                    </h3>
                    <p className="m-0 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {playbook.bestGuiApp.note}
                    </p>
                  </div>

                  <a
                    href={playbook.bestGuiApp.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ow-btn-primary inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full px-6 py-2 text-xs font-semibold no-underline sm:min-h-[40px]"
                  >
                    <Download size={14} aria-hidden="true" />
                    <span>Get {playbook.bestGuiApp.name}</span>
                    <ExternalLink size={12} aria-hidden="true" className="opacity-80" />
                  </a>
                </div>
              </div>

              {/* Clean Numbered Steps */}
              <ol className="m-0 list-none space-y-3 p-0">
                {playbook.steps.map((step, idx) => (
                  <li
                    key={idx}
                    className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-2xs sm:p-6"
                  >
                    <div className="flex items-start gap-4">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)] ring-1 ring-[var(--border-hairline)]">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1 space-y-2">
                        <h4 className="m-0 font-display text-sm font-bold tracking-[-0.015em] text-[var(--text-primary)] sm:text-base">
                          {step.title}
                        </h4>
                        <p className="m-0 text-sm leading-relaxed text-[var(--text-secondary)]">
                          {step.detail}
                        </p>
                        {step.command ? (
                          <div className="mt-3 flex items-center justify-between gap-2 overflow-hidden rounded-xl ow-terminal-surface px-3 py-2 text-[#ece8df]">
                            <div
                              className="min-w-0 flex-1 overflow-x-auto thin-scrollbar focus-visible:outline-2 focus-visible:outline-[var(--link-wiki)]"
                              tabIndex={0}
                              aria-label={`Command for ${step.title}`}
                            >
                              <code className="block whitespace-nowrap font-mono text-xs text-[#ece8df]">
                                <span className="mr-2 select-none text-[var(--forest)]">$</span>
                                {step.command}
                              </code>
                            </div>
                            <CopyButton
                              text={step.command}
                              size="xs"
                              className="!border-white/15 !bg-white/[0.08] !text-[#ece8df] hover:!bg-white/15 shrink-0"
                            />
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Sleek Dark macOS-Style Terminal Card */}
              <div className="overflow-hidden rounded-2xl ow-terminal-surface text-[#ece8df] shadow-md">
                {/* Window bar */}
                <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-white/[0.025] px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex items-center gap-2" aria-hidden="true">
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    </div>
                    <span className="truncate font-mono text-xs text-[#d0cabd]">
                      {playbook.quickCli.label}
                    </span>
                  </div>
                  <CopyButton
                    text={fullCliCommand}
                    label="Copy all"
                    size="xs"
                    className="!border-white/15 !bg-white/[0.08] !text-[#ece8df] hover:!border-white/25 hover:!bg-white/15 shrink-0"
                  />
                </div>

                {/* Step 1: Install */}
                <div className="border-b border-white/[0.07] px-4 py-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#a8a196]">
                      # 1. One-time install
                    </span>
                    <CopyButton
                      text={playbook.quickCli.installCmd}
                      size="xs"
                      className="!border-white/15 !bg-white/[0.06] !text-[#e2ddd2] hover:!bg-white/15 shrink-0"
                    />
                  </div>
                  <div
                    className="overflow-x-auto thin-scrollbar focus-visible:outline-2 focus-visible:outline-[var(--link-wiki)]"
                    tabIndex={0}
                    aria-label="One-time install command"
                  >
                    <code className="block whitespace-nowrap font-mono text-xs leading-snug text-[#ece8df]">
                      <span className="mr-2 select-none text-[var(--forest)]">$</span>
                      {playbook.quickCli.installCmd}
                    </code>
                  </div>
                </div>

                {/* Step 2: Run */}
                <div className="px-4 py-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#a8a196]">
                      # 2. Run locally
                    </span>
                    <CopyButton
                      text={playbook.quickCli.runCmd}
                      size="xs"
                      className="!border-white/15 !bg-white/[0.06] !text-[#e2ddd2] hover:!bg-white/15 shrink-0"
                    />
                  </div>
                  <div
                    className="overflow-x-auto thin-scrollbar focus-visible:outline-2 focus-visible:outline-[var(--link-wiki)]"
                    tabIndex={0}
                    aria-label="Run locally command"
                  >
                    <code className="block whitespace-nowrap font-mono text-xs leading-snug text-[#ece8df]">
                      <span className="mr-2 select-none text-[var(--forest)]">$</span>
                      {playbook.quickCli.runCmd}
                    </code>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--text-muted)]">
                <span>
                  Paste into Terminal (macOS / Linux) or PowerShell (Windows). Runs 100% offline after the first download.
                </span>
                <button
                  type="button"
                  onClick={() => setSetupPath('gui')}
                  className="font-medium text-[var(--text-secondary)] underline underline-offset-3 hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Prefer point-and-click? Use {playbook.bestGuiApp.name}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 3 Real-World Things to Try Right Away */}
        {playbook.realWorldExamples.length > 0 ? (
          <section aria-label="Real-world examples" className="space-y-4">
            <div>
              <p className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                Try it right away
              </p>
              <h2 className="m-0 mt-1 font-display text-lg font-bold tracking-[-0.025em] text-[var(--text-primary)]">
                3 practical things to try today
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 lg:gap-6">
              {playbook.realWorldExamples.slice(0, 3).map((example, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6 shadow-2xs"
                >
                  <p className="m-0 font-mono text-[11px] font-semibold tabular-nums text-[var(--forest)]">
                    0{idx + 1}
                  </p>
                  <p className="m-0 mt-2 text-sm leading-relaxed text-[var(--text-primary)]">
                    {example}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Powered By (Underlying Open-Weights Models) + Related Guide */}
        <section aria-label="Underlying open-weights models" className="space-y-4">
          <div>
            <p className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
              Under the hood
            </p>
            <h2 className="m-0 mt-1 font-display text-lg font-bold tracking-[-0.025em] text-[var(--text-primary)]">
              Powered by open-weights models
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:gap-6">
            {poweredByModels.map(({ model, role, evalResult }) => {
              const statusPill = getStatusPill(evalResult.bestStatus);
              return (
                <a
                  key={model.slug}
                  href={`#/model/${model.slug}`}
                  className="editorial-card editorial-card-interactive group flex items-center justify-between gap-3 rounded-2xl p-4 no-underline"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
                        {role}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {model.publisher}
                      </span>
                    </div>
                    <p className="m-0 truncate font-display text-base font-bold tracking-[-0.02em] text-[var(--text-primary)]">
                      {model.name}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${statusPill.dotClass}`}
                          aria-hidden="true"
                        />
                        <span>{statusPill.label}</span>
                      </span>
                      <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        {formatSizeClean(evalResult.bestQuant.diskGb)}
                      </span>
                    </div>
                  </div>
                  <ArrowRight
                    size={16}
                    className="shrink-0 text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--text-primary)]"
                    aria-hidden="true"
                  />
                </a>
              );
            })}
          </div>

          {relatedGuide ? (
            <a
              href={`#/guide/${relatedGuide.slug}`}
              className="editorial-card editorial-card-interactive group flex items-center justify-between gap-4 rounded-2xl p-4 sm:px-6 no-underline"
            >
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <BookOpen size={17} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="m-0 text-[11px] font-medium uppercase tracking-wide tabular-nums text-[var(--text-muted)]">
                    Go deeper · {relatedGuide.readingTimeMin} min read
                  </p>
                  <p className="m-0 truncate font-display text-sm font-bold text-[var(--text-primary)] sm:text-base">
                    {relatedGuide.title}
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]">
                <span className="hidden sm:inline">Read guide</span>
                <ArrowRight
                  size={14}
                  className="transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </a>
          ) : null}
        </section>

        {/* More Practical Playbooks Footer Shelf */}
        {morePlaybooks.length > 0 ? (
          <section
            aria-label="More practical playbooks"
            className="space-y-4 border-t border-[var(--border-hairline)] pt-8"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="m-0 font-display text-base font-bold tracking-[-0.02em] text-[var(--text-primary)]">
                More practical playbooks
              </h2>
              <a
                href="#/"
                className="text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] no-underline"
              >
                All workflows →
              </a>
            </div>

            <div
              className={`grid gap-4 lg:gap-6 ${
                morePlaybooks.length === 1
                  ? 'grid-cols-1'
                  : morePlaybooks.length === 2
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {morePlaybooks.map((other) => {
                const OtherIcon = getPlaybookIcon(other.icon);
                const otherPlate = PLAYBOOK_COVER_PLATES[other.slug];
                return (
                  <a
                    key={other.slug}
                    href={`#/playbook/${other.slug}`}
                    className="editorial-card editorial-card-interactive group flex flex-col justify-between overflow-hidden rounded-2xl no-underline"
                  >
                    <div>
                      {otherPlate ? (
                        <img
                          src={otherPlate.src}
                          alt={otherPlate.alt}
                          width={1280}
                          height={720}
                          loading="lazy"
                          decoding="async"
                          className="block aspect-video w-full border-b border-[var(--border-hairline)] object-cover"
                        />
                      ) : null}
                      <div className="p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]">
                            <OtherIcon size={15} aria-hidden="true" />
                          </span>
                          <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-2 py-1 text-[11px] font-medium tabular-nums text-[var(--text-secondary)]">
                            {other.setupMinutes} min
                          </span>
                        </div>
                        <h3 className="m-0 mt-3 font-display text-sm font-bold tracking-[-0.02em] text-[var(--text-primary)]">
                          {other.shortTitle}
                        </h3>
                        <p className="m-0 mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {other.hook}
                        </p>
                      </div>
                    </div>
                    <div className="mx-4 mb-4 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-[11px]">
                      <span className="truncate font-medium tabular-nums text-[var(--forest)]">
                        Saves {other.monthlySavings}
                      </span>
                      <ArrowRight
                        size={13}
                        className="shrink-0 text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--text-primary)]"
                        aria-hidden="true"
                      />
                    </div>
                  </a>
                );
              })}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
