import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  AudioLines,
  BookOpen,
  Check,
  Compass,
  Cpu,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Mic,
  RotateCcw,
  Send,
  Terminal,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  HYBRID_GOAL_CHIPS,
  HYBRID_INTERFACE_CHIPS,
  initInBrowserLlm,
  isInBrowserLlmReady,
  isWebGpuAvailable,
  routeHybridIntent,
  routeUserQuery,
  streamInBrowserLlmReply,
  type ConciergeRecommendation,
  type HybridGoalId,
  type HybridInterfacePref,
} from '../lib/concierge';
import { getFriendlyDownloadSize, getFriendlySpeedText, getOneLineRunCommand } from '../lib/plainEnglish';
import { INTERFACE_CHOICES } from '../types/cart';
import { useWiki } from '../context/WikiContext';
import { FitBadge } from './FitBadge';
import { CopyButton } from './CopyButton';

export interface ConciergeWidgetProps {
  /** 'inline' renders the flagship hybrid stack router on Home; 'floating' renders the compact in-flow AI Guide on sub-pages */
  variant?: 'inline' | 'floating';
}

/* ------------------------------------------------------------------ */
/* Shared WebGPU enhancement hook                                      */
/* ------------------------------------------------------------------ */

function useWebGpuEngine() {
  const [ready, setReady] = useState<boolean>(() => isInBrowserLlmReady());
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [error, setError] = useState('');
  const supported = isWebGpuAvailable();

  const start = async (): Promise<boolean> => {
    if (ready) return true;
    if (loading) return false;
    setLoading(true);
    setError('');
    setProgress(0);
    setStatusText('Preparing WebGPU engine...');
    try {
      await initInBrowserLlm(({ progress: p, text }) => {
        setProgress(Math.max(0, Math.min(1, p)));
        setStatusText(text);
      });
      setReady(true);
      return true;
    } catch {
      setError('Could not start the on-device WebGPU model in this browser. The instant verified answer still works.');
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { ready, loading, progress, statusText, error, setError, supported, start };
}

function WebGpuProgress({ progress, statusText }: { progress: number; statusText: string }) {
  return (
    <div className="space-y-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate font-medium text-[var(--text-primary)]">
          Downloading Qwen2.5 0.5B to your browser GPU...
        </span>
        <span className="shrink-0 font-mono tabular-nums text-[var(--signal)]">
          {Math.round(progress * 100)}%
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
        <div
          className="h-full rounded-full bg-[var(--signal)] transition-all duration-200"
          style={{ width: `${Math.max(3, Math.round(progress * 100))}%` }}
        />
      </div>
      {statusText ? (
        <p className="m-0 truncate font-mono text-[10.5px] text-[var(--text-muted)]">{statusText}</p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Inline flagship: Hybrid Command & Mix-and-Match Studio              */
/* ------------------------------------------------------------------ */

const GOAL_ICONS: Record<HybridGoalId, LucideIcon> = {
  chat: MessageSquare,
  coding: Terminal,
  transcribe: Mic,
  voice: AudioLines,
  documents: FileText,
  creative: ImageIcon,
};

const EXAMPLE_PROMPTS = [
  'Code in VS Code + transcribe calls on my 16 GB laptop',
  'Chat with my tax PDFs on an old laptop with no GPU',
  'Replace ElevenLabs and Otter on my MacBook',
  'Best coding agent for an RTX 4090',
];

const SECTION_LABEL =
  'm-0 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[var(--text-muted)]';

function HybridStudio() {
  const { hardware, setHardware, prefs, loadStackIntoCart, setCartDrawerOpen } = useWiki();
  const [selectedGoals, setSelectedGoals] = useState<HybridGoalId[]>([]);
  const [selectedInterface, setSelectedInterface] = useState<HybridInterfacePref>('auto');
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [loadedSignature, setLoadedSignature] = useState('');
  const [enhanceOn, setEnhanceOn] = useState(false);
  const [enhancedText, setEnhancedText] = useState('');
  const [streaming, setStreaming] = useState(false);
  const runIdRef = useRef(0);
  const engine = useWebGpuEngine();

  const result = useMemo(
    () =>
      routeHybridIntent({
        selectedGoals,
        selectedInterface,
        queryText: query,
        hardware,
        prefs,
      }),
    [selectedGoals, selectedInterface, query, hardware, prefs]
  );

  const evalHardware = result.detectedHardware ?? hardware;
  const signature = `${result.stackModelSlugs.join(',')}|${result.recommendedInterfaceId}|${evalHardware.id}|${query}`;
  const isStarter = selectedGoals.length === 0 && result.goalsFromText.length === 0;
  const interfaceChoice = INTERFACE_CHOICES.find((c) => c.id === result.recommendedInterfaceId);
  const showSwitchDevice = result.detectedHardware && result.detectedHardware.id !== hardware.id;
  const justLoaded = loadedSignature === signature;

  // Optional local WebGPU enhancement: re-phrase the verified answer, never change the stack
  useEffect(() => {
    if (!enhanceOn || !engine.ready) {
      setEnhancedText('');
      return;
    }
    const runId = ++runIdRef.current;
    const timer = window.setTimeout(() => {
      setStreaming(true);
      setEnhancedText('');
      const promptText =
        query.trim() ||
        `Explain this local AI stack for ${result.resolvedGoals.join(', ')} in plain words.`;
      streamInBrowserLlmReply(promptText, result, hardware, (text) => {
        if (runIdRef.current === runId) setEnhancedText(text);
      })
        .then((finalText) => {
          if (runIdRef.current === runId) setEnhancedText(finalText);
        })
        .catch(() => {
          if (runIdRef.current === runId) {
            engine.setError('Local AI reply unavailable right now. Showing the instant verified answer.');
            setEnhancedText('');
          }
        })
        .finally(() => {
          if (runIdRef.current === runId) setStreaming(false);
        });
    }, 450);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enhanceOn, engine.ready, signature]);

  const toggleGoal = (id: HybridGoalId) => {
    setSelectedGoals((prev) => (prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]));
  };

  const submitText = (raw: string) => {
    const q = raw.trim();
    setInput(q);
    setQuery(q);
  };

  const handleReset = () => {
    setSelectedGoals([]);
    setSelectedInterface('auto');
    setInput('');
    setQuery('');
    setLoadedSignature('');
  };

  const handleLoadStack = () => {
    if (result.stackModelSlugs.length === 0) return;
    loadStackIntoCart(result.stackModelSlugs, result.recommendedInterfaceId);
    setLoadedSignature(signature);
    setCartDrawerOpen(true);
    if (typeof document !== 'undefined') {
      document.getElementById('atlas-cart')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleToggleEnhance = async () => {
    if (enhanceOn) {
      setEnhanceOn(false);
      return;
    }
    engine.setError('');
    const ok = await engine.start();
    setEnhanceOn(ok);
  };

  const pairingFor = (slug: string) => result.models.find((m) => m.model.slug === slug);

  return (
    <div className="min-w-0 max-w-full space-y-4 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 sm:p-5">
      {/* Header */}
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <p className={SECTION_LABEL}>Mix-and-match stack router</p>
          <p role="heading" aria-level={3} className="m-0 font-serif text-lg font-semibold leading-snug text-[var(--text-primary)] sm:text-xl">
            Tap what you want to do. Get a verified stack for your{' '}
            <span className="font-mono text-base text-[var(--signal)] sm:text-lg">{evalHardware.shortName}</span>.
          </p>
        </div>
        {!isStarter || query || selectedInterface !== 'auto' ? (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw size={12} aria-hidden="true" />
            <span>Reset</span>
          </button>
        ) : null}
      </div>

      {/* Row 1: goal chips (multi-select) */}
      <div role="group" aria-labelledby="ow-router-goals" className="min-w-0 space-y-2">
        <p id="ow-router-goals" className={SECTION_LABEL}>1. What do you want to do? (pick any)</p>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {HYBRID_GOAL_CHIPS.map((chip) => {
            const Icon = GOAL_ICONS[chip.id];
            const picked = selectedGoals.includes(chip.id);
            const fromText = !picked && result.goalsFromText.includes(chip.id);
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={picked}
                onClick={() => toggleGoal(chip.id)}
                title={chip.description}
                className={`flex min-w-0 cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                  picked
                    ? 'border-[var(--signal)] bg-[color-mix(in_srgb,var(--signal)_10%,transparent)] text-[var(--text-primary)]'
                    : fromText
                    ? 'border-dashed border-[var(--signal)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon
                  size={14}
                  className={`shrink-0 ${picked || fromText ? 'text-[var(--signal)]' : 'text-[var(--text-muted)]'}`}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 break-words leading-tight">{chip.label}</span>
                {picked ? <Check size={12} className="shrink-0 text-[var(--signal)]" aria-hidden="true" /> : null}
                {fromText ? <span className="sr-only">(matched from your words)</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 1b: interface preference (single select) */}
      <div role="group" aria-labelledby="ow-router-iface" className="min-w-0 space-y-2">
        <p id="ow-router-iface" className={SECTION_LABEL}>2. Where do you want to use it?</p>
        <div className="flex min-w-0 flex-wrap gap-1.5" role="radiogroup" aria-label="Preferred interface">
          {HYBRID_INTERFACE_CHIPS.map((chip) => {
            const active = selectedInterface === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelectedInterface(chip.id)}
                title={chip.description}
                className={`cursor-pointer rounded-full border px-3 py-1 text-[11.5px] font-medium transition-colors ${
                  active
                    ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {chip.label}
                {chip.id !== 'auto' ? (
                  <span className="hidden text-[10.5px] opacity-70 sm:inline"> · {chip.description}</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: natural-language mix-in */}
      <div className="min-w-0 space-y-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitText(input);
          }}
          className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center"
        >
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-1.5 focus-within:border-[var(--signal)]">
            <Compass size={15} className="shrink-0 text-[var(--signal)]" aria-hidden="true" />
            <span className="sr-only">Describe what you want in plain words</span>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Or describe what you want in plain words (e.g. 'code in VS Code + transcribe calls on my 16 GB laptop')..."
              className="min-w-0 flex-1 bg-transparent py-1 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
          </label>
          <button
            type="submit"
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--text-primary)] px-4 py-2 text-xs font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90"
          >
            <Send size={13} aria-hidden="true" />
            <span>Match My Stack</span>
          </button>
        </form>
        <div className="flex min-w-0 flex-wrap gap-1.5">
          {EXAMPLE_PROMPTS.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => submitText(ex)}
              className="max-w-full cursor-pointer truncate rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--signal)] hover:text-[var(--text-primary)]"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>

      {/* Live verified static output */}
      <section
        aria-live="polite"
        aria-label="Your verified stack"
        className="min-w-0 space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5 sm:p-4"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-[color-mix(in_srgb,var(--forest)_30%,transparent)] bg-[color-mix(in_srgb,var(--forest)_8%,transparent)] px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-[var(--forest)]">
            <Check size={10} aria-hidden="true" />
            Verified from catalog + fit math
          </span>
          {isStarter ? (
            <span className="rounded-full border border-[var(--border-hairline)] px-2.5 py-0.5 font-mono text-[10.5px] text-[var(--text-muted)]">
              Starter mix
            </span>
          ) : null}
          {query ? (
            <span className="min-w-0 max-w-full truncate rounded-full border border-[var(--border-hairline)] px-2.5 py-0.5 font-mono text-[10.5px] text-[var(--text-muted)]">
              Mixed in: "{query}"
            </span>
          ) : null}
        </div>

        {/* Verdict */}
        <div className="min-w-0 space-y-2">
          <p className="m-0 break-words text-sm leading-relaxed text-[var(--text-primary)]">{result.answer}</p>
          <p className="m-0 break-words border-l-2 border-[var(--ochre)] pl-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            <strong className="font-semibold text-[var(--text-primary)]">Speed on your computer: </strong>
            {result.estimatedTimeFeel}
          </p>
        </div>

        {showSwitchDevice && result.detectedHardware ? (
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-[color-mix(in_srgb,var(--signal)_35%,transparent)] bg-[color-mix(in_srgb,var(--signal)_7%,transparent)] px-3 py-2 text-xs">
            <span className="min-w-0 text-[var(--text-primary)]">
              Fit checked for <strong className="font-mono">{result.detectedHardware.shortName}</strong> from your words.
            </span>
            <button
              type="button"
              onClick={() => setHardware(result.detectedHardware!)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--signal)] px-3 py-1 text-xs font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90"
            >
              <Cpu size={12} aria-hidden="true" />
              <span>Make this my device</span>
            </button>
          </div>
        ) : null}

        {/* Matched verified models */}
        <div className="min-w-0 space-y-2">
          <p role="heading" aria-level={4} className={SECTION_LABEL}>Matched verified models</p>
          <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2">
            {result.stackRoles.map((role) => {
              const item = pairingFor(role.slug);
              if (!item) return null;
              const { model, pairing } = item;
              return (
                <li
                  key={role.slug}
                  className="min-w-0 space-y-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
                >
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <span className="min-w-0 truncate rounded-md bg-[color-mix(in_srgb,var(--ultra)_9%,transparent)] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[var(--ultra)]">
                      {role.roleLabel}
                    </span>
                    <FitBadge status={pairing.bestStatus} size="xs" />
                  </div>
                  <a
                    href={`#/model/${model.slug}`}
                    className="flex min-w-0 items-center gap-1.5 font-serif text-[15px] font-semibold text-[var(--text-primary)] no-underline hover:text-[var(--signal)]"
                  >
                    <BookOpen size={13} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                    <span className="min-w-0 truncate">{model.name}</span>
                  </a>
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Download size={10} aria-hidden="true" />
                      {getFriendlyDownloadSize(pairing.bestQuant.diskGb)}
                    </span>
                    <span className="min-w-0 truncate">{getFriendlySpeedText(pairing.bestQuant, model.modality)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Best interface card */}
        <div className="min-w-0 space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <p role="heading" aria-level={4} className={SECTION_LABEL}>Best interface for this mix</p>
            {interfaceChoice ? (
              <span className="font-mono text-[10.5px] text-[var(--text-muted)]">Opens at {interfaceChoice.localUrl}</span>
            ) : null}
          </div>
          <div className="min-w-0 space-y-1">
            <p className="m-0 font-serif text-base font-semibold text-[var(--text-primary)]">
              {result.recommendedAppTip.name}
              {result.recommendedAppTip.url ? (
                <a
                  href={result.recommendedAppTip.url}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-2 inline-flex items-center gap-1 align-middle font-sans text-[11px] font-medium text-[var(--signal)] no-underline hover:underline"
                >
                  Site <ExternalLink size={10} aria-hidden="true" />
                </a>
              ) : null}
            </p>
            <p className="m-0 break-words text-xs leading-relaxed text-[var(--text-secondary)]">
              {result.recommendedAppTip.why}
            </p>
          </div>
          {result.companionAppTips.length > 0 ? (
            <ul className="m-0 list-none space-y-1 border-t border-[var(--border-hairline)] p-0 pt-2">
              {result.companionAppTips.map((tip) => (
                <li key={tip.name} className="min-w-0 break-words text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                  <strong className="font-semibold text-[var(--text-primary)]">Also great: </strong>
                  {tip.url ? (
                    <a href={tip.url} target="_blank" rel="noreferrer" className="font-medium text-[var(--signal)] no-underline hover:underline">
                      {tip.name}
                    </a>
                  ) : (
                    <span className="font-medium text-[var(--text-primary)]">{tip.name}</span>
                  )}
                  {' '}— {tip.why}
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        {/* CTAs */}
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={handleLoadStack}
            disabled={result.stackModelSlugs.length === 0}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--signal)] px-4 py-2.5 text-sm font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {justLoaded ? <Check size={14} aria-hidden="true" /> : <Layers size={14} aria-hidden="true" />}
            <span>{justLoaded ? 'Stack loaded into your cart' : 'Load This Exact Stack Into My Cart'}</span>
          </button>
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <a href="#/compare" className="inline-flex items-center gap-1 font-medium wiki-link">
              Compare models <ArrowRight size={11} aria-hidden="true" />
            </a>
            <a href="#/interface" className="inline-flex items-center gap-1 font-medium wiki-link">
              Inspect interfaces <ArrowRight size={11} aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Optional WebGPU enhancement */}
        {engine.supported ? (
          <div className="min-w-0 space-y-2 border-t border-[var(--border-hairline)] pt-3">
            <label className="flex min-w-0 cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={enhanceOn}
                disabled={engine.loading}
                onChange={() => void handleToggleEnhance()}
                className="h-3.5 w-3.5 shrink-0 accent-[var(--signal)]"
              />
              <span className="min-w-0">
                Enhance answer with local WebGPU AI{' '}
                <span className="text-[var(--text-muted)]">(free, runs in your browser, never changes the stack)</span>
              </span>
            </label>
            {engine.loading ? <WebGpuProgress progress={engine.progress} statusText={engine.statusText} /> : null}
            {engine.error ? (
              <p className="m-0 rounded-lg border border-[color-mix(in_srgb,var(--ochre)_30%,transparent)] bg-[color-mix(in_srgb,var(--ochre)_7%,transparent)] px-3 py-2 text-xs text-[var(--ochre)]">
                {engine.error}
              </p>
            ) : null}
            {enhanceOn && (enhancedText || streaming) ? (
              <p className="m-0 break-words rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-xs leading-relaxed text-[var(--text-primary)]">
                <span className="mr-1 font-mono text-[10px] uppercase tracking-wide text-[var(--forest)]">On-device AI:</span>
                {enhancedText}
                {streaming ? (
                  <span className="ml-1 inline-block h-3 w-1.5 animate-pulse rounded-xs bg-[var(--signal)] align-middle" aria-hidden="true" />
                ) : null}
              </p>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Compact conversational panel (floating variant on sub-pages)        */
/* ------------------------------------------------------------------ */

const STARTER_CHIPS = [
  'Transcribe meetings offline',
  'Turn PDFs into an audiobook',
  'Chat with my private PDFs',
  'What runs on an 8 GB laptop?',
];

interface ConciergePanelProps {
  onNavigate?: () => void;
}

function ConciergePanel({ onNavigate }: ConciergePanelProps) {
  const { hardware, setHardware, prefs, loadStackIntoCart, setCartDrawerOpen } = useWiki();
  const [input, setInput] = useState('');
  const [lastQuery, setLastQuery] = useState('');
  const [result, setResult] = useState<ConciergeRecommendation | null>(null);
  const [streaming, setStreaming] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const engine = useWebGpuEngine();

  const runStreamForResult = async (queryText: string, routed: ConciergeRecommendation) => {
    setStreaming(true);
    engine.setError('');
    try {
      const finalText = await streamInBrowserLlmReply(queryText, routed, hardware, (deltaText) => {
        setResult((prev) => (prev ? { ...prev, answer: deltaText, mode: 'webgpu-llm' } : prev));
      });
      setResult((prev) => (prev ? { ...prev, answer: finalText || routed.answer, mode: 'webgpu-llm' } : prev));
    } catch {
      engine.setError('Local AI reply unavailable. Showing the instant guide instead.');
    } finally {
      setStreaming(false);
    }
  };

  const handleAsk = (rawQuery: string) => {
    const q = rawQuery.trim();
    if (!q) return;
    setInput(q);
    setLastQuery(q);
    engine.setError('');
    const routed = routeUserQuery(q, hardware, prefs);
    setResult(routed);
    if (engine.ready && isInBrowserLlmReady()) void runStreamForResult(q, routed);
  };

  const handleUpgrade = async () => {
    const ok = await engine.start();
    if (ok && result && lastQuery) void runStreamForResult(lastQuery, result);
  };

  const handleClear = () => {
    setResult(null);
    setInput('');
    setLastQuery('');
    engine.setError('');
    inputRef.current?.focus();
  };

  const evalHardware = result?.detectedHardware ?? hardware;
  const showSwitchDevice = result?.detectedHardware && result.detectedHardware.id !== hardware.id;
  const stackSlugs = result?.stackModelSlugs ?? [];

  const handleLoadStack = () => {
    if (!result || stackSlugs.length === 0) return;
    loadStackIntoCart(stackSlugs, result.recommendedInterfaceId);
    onNavigate?.();
    setCartDrawerOpen(true);
  };

  return (
    <div className="min-w-0 space-y-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAsk(input);
        }}
        className="flex min-w-0 items-center gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 pl-3.5 transition-colors focus-within:border-[var(--signal)]"
      >
        <Compass size={16} className="shrink-0 text-[var(--signal)]" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything, e.g. 'Transcribe my lectures offline'"
          aria-label="Ask the OpenWeights AI guide"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--text-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90"
        >
          <span className="hidden sm:inline">Ask</span>
          <Send size={13} aria-hidden="true" />
        </button>
      </form>

      {!result ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {STARTER_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => handleAsk(chip)}
              className="cursor-pointer rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--signal)] hover:text-[var(--text-primary)]"
            >
              {chip}
            </button>
          ))}
        </div>
      ) : (
        <div className="min-w-0 space-y-3.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-medium ${
                  result.mode === 'webgpu-llm'
                    ? 'border-[color-mix(in_srgb,var(--forest)_30%,transparent)] bg-[color-mix(in_srgb,var(--forest)_7%,transparent)] text-[var(--forest)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                <Compass size={10} aria-hidden="true" />
                {result.mode === 'webgpu-llm' ? 'On-Device Qwen2.5 0.5B · WebGPU' : 'Instant Guide'}
              </span>
              {engine.supported && !engine.ready && !engine.loading ? (
                <button
                  type="button"
                  onClick={() => void handleUpgrade()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[color-mix(in_srgb,var(--signal)_40%,transparent)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--signal)] transition-colors hover:bg-[color-mix(in_srgb,var(--signal)_10%,transparent)]"
                >
                  <Cpu size={11} aria-hidden="true" />
                  <span>Enhance with local WebGPU AI</span>
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <X size={12} aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>

          {engine.loading ? <WebGpuProgress progress={engine.progress} statusText={engine.statusText} /> : null}
          {engine.error ? (
            <p className="m-0 rounded-lg border border-[color-mix(in_srgb,var(--ochre)_30%,transparent)] bg-[color-mix(in_srgb,var(--ochre)_7%,transparent)] px-3 py-2 text-xs text-[var(--ochre)]">
              {engine.error}
            </p>
          ) : null}

          <p className="m-0 break-words text-sm leading-relaxed text-[var(--text-primary)]">
            {result.answer}
            {streaming ? (
              <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-[var(--signal)] align-middle" aria-hidden="true" />
            ) : null}
          </p>
          <p className="m-0 break-words text-xs text-[var(--text-secondary)]">
            <strong className="font-semibold text-[var(--text-primary)]">Speed: </strong>
            {result.estimatedTimeFeel}
          </p>

          {showSwitchDevice && result.detectedHardware ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[color-mix(in_srgb,var(--signal)_35%,transparent)] bg-[color-mix(in_srgb,var(--signal)_7%,transparent)] px-3 py-2 text-xs">
              <span className="min-w-0 text-[var(--text-primary)]">
                Showing fit for <strong className="font-mono">{result.detectedHardware.shortName}</strong>.
              </span>
              <button
                type="button"
                onClick={() => setHardware(result.detectedHardware!)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--signal)] px-3 py-1 text-xs font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90"
              >
                <Cpu size={12} aria-hidden="true" />
                <span>Switch to {result.detectedHardware.shortName}</span>
              </button>
            </div>
          ) : null}

          {result.models.length > 0 ? (
            <div className="space-y-2">
              <p role="heading" aria-level={3} className={SECTION_LABEL}>Matched models for {evalHardware.shortName}</p>
              {result.models.slice(0, 2).map(({ model, pairing }) => {
                const quantObj = model.quants.find((q) => q.format === pairing.bestQuant.format) ?? model.quants[0];
                const oneLine = getOneLineRunCommand(model, quantObj, evalHardware);
                return (
                  <div key={model.slug} className="min-w-0 space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <a
                          href={`#/model/${model.slug}`}
                          onClick={() => onNavigate?.()}
                          className="inline-flex min-w-0 items-center gap-1.5 font-serif text-base font-semibold text-[var(--text-primary)] no-underline hover:text-[var(--signal)]"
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
                    <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5">
                      <code className="thin-scrollbar min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[11px] text-[var(--text-primary)]">
                        {oneLine.command}
                      </code>
                      <CopyButton text={oneLine.command} size="xs" />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          {stackSlugs.length > 0 ? (
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2.5">
              <div className="min-w-0 text-xs text-[var(--text-secondary)]">
                <strong className="font-semibold text-[var(--text-primary)]">
                  {stackSlugs.length} verified model{stackSlugs.length === 1 ? '' : 's'}
                </strong>{' '}
                in {result.recommendedAppTip.name}.
              </div>
              <button
                type="button"
                onClick={handleLoadStack}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--text-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90"
              >
                <Layers size={12} aria-hidden="true" />
                <span>Load This Stack Into My Cart</span>
              </button>
            </div>
          ) : null}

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
                    className="cursor-pointer rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--signal)] hover:text-[var(--text-primary)]"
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
    return <HybridStudio />;
  }

  // Floating variant: an in-flow editorial strip that expands in place (never overlaps page cards)
  return (
    <div className="mx-auto mt-8 w-full max-w-6xl px-4 sm:px-6">
      <div className="min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--signal)_12%,transparent)] text-[var(--signal)]">
              <Compass size={14} aria-hidden="true" />
            </span>
            <p className="m-0 min-w-0 text-xs text-[var(--text-secondary)]">
              <strong className="font-semibold text-[var(--text-primary)]">Need help picking a model or stack?</strong>{' '}
              Describe your goal and get a verified local stack matched to your device.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="ow-ai-guide-panel"
            className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full bg-[var(--text-primary)] px-4 py-2 text-xs font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90"
          >
            {open ? <X size={13} aria-hidden="true" /> : <Compass size={13} aria-hidden="true" />}
            <span>{open ? 'Close AI Guide' : 'Ask AI Guide'}</span>
          </button>
        </div>
        {open ? (
          <div
            id="ow-ai-guide-panel"
            role="region"
            aria-label="OpenWeights AI Guide"
            className="min-w-0 border-t border-[var(--border-hairline)] p-3.5 sm:p-4"
          >
            <ConciergePanel onNavigate={() => setOpen(false)} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
