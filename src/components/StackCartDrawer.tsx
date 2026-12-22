import { useEffect, useMemo } from 'react';
import {
  ArrowRight,
  Check,
  Code2,
  Cpu,
  Download,
  ExternalLink,
  Layers,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import type { ModelEntry } from '../types/model';
import { INTERFACE_CHOICES } from '../types/cart';
import { ALL_MODELS, getModelBySlug } from '../data/models';
import {
  generateStackBundle,
  getRecommendedStacksForHardware,
} from '../lib/stackScript';
import { getFriendlyDownloadSize } from '../lib/plainEnglish';
import { useWiki } from '../context/WikiContext';
import { FitBadge } from './FitBadge';
import { CopyButton } from './CopyButton';
import { getModalityMeta } from './formatters';

function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function StackCartDrawer() {
  const {
    cartModelSlugs,
    cartInterface,
    cartDrawerOpen,
    setCartDrawerOpen,
    removeFromCart,
    setCartInterface,
    loadStackIntoCart,
    clearCart,
    hardware,
    prefs,
    pairingMap,
    setHardwareModalOpen,
  } = useWiki();

  useEffect(() => {
    if (!cartDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCartDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cartDrawerOpen, setCartDrawerOpen]);

  const cartModels = useMemo(
    () =>
      cartModelSlugs
        .map((slug) => getModelBySlug(slug))
        .filter((m): m is ModelEntry => Boolean(m)),
    [cartModelSlugs]
  );

  const recommendedStacks = useMemo(
    () => getRecommendedStacksForHardware(hardware, ALL_MODELS, prefs),
    [hardware, prefs]
  );

  const bundle = useMemo(
    () => generateStackBundle(cartModels, cartInterface, hardware, prefs),
    [cartModels, cartInterface, hardware, prefs]
  );

  if (!cartDrawerOpen) return null;

  const verdictToneClasses =
    bundle.verdictTone === 'great'
      ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200'
      : bundle.verdictTone === 'tight'
      ? 'border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200'
      : 'border-rose-200 bg-rose-50/80 text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-200';

  const verdictDotClass =
    bundle.verdictTone === 'great'
      ? 'bg-emerald-500'
      : bundle.verdictTone === 'tight'
      ? 'bg-amber-500'
      : 'bg-rose-500';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stack-cart-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setCartDrawerOpen(false);
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--accent-cobalt)]">
              <Layers size={16} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="stack-cart-title"
                className="m-0 truncate font-display text-base font-bold tracking-tight text-[var(--text-primary)]"
              >
                Stack Cart ({cartModels.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  setHardwareModalOpen(true);
                }}
                className="inline-flex max-w-full items-center gap-1 border-0 bg-transparent p-0 text-[11.5px] text-[var(--text-muted)] hover:text-[var(--accent-cobalt)] cursor-pointer"
              >
                <Cpu size={11} className="shrink-0" aria-hidden="true" />
                <span className="truncate font-mono">{hardware.shortName}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            aria-label="Close Stack Cart"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="thin-scrollbar flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
          {/* Verdict + Summary Strip */}
          {cartModels.length > 0 ? (
            <div className={`rounded-xl border px-3.5 py-2.5 text-xs space-y-1.5 ${verdictToneClasses}`}>
              <div className="flex items-start gap-2">
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${verdictDotClass}`}
                  aria-hidden="true"
                />
                <p className="m-0 font-medium leading-snug">{bundle.verdictLabel}</p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 pl-4 font-mono text-[11px] opacity-85 tabular-nums">
                <span>Total download: ~{bundle.totalDownloadGb} GB</span>
                <span>Peak memory: ~{bundle.peakMemoryGb} GB</span>
              </div>
            </div>
          ) : null}

          {/* Models List or Empty Quick-Load Recommendations */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="m-0 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
                Models in Your Stack
              </h3>
              {cartModels.length > 0 ? (
                <button
                  type="button"
                  onClick={clearCart}
                  className="inline-flex items-center gap-1 rounded-md border-0 bg-transparent px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <Trash2 size={11} aria-hidden="true" />
                  <span>Clear all</span>
                </button>
              ) : null}
            </div>

            {cartModels.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] p-4 space-y-3">
                <div className="space-y-1">
                  <p className="m-0 text-sm font-semibold text-[var(--text-primary)]">
                    Your Stack Cart is empty
                  </p>
                  <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Load a recommended setup tailored for{' '}
                    <span className="font-mono">{hardware.shortName}</span>, or add individual
                    models from the Library.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="m-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Load a Recommended Stack
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {recommendedStacks.map((rec) => (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => loadStackIntoCart(rec.modelSlugs, rec.interfaceId)}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-cobalt)] hover:text-[var(--accent-cobalt)] cursor-pointer"
                      >
                        <Layers size={11} aria-hidden="true" />
                        <span>{rec.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]">
                {cartModels.map((model) => {
                  const pair = pairingMap[model.slug];
                  return (
                    <div
                      key={model.slug}
                      className="flex items-start justify-between gap-2.5 px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <a
                            href={`#/model/${model.slug}`}
                            onClick={() => setCartDrawerOpen(false)}
                            className="truncate text-sm font-semibold text-[var(--text-primary)] no-underline hover:text-[var(--accent-cobalt)]"
                          >
                            {model.name}
                          </a>
                          {pair ? <FitBadge status={pair.bestStatus} size="xs" /> : null}
                        </div>
                        <p className="m-0 text-[11px] text-[var(--text-muted)]">
                          {getModalityMeta(model.modality).shortLabel}
                          {pair ? ` · ${getFriendlyDownloadSize(pair.bestQuant.diskGb)}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(model.slug)}
                        aria-label={`Remove ${model.name} from Stack Cart`}
                        className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-0 bg-transparent text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Choose Your Interface */}
          <section className="space-y-2.5">
            <h3 className="m-0 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
              Choose Your Interface
            </h3>
            <div className="space-y-1.5" role="radiogroup" aria-label="Interaction interface">
              {INTERFACE_CHOICES.map((choice) => {
                const selected = cartInterface === choice.id;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setCartInterface(choice.id)}
                    className={`flex w-full items-start justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--accent-cobalt)] bg-[var(--accent-cobalt)]/8'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-page)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {choice.name}
                        </span>
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          {choice.localUrl}
                        </span>
                      </div>
                      <p className="m-0 text-[11px] leading-snug text-[var(--text-secondary)]">
                        {choice.tagline}
                      </p>
                    </div>
                    <span
                      className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border ${
                        selected
                          ? 'border-[var(--accent-cobalt)] bg-[var(--accent-cobalt)] text-white'
                          : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                      }`}
                      aria-hidden="true"
                    >
                      {selected ? <Check size={10} strokeWidth={3} /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Live 1-Command Setup & Interface Launcher */}
          <section className="space-y-2.5">
            <h3 className="m-0 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
              1-Command Setup &amp; Launcher
            </h3>

            <div className="overflow-hidden rounded-xl border border-[#262b35] bg-[#0e1116] text-[#e6edf3]">
              <div className="flex items-center justify-between gap-2 border-b border-[#21262d] bg-[#161b22] px-3 py-2">
                <span className="inline-flex min-w-0 items-center gap-1.5 font-mono text-[11px] text-[#9da7b3]">
                  <Terminal size={12} className="shrink-0" aria-hidden="true" />
                  <span className="truncate">{bundle.scriptFilename}</span>
                </span>
                <CopyButton text={bundle.oneLineCommand} size="xs" />
              </div>
              <pre className="thin-scrollbar m-0 overflow-x-auto px-3 py-2.5 font-mono text-[11.5px] leading-relaxed text-[#e6edf3]">
                <code>{bundle.oneLineCommand}</code>
              </pre>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    bundle.downloadScript,
                    bundle.scriptFilename,
                    'text/plain;charset=utf-8'
                  )
                }
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition-opacity hover:opacity-90 cursor-pointer"
              >
                <Download size={13} aria-hidden="true" />
                <span>Download Script</span>
              </button>

              {cartInterface === 'custom-web-ui' ? (
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      bundle.customUiStarterHtml,
                      'local-ai.html',
                      'text/html;charset=utf-8'
                    )
                  }
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--accent-cobalt)] bg-[var(--accent-cobalt)]/10 px-3.5 py-2 text-xs font-semibold text-[var(--accent-cobalt)] transition-colors hover:bg-[var(--accent-cobalt)]/15 cursor-pointer"
                >
                  <Code2 size={13} aria-hidden="true" />
                  <span>Download local-ai.html</span>
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-3 py-2 text-xs text-[var(--text-secondary)]">
              <ExternalLink size={12} className="shrink-0 text-[var(--accent-cobalt)]" aria-hidden="true" />
              <span className="truncate">
                Then open:{' '}
                <strong className="font-mono font-semibold text-[var(--text-primary)]">
                  {bundle.openTarget}
                </strong>
              </span>
            </div>
          </section>
        </div>

        {/* Drawer Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-4 py-3 sm:px-5">
          <a
            href="#/hardware"
            onClick={() => setCartDrawerOpen(false)}
            className="inline-flex items-center gap-1 text-xs font-semibold wiki-link"
          >
            <span>Explore stacks</span>
            <ArrowRight size={12} aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            className="rounded-full bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] transition-opacity hover:opacity-90 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
