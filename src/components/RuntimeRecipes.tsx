import { useEffect, useMemo, useState } from 'react';
import { Terminal, Info } from 'lucide-react';
import type { ModelEntry, QuantTier, RuntimeId } from '../types/model';
import type { HardwareProfile, PairingPreferences } from '../types/hardware';
import { generateRuntimeRecipes } from '../lib/commands';
import { CodeBlock } from './CodeBlock';
import { BACKEND_LABELS, OS_LABELS } from './formatters';

interface RuntimeRecipesProps {
  model: ModelEntry;
  quant: QuantTier;
  hardware: HardwareProfile;
  prefs: PairingPreferences;
}

export function RuntimeRecipes({ model, quant, hardware, prefs }: RuntimeRecipesProps) {
  const recipes = useMemo(
    () => generateRuntimeRecipes(model, quant, hardware, prefs),
    [model, quant, hardware, prefs]
  );

  const [selectedRuntime, setSelectedRuntime] = useState<RuntimeId | null>(
    recipes[0]?.runtime ?? null
  );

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
      className="wiki-surface rounded-lg p-4 sm:p-5 scroll-mt-20"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
        <div className="flex items-center gap-2">
          <Terminal size={17} className="text-[var(--text-secondary)]" aria-hidden="true" />
          <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
            Install &amp; Run Recipes
          </h2>
        </div>
        <span className="font-mono text-xs text-[var(--text-muted)]">
          Tailored for {quant.format} · {OS_LABELS[hardware.os]} · {BACKEND_LABELS[hardware.backend]}
        </span>
      </div>

      {/* Runtime tabs */}
      <div
        className="thin-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1"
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
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>{recipe.label}</span>
              {recipe.badge ? (
                <span
                  className={`rounded px-1.5 py-0.25 text-[10px] font-mono ${
                    isActive
                      ? 'bg-white/15 text-[var(--bg-surface)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-hairline)]'
                  }`}
                >
                  {recipe.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Active recipe commands */}
      <div className="mt-4 space-y-3" role="tabpanel">
        <CodeBlock
          label={`1. Install ${activeRecipe.label}`}
          language="bash"
          code={activeRecipe.installCmd}
          compact
        />
        <CodeBlock
          label={`2. Run ${model.name} (${quant.format})`}
          language="bash"
          code={activeRecipe.runCmd}
        />

        {model.runtimeSpec.customCli ? (
          <CodeBlock
            label="Direct Python / CLI Reference"
            language="bash"
            code={model.runtimeSpec.customCli}
            compact
          />
        ) : null}

        <div className="flex items-start gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
          <Info size={14} className="mt-0.5 shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
          <p className="m-0">{activeRecipe.notes}</p>
        </div>
      </div>
    </section>
  );
}
