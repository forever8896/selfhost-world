import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, Info, Terminal } from 'lucide-react';
import type { ModelEntry, QuantTier, RuntimeId } from '../types/model';
import type { HardwareProfile, PairingPreferences } from '../types/hardware';
import { generateRuntimeRecipes } from '../lib/commands';
import { BACKEND_LABELS, OS_LABELS, copyToClipboard } from './formatters';

interface RuntimeRecipesProps {
  model: ModelEntry;
  quant: QuantTier;
  hardware: HardwareProfile;
  prefs: PairingPreferences;
}

function TerminalCopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? 'Copied to clipboard' : `${label} command`}
      className={`inline-flex min-h-[32px] shrink-0 items-center gap-2 rounded-lg border px-3 py-1 text-[11px] font-medium transition-all duration-150 cursor-pointer ${
        copied
          ? 'border-[var(--forest)]/35 bg-[var(--forest)]/15 text-[var(--forest)]'
          : 'border-white/10 bg-white/[0.06] text-[#d0cabd] hover:border-white/20 hover:bg-white/[0.12] hover:text-white'
      }`}
    >
      {copied ? (
        <>
          <Check size={12} aria-hidden="true" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy size={12} aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

export function RuntimeRecipes({ model, quant, hardware, prefs }: RuntimeRecipesProps) {
  const recipes = useMemo(
    () => generateRuntimeRecipes(model, quant, hardware, prefs),
    [model, quant, hardware, prefs]
  );

  const [selectedRuntime, setSelectedRuntime] = useState<RuntimeId | null>(
    recipes[0]?.runtime ?? null
  );
  const [installOpen, setInstallOpen] = useState(false);
  const [cliOpen, setCliOpen] = useState(false);
  const installPanelId = useId();
  const cliPanelId = useId();

  useEffect(() => {
    if (!recipes.some((r) => r.runtime === selectedRuntime)) {
      setSelectedRuntime(recipes[0]?.runtime ?? null);
    }
  }, [recipes, selectedRuntime]);

  const activeRecipe =
    recipes.find((r) => r.runtime === selectedRuntime) ?? recipes[0];

  if (!activeRecipe) {
    return null;
  }

  return (
    <section
      id="install-and-run"
      className="min-w-0 scroll-mt-20 space-y-3"
    >
      {/* Section heading outside the terminal card for airy editorial hierarchy */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
          <span>Run Locally</span>
        </h2>
        <span className="font-mono text-xs text-[var(--text-muted)]">
          {quant.format} · {OS_LABELS[hardware.os]} · {BACKEND_LABELS[hardware.backend]}
        </span>
      </div>

      {/* Dark macOS-style terminal card */}
      <div className="min-w-0 overflow-hidden rounded-2xl ow-terminal-surface text-[#ece8df]">
        {/* Chrome header + pill runtime tabs */}
        <div className="border-b border-white/[0.08] bg-white/[0.02] px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* macOS window dots + label */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--signal)]/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--ochre)]/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--forest)]/80" />
              </div>
              <span className="inline-flex items-center gap-2 font-mono text-[11px] text-[#a8a196]">
                <Terminal size={12} className="text-[#878075]" aria-hidden="true" />
                <span>terminal</span>
              </span>
            </div>

            {/* Pill runtime tabs */}
            <div
              className="thin-scrollbar -mx-1 flex max-w-full items-center gap-1 overflow-x-auto px-1 pb-1 sm:pb-0"
              role="tablist"
              aria-label="Supported local runtimes"
            >
              {recipes.map((recipe) => {
                const isActive = recipe.runtime === activeRecipe.runtime;
                return (
                  <button
                    key={recipe.runtime}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setSelectedRuntime(recipe.runtime)}
                    className={`inline-flex min-h-[36px] sm:min-h-[32px] shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-150 cursor-pointer ${
                      isActive
                        ? 'border-white/20 bg-white/[0.14] text-white shadow-2xs'
                        : 'border-transparent bg-transparent text-[#a8a196] hover:bg-white/[0.06] hover:text-[#e2ddd2]'
                    }`}
                  >
                    <span>{recipe.label}</span>
                    {recipe.badge ? (
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[11px] leading-tight ${
                          isActive
                            ? 'border border-[var(--forest)]/25 bg-[var(--forest)]/15 text-[var(--forest)]'
                            : 'bg-white/[0.06] text-[#a8a196]'
                        }`}
                      >
                        {recipe.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center-stage 1-line Run command */}
        <div className="p-4 sm:p-6 space-y-4" role="tabpanel">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-xs font-medium text-[#e2ddd2]">
                  Run {model.name}
                </span>
                <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 font-mono text-[11px] text-[#a8a196]">
                  {quant.format}
                </span>
              </div>
              <TerminalCopyButton text={activeRecipe.runCmd} label="Copy" />
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-black/35 px-4 py-3">
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className="select-none font-mono text-[13px] leading-relaxed text-[var(--forest)]"
                  aria-hidden="true"
                >
                  $
                </span>
                <pre
                  tabIndex={0}
                  aria-label={`${activeRecipe.label} run command for ${model.name}`}
                  className="thin-scrollbar m-0 min-w-0 flex-1 overflow-x-auto font-mono text-[13px] leading-relaxed text-[#ece8df]"
                >
                  <code>{activeRecipe.runCmd}</code>
                </pre>
              </div>
            </div>
          </div>

          {/* Collapsible Install section */}
          <div className="border-t border-white/[0.08] pt-3">
            <button
              type="button"
              onClick={() => setInstallOpen((prev) => !prev)}
              aria-expanded={installOpen}
              aria-controls={installPanelId}
              className="flex min-h-[36px] w-full items-center justify-between gap-2 rounded-lg px-1 py-1 text-left text-xs font-medium text-[#d0cabd] transition-colors hover:text-white cursor-pointer bg-transparent border-0"
            >
              <span>First time? Install {activeRecipe.label}</span>
              <ChevronDown
                size={15}
                className={`shrink-0 text-[#a8a196] transition-transform duration-200 ${
                  installOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {installOpen ? (
              <div id={installPanelId} className="mt-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-[#a8a196]">
                    Install for {OS_LABELS[hardware.os]}
                  </span>
                  <TerminalCopyButton text={activeRecipe.installCmd} label="Copy install" />
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-black/35 px-4 py-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className="select-none font-mono text-xs leading-relaxed text-[#878075]"
                      aria-hidden="true"
                    >
                      $
                    </span>
                    <pre
                      tabIndex={0}
                      aria-label={`${activeRecipe.label} install command`}
                      className="thin-scrollbar m-0 min-w-0 flex-1 overflow-x-auto font-mono text-xs leading-relaxed text-[#e2ddd2]"
                    >
                      <code>{activeRecipe.installCmd}</code>
                    </pre>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Optional Direct Python / CLI Reference (collapsed by default) */}
          {model.runtimeSpec.customCli ? (
            <div className="border-t border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() => setCliOpen((prev) => !prev)}
                aria-expanded={cliOpen}
                aria-controls={cliPanelId}
                className="flex min-h-[36px] w-full items-center justify-between gap-2 rounded-lg px-1 py-1 text-left text-xs font-medium text-[#a8a196] transition-colors hover:text-[#e2ddd2] cursor-pointer bg-transparent border-0"
              >
                <span>Direct Python / CLI reference</span>
                <ChevronDown
                  size={15}
                  className={`shrink-0 text-[#878075] transition-transform duration-200 ${
                    cliOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {cliOpen ? (
                <div id={cliPanelId} className="mt-3 space-y-2">
                  <div className="flex items-center justify-end">
                    <TerminalCopyButton text={model.runtimeSpec.customCli} label="Copy" />
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-black/35 px-4 py-3">
                    <pre
                      tabIndex={0}
                      aria-label="Direct Python or CLI reference"
                      className="thin-scrollbar m-0 min-w-0 overflow-x-auto font-mono text-xs leading-relaxed text-[#e2ddd2]"
                    >
                      <code>{model.runtimeSpec.customCli}</code>
                    </pre>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Calm tip note footer */}
          <div className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-3 text-xs leading-relaxed text-[#a8a196]">
            <Info size={14} className="mt-0.5 shrink-0 text-[#a8a196]" aria-hidden="true" />
            <p className="m-0">{activeRecipe.notes}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
