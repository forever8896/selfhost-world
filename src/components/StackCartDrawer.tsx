import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Code2,
  Cpu,
  Download,
  ExternalLink,
  Layers,
  Link2,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import type { ModelEntry } from '../types/model';
import type { HostOS } from '../types/hardware';
import { INTERFACE_CHOICES } from '../types/cart';
import { ALL_MODELS, getModelBySlug } from '../data/models';
import {
  generateStackBundle,
  getCompanionAppInfo,
  getModelWorkspaceRole,
  getRecommendedStacksForHardware,
} from '../lib/stackScript';
import { buildStackShareUrl } from '../lib/shareUrl';
import { copyToClipboard } from './formatters';
import { getFriendlyDownloadSize } from '../lib/plainEnglish';
import { useWiki } from '../context/WikiContext';
import { FitBadge } from './FitBadge';
import { CopyButton } from './CopyButton';

const OS_OPTIONS: { id: HostOS; label: string }[] = [
  { id: 'macos', label: 'macOS' },
  { id: 'linux', label: 'Linux' },
  { id: 'windows', label: 'Windows' },
];

const CMD_KEYWORDS = new Set([
  'ollama',
  'brew',
  'winget',
  'curl',
  'uv',
  'uvx',
  'venv',
  'pip',
  'npm',
  'python3',
  'python',
  'open',
  'echo',
  'command',
  'export',
  'sleep',
  'sh',
  'bash',
  'pull',
  'list',
  'install',
  'serve',
  'run',
  'i',
  'irm',
  'iex',
  'opencode',
]);

const MODEL_OR_PKG_TOKENS = new Set([
  'faster-whisper',
  'kokoro',
  'soundfile',
  'open-webui',
  'opencode-ai',
  'lm-studio',
  'anythingllm',
  'Ollama.Ollama',
  '"LM',
  'Studio"',
  '"AnythingLLM"',
  'http.server',
]);

function renderHighlightedCommand(command: string) {
  const parts = command.split(/(\s+)/);
  return parts.map((part, idx) => {
    if (!part || /^\s+$/.test(part)) {
      return <span key={idx}>{part}</span>;
    }
    if (part === '&&' || part === '||' || part === '|' || part === '&' || part === '>/dev/null') {
      return (
        <span key={idx} className="text-[#8a857a]">
          {part}
        </span>
      );
    }
    if (part.includes('http://') || part.includes('https://') || part.startsWith('OLLAMA_')) {
      return (
        <span key={idx} className="text-[#e0a84b]">
          {part}
        </span>
      );
    }
    if (CMD_KEYWORDS.has(part)) {
      return (
        <span key={idx} className="font-medium text-[#e86a42]">
          {part}
        </span>
      );
    }
    if (
      MODEL_OR_PKG_TOKENS.has(part) ||
      (part.includes(':') && !part.startsWith('-'))
    ) {
      return (
        <span key={idx} className="text-[#e0a84b]">
          {part}
        </span>
      );
    }
    if (part.startsWith('-')) {
      return (
        <span key={idx} className="text-[#a8a296]">
          {part}
        </span>
      );
    }
    return (
      <span key={idx} className="text-[#e0dbcf]">
        {part}
      </span>
    );
  });
}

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
    sharedHardwareHint,
    applySharedHardwareHint,
    dismissSharedHardwareHint,
    prefs,
    pairingMap,
    setHardwareModalOpen,
    showToast,
  } = useWiki();
  const [linkCopied, setLinkCopied] = useState(false);
  const [previewOs, setPreviewOs] = useState<HostOS>(hardware.os);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!linkCopied) return;
    const t = window.setTimeout(() => setLinkCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [linkCopied]);

  const handleShareLink = async () => {
    const ok = await copyToClipboard(
      buildStackShareUrl(cartModelSlugs, cartInterface, hardware.id)
    );
    if (ok) {
      setLinkCopied(true);
      showToast('Share link copied');
    }
  };

  useEffect(() => setPreviewOs(hardware.os), [hardware.os]);

  useEffect(() => {
    if (!cartDrawerOpen) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const selector =
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const getFocusable = () =>
      dialog
        ? Array.from(dialog.querySelectorAll<HTMLElement>(selector)).filter(
            (el) => el.getClientRects().length > 0
          )
        : [];
    const frame = window.requestAnimationFrame(() => {
      (getFocusable()[0] ?? dialog)?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setCartDrawerOpen(false);
        return;
      }
      if (e.key !== 'Tab') return;
      const focusable = getFocusable();
      if (focusable.length === 0) {
        e.preventDefault();
        dialog?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === dialog || !dialog?.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || active === dialog || !dialog?.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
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
    () => generateStackBundle(cartModels, cartInterface, { ...hardware, os: previewOs }, prefs),
    [cartModels, cartInterface, hardware, previewOs, prefs]
  );

  if (!cartDrawerOpen) return null;

  const verdictToneClasses =
    bundle.verdictTone === 'great'
      ? 'border-[var(--forest)]/45 bg-[color-mix(in_srgb,var(--forest)_10%,var(--bg-surface))] text-[var(--text-primary)]'
      : bundle.verdictTone === 'tight'
      ? 'border-[var(--ochre)]/45 bg-[color-mix(in_srgb,var(--ochre)_10%,var(--bg-surface))] text-[var(--text-primary)]'
      : 'border-[var(--plum)]/45 bg-[color-mix(in_srgb,var(--plum)_10%,var(--bg-surface))] text-[var(--text-primary)]';

  const verdictDotClass =
    bundle.verdictTone === 'great'
      ? 'bg-[var(--forest)]'
      : bundle.verdictTone === 'tight'
      ? 'bg-[var(--ochre)]'
      : 'bg-[var(--plum)]';

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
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
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[color-mix(in_srgb,var(--signal)_5%,var(--bg-surface))] px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--signal)] text-white">
              <Layers size={16} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2
                  id="stack-cart-title"
                  className="m-0 truncate font-display text-base font-bold tracking-tight text-[var(--text-primary)]"
                >
                  Stack Cart
                </h2>
                <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full border border-[var(--signal)]/30 bg-[color-mix(in_srgb,var(--signal)_10%,transparent)] px-1.5 font-mono text-[11px] font-semibold text-[var(--signal)] tabular-nums">
                  {cartModels.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  setHardwareModalOpen(true);
                }}
                className="inline-flex max-w-full items-center gap-1 border-0 bg-transparent p-0 text-[11.5px] text-[var(--text-muted)] hover:text-[var(--signal)] cursor-pointer"
              >
                <Cpu size={11} className="shrink-0 text-[var(--forest)]" aria-hidden="true" />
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

        {sharedHardwareHint ? (
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--signal)]/30 bg-[color-mix(in_srgb,var(--signal)_8%,var(--bg-surface))] px-4 py-2.5 text-xs sm:px-5" aria-label="Shared hardware profile">
            <span className="min-w-0 flex-1 text-[var(--text-secondary)]">
              Shared for <strong className="font-semibold text-[var(--text-primary)]">{sharedHardwareHint.name}</strong><span aria-hidden="true"> ·</span>
            </span>
            <button
              type="button"
              onClick={applySharedHardwareHint}
              className="min-h-9 rounded-full bg-[var(--signal)] px-3 font-semibold text-[var(--accent-primary-fg)] cursor-pointer"
            >
              Use theirs
            </button>
            <button
              type="button"
              onClick={dismissSharedHardwareHint}
              className="min-h-9 rounded-full border border-[var(--border-strong)] px-3 font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              Keep mine
            </button>
          </div>
        ) : null}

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
                  const role = getModelWorkspaceRole(model, cartInterface);
                  const companion = getCompanionAppInfo(model, cartInterface, hardware.os);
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
                          <span className={role.wiredInUi ? 'font-medium text-[var(--forest)]' : ''}>{role.label}</span>
                          {pair ? ` · ${getFriendlyDownloadSize(pair.bestQuant.diskGb)}` : ''}
                        </p>
                        {companion ? (
                          <a
                            href={companion.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-[var(--ochre)]/45 bg-[color-mix(in_srgb,var(--ochre)_10%,transparent)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ochre)] no-underline hover:bg-[color-mix(in_srgb,var(--ochre)_18%,transparent)]"
                          >
                            <span>{companion.actionLabel}</span>
                            <ExternalLink size={10} aria-hidden="true" />
                          </a>
                        ) : null}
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
            <h3 className="m-0 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[var(--forest)]">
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
                    className={`flex w-full items-start justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-[var(--signal)] bg-[color-mix(in_srgb,var(--signal)_8%,var(--bg-surface))] shadow-2xs'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-page)] hover:border-[var(--signal)]/45 hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-xs font-semibold ${
                            selected
                              ? 'text-[var(--signal)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {choice.name}
                        </span>
                        <span className="rounded bg-[color-mix(in_srgb,var(--forest)_12%,transparent)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--forest)]">
                          {choice.localUrl}
                        </span>
                      </div>
                      <p className="m-0 text-[11px] leading-snug text-[var(--text-secondary)]">
                        {choice.tagline}
                      </p>
                    </div>
                    <span
                      className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        selected
                          ? 'border-[var(--forest)] bg-[var(--forest)] text-white shadow-2xs'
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
            <h3 className="m-0 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[var(--signal)]">
              1-Command Setup &amp; Launcher
            </h3>

            <div className="overflow-hidden rounded-xl border border-[#2b2926] bg-[#14130f] text-[#ece8df]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.04] px-3 py-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <Terminal size={12} className="shrink-0 text-[#e86a42]" aria-hidden="true" />
                  <span className="truncate font-mono text-[10.5px] text-[#c9c4b8]">
                    {bundle.scriptFilename}
                  </span>
                </div>

                {/* Live macOS | Linux | Windows OS Switcher */}
                <div className="flex items-center gap-1.5">
                  <div
                    role="group"
                    aria-label="Target operating system"
                    className="inline-flex rounded-full border border-white/10 bg-black/35 p-0.5"
                  >
                    {OS_OPTIONS.map((opt) => {
                      const activeOs = previewOs === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={activeOs}
                          onClick={() => setPreviewOs(opt.id)}
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium transition-all cursor-pointer ${
                            activeOs
                              ? 'bg-[var(--signal)] text-white shadow-2xs'
                              : 'text-[#a8a296] hover:text-[#ece8df]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <CopyButton
                    text={bundle.oneLineCommand}
                    size="xs"
                    className="!border-white/15 !bg-white/10 !text-[#ece8df] hover:!border-white/30 hover:!bg-white/15"
                  />
                </div>
              </div>
              <pre tabIndex={0} aria-label="Setup command" className="thin-scrollbar m-0 overflow-x-auto px-3 py-2.5 font-mono text-[11.5px] leading-relaxed text-[#ece8df]">
                <code className="whitespace-pre-wrap break-words">
                  <span className="mr-1.5 select-none font-bold text-[#3db893]">$</span>
                  {renderHighlightedCommand(bundle.oneLineCommand)}
                </code>
              </pre>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  downloadTextFile(
                    bundle.downloadScript,
                    bundle.scriptFilename,
                    'text/plain;charset=utf-8'
                  );
                }}
                className="ow-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold cursor-pointer"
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
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--forest)]/45 bg-[color-mix(in_srgb,var(--forest)_12%,transparent)] px-3.5 py-2 text-xs font-semibold text-[var(--forest)] transition-colors hover:bg-[color-mix(in_srgb,var(--forest)_20%,transparent)] cursor-pointer"
                >
                  <Code2 size={13} aria-hidden="true" />
                  <span>Download local-ai.html</span>
                </button>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--forest)]/30 bg-[color-mix(in_srgb,var(--forest)_8%,transparent)] px-3 py-2 text-xs text-[var(--text-secondary)]">
              <span className="inline-flex shrink-0 items-center gap-1.5">
                <ExternalLink size={12} className="shrink-0 text-[var(--forest)]" aria-hidden="true" />
                <span>Next:</span>
              </span>
              <strong className="truncate rounded-md border border-[var(--forest)]/35 bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--forest)]">
                {bundle.openTarget}{cartInterface === 'custom-web-ui' ? '/local-ai.html' : ''}
              </strong>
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
            onClick={() => void handleShareLink()}
            disabled={cartModelSlugs.length === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          >
            {linkCopied ? (
              <Check size={12} className="text-[var(--forest)]" aria-hidden="true" />
            ) : (
              <Link2 size={12} aria-hidden="true" />
            )}
            <span>{linkCopied ? 'Link Copied' : 'Share Link'}</span>
          </button>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            className="ow-btn-primary rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
