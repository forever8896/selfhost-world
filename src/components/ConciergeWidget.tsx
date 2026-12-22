import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Cpu,
  Download,
  FileText,
  Layers,
  Send,
  X,
} from 'lucide-react';
import {
  initInBrowserLlm,
  isInBrowserLlmReady,
  isWebGpuAvailable,
  routeUserQuery,
  streamInBrowserLlmReply,
  type ConciergeRecommendation,
} from '../lib/concierge';
import { getFriendlyDownloadSize, getOneLineRunCommand } from '../lib/plainEnglish';
import { useWiki } from '../context/WikiContext';
import { FitBadge } from './FitBadge';
import { CopyButton } from './CopyButton';

export interface ConciergeWidgetProps {
  /** 'inline' renders embedded inside Home hero/studio; 'floating' renders bottom-right AI Guide launcher */
  variant?: 'inline' | 'floating';
}

const STARTER_CHIPS = [
  'Transcribe meetings offline',
  'Turn PDFs into an audiobook',
  'Chat with my private PDFs',
  'What runs on an 8 GB laptop?',
];

interface ConciergePanelProps {
  compact?: boolean;
  onNavigate?: () => void;
}

function ConciergePanel({ compact = false, onNavigate }: ConciergePanelProps) {
  const { hardware, setHardware, prefs, loadStackIntoCart, setCartDrawerOpen } = useWiki();
  const [input, setInput] = useState('');
  const [lastQuery, setLastQuery] = useState('');
  const [result, setResult] = useState<ConciergeRecommendation | null>(null);
  const [llmReady, setLlmReady] = useState<boolean>(() => isInBrowserLlmReady());
  const [llmLoading, setLlmLoading] = useState(false);
  const [llmProgress, setLlmProgress] = useState(0);
  const [llmStatusText, setLlmStatusText] = useState('');
  const [llmError, setLlmError] = useState('');
  const [streaming, setStreaming] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const webGpuSupported = isWebGpuAvailable();

  const runStreamForResult = async (
    queryText: string,
    routed: ConciergeRecommendation
  ) => {
    setStreaming(true);
    setLlmError('');
    try {
      let updated = '';
      const finalText = await streamInBrowserLlmReply(
        queryText,
        routed,
        hardware,
        (deltaText) => {
          updated = deltaText;
          setResult((prev) =>
            prev ? { ...prev, answer: deltaText, mode: 'webgpu-llm' } : prev
          );
        }
      );
      setResult((prev) =>
        prev
          ? { ...prev, answer: finalText || updated || routed.answer, mode: 'webgpu-llm' }
          : prev
      );
    } catch {
      setLlmError('Local AI reply unavailable — showing the instant guide instead.');
    } finally {
      setStreaming(false);
    }
  };

  const handleAsk = (rawQuery: string) => {
    const q = rawQuery.trim();
    if (!q) return;
    setInput(q);
    setLastQuery(q);
    setLlmError('');

    const routed = routeUserQuery(q, hardware, prefs);
    setResult(routed);

    if (llmReady && isInBrowserLlmReady()) {
      void runStreamForResult(q, routed);
    }
  };

  const handleUpgradeToWebGpu = async () => {
    if (llmLoading || llmReady) return;
    setLlmLoading(true);
    setLlmError('');
    setLlmProgress(0);
    setLlmStatusText('Preparing WebGPU engine…');
    try {
      await initInBrowserLlm(({ progress, text }) => {
        setLlmProgress(Math.max(0, Math.min(1, progress)));
        setLlmStatusText(text);
      });
      setLlmReady(true);
      setLlmLoading(false);
      if (result && lastQuery) {
        void runStreamForResult(lastQuery, result);
      }
    } catch {
      setLlmLoading(false);
      setLlmError('Could not start on-device WebGPU model in this browser. Instant guide still works.');
    }
  };

  const handleClear = () => {
    setResult(null);
    setInput('');
    setLastQuery('');
    setLlmError('');
    inputRef.current?.focus();
  };

  const evalHardware = result?.detectedHardware ?? hardware;
  const showSwitchDevice =
    result?.detectedHardware && result.detectedHardware.id !== hardware.id;

  const recommendedStackSlugs = result
    ? Array.from(
        new Set([
          ...result.models.map((item) => item.model.slug),
          ...result.playbooks.flatMap((pb) => [
            pb.primaryModelSlug,
            ...(pb.supportingModelSlugs ?? []),
          ]),
        ])
      ).slice(0, 6)
    : [];

  const handleLoadRecommendedStack = () => {
    if (recommendedStackSlugs.length === 0) return;
    loadStackIntoCart(recommendedStackSlugs);
    onNavigate?.();
    setCartDrawerOpen(true);
  };

  return (
    <div className="min-w-0 space-y-3">
      {/* Prompt Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAsk(input);
        }}
        className="flex items-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5 pl-3.5 shadow-sm transition-colors focus-within:border-[var(--link-wiki)]"
      >
        <Compass
          size={16}
          className="shrink-0 text-[var(--link-wiki)]"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything — e.g. 'Transcribe my lectures offline' or 'Replace ElevenLabs'"
          aria-label="Ask the OpenWeights AI guide"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--text-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90 cursor-pointer"
        >
          <span className="hidden sm:inline">Ask</span>
          <Send size={13} aria-hidden="true" />
        </button>
      </form>

      {/* 4 One-Tap Starter Chips (shown before first response) */}
      {!result ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {STARTER_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => handleAsk(chip)}
              className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--link-wiki)] hover:text-[var(--link-wiki)] cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>
      ) : (
        /* Smooth Expanded Response Drawer */
        <div className="min-w-0 space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-md sm:p-5">
          {/* Header Row: Mode Badge + Optional WebGPU Toggle + Clear */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-medium ${
                  result.mode === 'webgpu-llm'
                    ? 'border-[var(--forest)]/30 bg-[var(--forest)]/[0.07] text-[var(--forest)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                <Compass size={10} aria-hidden="true" />
                {result.mode === 'webgpu-llm'
                  ? 'On-Device Qwen2.5 0.5B · WebGPU'
                  : 'Instant Guide'}
              </span>

              {webGpuSupported && !llmReady && !llmLoading ? (
                <button
                  type="button"
                  onClick={() => void handleUpgradeToWebGpu()}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--link-wiki)]/40 bg-[var(--link-wiki)]/8 px-2.5 py-0.5 text-[11px] font-medium text-[var(--link-wiki)] transition-colors hover:bg-[var(--link-wiki)]/15 cursor-pointer"
                >
                  <Cpu size={11} aria-hidden="true" />
                  <span>Run Free In-Browser AI (WebGPU)</span>
                </button>
              ) : null}
            </div>

            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X size={12} aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>

          {/* Live WebGPU Download Progress */}
          {llmLoading ? (
            <div className="space-y-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-[var(--text-primary)]">
                  Downloading Qwen2.5 0.5B to your browser GPU…
                </span>
                <span className="shrink-0 font-mono tabular-nums text-[var(--link-wiki)]">
                  {Math.round(llmProgress * 100)}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
                <div
                  className="h-full rounded-full bg-[var(--link-wiki)] transition-all duration-200"
                  style={{ width: `${Math.max(3, Math.round(llmProgress * 100))}%` }}
                />
              </div>
              {llmStatusText ? (
                <p className="m-0 truncate font-mono text-[10.5px] text-[var(--text-muted)]">
                  {llmStatusText}
                </p>
              ) : null}
            </div>
          ) : null}

          {llmError ? (
            <p className="m-0 rounded-lg border border-[var(--ochre)]/30 bg-[var(--ochre)]/[0.07] px-3 py-2 text-xs text-[var(--ochre)]">
              {llmError}
            </p>
          ) : null}

          {/* Plain-English Answer */}
          <p className="m-0 text-sm leading-relaxed text-[var(--text-primary)]">
            {result.answer}
            {streaming ? (
              <span
                className="ml-1 inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-[var(--link-wiki)] align-middle"
                aria-hidden="true"
              />
            ) : null}
          </p>

          {/* Detected Hardware Switch CTA */}
          {showSwitchDevice && result.detectedHardware ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--link-wiki)]/35 bg-[var(--link-wiki)]/8 px-3.5 py-2.5 text-xs">
              <span className="text-[var(--text-primary)]">
                Showing fit results for{' '}
                <strong className="font-mono">{result.detectedHardware.shortName}</strong>.
              </span>
              <button
                type="button"
                onClick={() => setHardware(result.detectedHardware!)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--link-wiki)] px-3 py-1 text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
              >
                <Cpu size={12} aria-hidden="true" />
                <span>Switch my device to {result.detectedHardware.shortName}</span>
              </button>
            </div>
          ) : null}

          {/* Recommended Playbooks */}
          {result.playbooks.length > 0 ? (
            <div className="space-y-2">
              <h3 className="m-0 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
                Recommended Playbooks
              </h3>
              <div className={`grid grid-cols-1 gap-2.5 ${compact ? '' : 'sm:grid-cols-2'}`}>
                {result.playbooks.map((pb) => (
                  <a
                    key={pb.slug}
                    href={`#/playbook/${pb.slug}`}
                    onClick={() => onNavigate?.()}
                    className="flex min-w-0 flex-col justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5 no-underline transition-colors hover:border-[var(--link-wiki)]"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                        {pb.replacesTools.length > 0 ? (
                          <span className="font-mono text-[var(--text-muted)]">
                            Replaces {pb.replacesTools.slice(0, 2).join(', ')} · {pb.setupMinutes} min setup
                          </span>
                        ) : null}
                      </div>
                      <span className="block font-serif text-base font-semibold leading-snug text-[var(--text-primary)]">
                        {pb.title}
                      </span>
                      <p className="m-0 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {pb.hook}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {pb.runsOnAlmostAnything ? (
                        <span className="rounded-full border border-[var(--forest)]/20 bg-[var(--forest)]/[0.07] px-2 py-0.5 text-[10px] font-medium text-[var(--forest)]">
                          Runs on almost any laptop
                        </span>
                      ) : (
                        <span className="text-[10.5px] text-[var(--text-muted)]">
                          {pb.hardwareFloorLabel}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--link-wiki)]">
                        Open <ArrowRight size={11} aria-hidden="true" />
                      </span>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          ) : null}

          {/* Matched Models with 1-Click Copy Command */}
          {result.models.length > 0 ? (
            <div className="space-y-2">
              <h3 className="m-0 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
                Matched Models for {evalHardware.shortName}
              </h3>
              <div className="space-y-2">
                {result.models.slice(0, compact ? 2 : 3).map(({ model, pairing }) => {
                  const quantObj =
                    model.quants.find((q) => q.format === pairing.bestQuant.format) ??
                    model.quants[0];
                  const oneLine = getOneLineRunCommand(model, quantObj, evalHardware);
                  return (
                    <div
                      key={model.slug}
                      className="min-w-0 space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <a
                            href={`#/model/${model.slug}`}
                            onClick={() => onNavigate?.()}
                            className="inline-flex items-center gap-1.5 font-serif text-base font-semibold text-[var(--text-primary)] no-underline hover:text-[var(--link-wiki)]"
                          >
                            <BookOpen size={13} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                            <span className="truncate">{model.name}</span>
                          </a>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                            <span>{model.publisher}</span>
                            <span className="inline-flex items-center gap-1">
                              <Download size={10} aria-hidden="true" />
                              {getFriendlyDownloadSize(pairing.bestQuant.diskGb)}
                            </span>
                          </div>
                        </div>
                        <FitBadge status={pairing.bestStatus} size="xs" />
                      </div>

                      <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-code)] px-2.5 py-1.5">
                        <code className="thin-scrollbar min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[11px] text-[var(--text-primary)]">
                          {oneLine.command}
                        </code>
                        <CopyButton text={oneLine.command} size="xs" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Add Recommended Stack to Cart Action */}
          {recommendedStackSlugs.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5">
              <div className="min-w-0 text-xs text-[var(--text-secondary)]">
                Bundle{' '}
                <strong className="font-semibold text-[var(--text-primary)]">
                  {recommendedStackSlugs.length} recommended model{recommendedStackSlugs.length === 1 ? '' : 's'}
                </strong>{' '}
                into your personal setup script.
              </div>
              <button
                type="button"
                onClick={handleLoadRecommendedStack}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--text-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90 cursor-pointer"
              >
                <Layers size={12} aria-hidden="true" />
                <span>Add Recommended Stack to Cart</span>
              </button>
            </div>
          ) : null}

          {/* Guide Link & Follow-Up Chips */}
          <div className="flex flex-col gap-2.5 border-t border-[var(--border-hairline)] pt-3">
            {result.guides[0] ? (
              <a
                href={`#/guide/${result.guides[0].slug}`}
                onClick={() => onNavigate?.()}
                className="inline-flex w-fit items-center gap-1.5 text-xs font-medium wiki-link"
              >
                <FileText size={12} aria-hidden="true" />
                <span>Read guide: {result.guides[0].title}</span>
                <ArrowRight size={11} aria-hidden="true" />
              </a>
            ) : null}

            {result.followUpChips.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {result.followUpChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleAsk(chip)}
                    className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--link-wiki)] hover:text-[var(--link-wiki)] cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

export function ConciergeWidget({ variant = 'inline' }: ConciergeWidgetProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (variant !== 'floating' || !open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [variant, open]);

  if (variant === 'inline') {
    return <ConciergePanel />;
  }

  return (
    <>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-end bg-[#131210]/35 backdrop-blur-xs p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="OpenWeights AI Guide"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="flex max-h-[82vh] w-full flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl sm:w-[440px]">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <Compass size={15} className="shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
                <span className="truncate font-serif text-base font-semibold text-[var(--text-primary)]">
                  Ask AI Guide
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI Guide"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-hairline)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
            <div className="thin-scrollbar flex-1 overflow-y-auto p-3.5 sm:p-4">
              <ConciergePanel compact onNavigate={() => setOpen(false)} />
            </div>
          </div>
        </div>
      ) : null}

      <div className="mx-auto mt-8 flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--signal)_12%,transparent)] text-[var(--signal)]">
              <Compass size={14} aria-hidden="true" />
            </span>
            <p className="m-0 text-xs text-[var(--text-secondary)]">
              <strong className="font-semibold text-[var(--text-primary)]">Need help picking a model or stack?</strong>{' '}
              Describe your goal and get an instant local recipe matched to your device.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label="Open AI Guide"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[var(--text-primary)] px-4 py-2 text-xs font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90 cursor-pointer"
          >
            <Compass size={13} aria-hidden="true" />
            <span>Ask AI Guide</span>
          </button>
        </div>
      </div>
    </>
  );
}
