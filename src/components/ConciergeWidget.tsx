import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  AudioLines,
  BookOpen,
  Check,
  Compass,
  Cpu,
  Download,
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
import { getFriendlyDownloadSize, getOneLineRunCommand } from '../lib/plainEnglish';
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

const SECTION_LABEL =
  'm-0 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[var(--text-muted)]';

const GOAL_SHORT_LABELS: Record<HybridGoalId, string> = {
  chat: 'Chat',
  coding: 'Code',
  transcribe: 'Transcribe',
  voice: 'Voice',
  documents: 'PDFs',
  creative: 'Media',
};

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
  const totalGb = result.stackRoles.reduce(
    (sum, role) => sum + (pairingFor(role.slug)?.pairing.bestQuant.diskGb ?? 0),
    0
  );
  const totalLabel = totalGb < 1 ? `${Math.round(totalGb * 1000)} MB` : `${totalGb.toFixed(1)} GB`;

  return (
    <div className="min-w-0 max-w-full space-y-3 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
      {/* Row 1: sleek command bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitText(input);
        }}
        className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center"
      >
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-1.5 focus-within:border-[var(--signal)]">
          <Compass size={15} className="shrink-0 text-[var(--signal)]" aria-hidden="true" />
          <span className="sr-only">Describe what you want to run locally</span>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Tell us what you want on ${evalHardware.shortName} (e.g. "code in VS Code + transcribe calls")...`}
            className="min-w-0 flex-1 bg-transparent py-1 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
        </label>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="submit"
            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--text-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90 sm:flex-none"
          >
            <Send size={13} aria-hidden="true" />
            <span>Match</span>
          </button>
          {!isStarter || query || selectedInterface !== 'auto' ? (
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset mix"
              title="Reset"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw size={13} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </form>

      {/* Row 2: single-line visual goal pills + compact app selector */}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Capabilities" className="flex min-w-0 flex-wrap gap-1.5">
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
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  picked
                    ? 'border-[var(--signal)] bg-[color-mix(in_srgb,var(--signal)_12%,transparent)] text-[var(--text-primary)]'
                    : fromText
                    ? 'border-dashed border-[var(--signal)] bg-[var(--bg-page)] text-[var(--text-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon
                  size={13}
                  className={`shrink-0 ${picked || fromText ? 'text-[var(--signal)]' : 'text-[var(--text-muted)]'}`}
                  aria-hidden="true"
                />
                <span>{GOAL_SHORT_LABELS[chip.id]}</span>
              </button>
            );
          })}
        </div>

        <label className="inline-flex shrink-0 items-center gap-1.5 text-xs text-[var(--text-muted)]">
          <span className="font-mono text-[10px] uppercase tracking-wider">App</span>
          <select
            aria-label="Preferred interface"
            value={selectedInterface}
            onChange={(e) => setSelectedInterface(e.target.value as HybridInterfacePref)}
            className="cursor-pointer rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--signal)] focus:outline-none"
          >
            {HYBRID_INTERFACE_CHIPS.map((chip) => (
              <option key={chip.id} value={chip.id}>
                {chip.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Row 3: 1-glance verified stack strip */}
      <div
        aria-live="polite"
        className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {result.stackRoles.map((role) => {
              const item = pairingFor(role.slug);
              if (!item) return null;
              return (
                <a
                  key={role.slug}
                  href={`#/model/${item.model.slug}`}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] no-underline hover:border-[var(--signal)]"
                >
                  <span className="truncate">{item.model.name}</span>
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">{role.roleLabel}</span>
                </a>
              );
            })}
            <span className="inline-flex items-center gap-1 rounded-lg bg-[color-mix(in_srgb,var(--forest)_10%,transparent)] px-2 py-1 font-mono text-[10.5px] font-medium text-[var(--forest)]">
              {interfaceChoice?.name ?? result.recommendedAppTip.name}
            </span>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] text-[var(--text-secondary)]">
            <span className="font-mono text-[11px] text-[var(--text-muted)]">~{totalLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="min-w-0 truncate">{result.estimatedTimeFeel}</span>
            {showSwitchDevice && result.detectedHardware ? (
              <button
                type="button"
                onClick={() => setHardware(result.detectedHardware!)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--signal)_12%,transparent)] px-2 py-0.5 text-[11px] font-semibold text-[var(--signal)] hover:underline"
              >
                <Cpu size={11} aria-hidden="true" />
                Switch to {result.detectedHardware.shortName}
              </button>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={handleLoadStack}
          disabled={result.stackModelSlugs.length === 0}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[var(--signal)] px-4 py-2 text-xs font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {justLoaded ? <Check size={13} aria-hidden="true" /> : <Layers size={13} aria-hidden="true" />}
          <span>{justLoaded ? 'Loaded' : 'Load Stack'}</span>
        </button>
      </div>

      {/* Tiny optional WebGPU line only when active/loading */}
      {engine.supported && (enhanceOn || engine.loading || engine.error) ? (
        <div className="space-y-1.5 text-xs">
          {engine.loading ? <WebGpuProgress progress={engine.progress} statusText={engine.statusText} /> : null}
          {engine.error ? <p className="m-0 text-[var(--ochre)]">{engine.error}</p> : null}
          {enhanceOn && (enhancedText || streaming) ? (
            <p className="m-0 rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]">
              {enhancedText}
            </p>
          ) : null}
        </div>
      ) : null}
      {engine.supported && !enhanceOn && !engine.loading ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void handleToggleEnhance()}
            className="cursor-pointer border-0 bg-transparent p-0 font-mono text-[10.5px] text-[var(--text-muted)] hover:text-[var(--signal)]"
          >
            + Enable local WebGPU summary
          </button>
        </div>
      ) : null}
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
