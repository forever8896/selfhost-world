import { useMemo, useState } from 'react';
import { Plus, Scale, Trash2, X, Cpu } from 'lucide-react';
import type { ModelEntry } from '../types/model';
import { ALL_MODELS, getModelBySlug } from '../data/models';
import { generateRuntimeRecipes } from '../lib/commands';
import { useWiki } from '../context/WikiContext';
import { FitBadge } from '../components/FitBadge';
import { CopyButton } from '../components/CopyButton';
import {
  formatContext,
  formatGb,
  formatParams,
  getModalityMeta,
} from '../components/formatters';

export function ComparePage() {
  const {
    hardware,
    prefs,
    pairingMap,
    compareSlugs,
    addCompare,
    removeCompare,
    clearCompare,
    setHardwareModalOpen,
  } = useWiki();

  const [pickerSlug, setPickerSlug] = useState('');
  const [dismissedDefaults, setDismissedDefaults] = useState(false);

  // If user arrives with an empty tray and hasn't explicitly cleared, pre-populate 2–3 models
  const defaultSlugs = useMemo(() => {
    return [...ALL_MODELS]
      .sort((a, b) => (a.popularity ?? 999) - (b.popularity ?? 999))
      .slice(0, Math.min(3, ALL_MODELS.length))
      .map((m) => m.slug);
  }, []);

  const isUsingDefaults = compareSlugs.length === 0 && !dismissedDefaults;
  const activeSlugs = isUsingDefaults ? defaultSlugs : compareSlugs;

  const models = useMemo(
    () =>
      activeSlugs
        .map((slug) => getModelBySlug(slug))
        .filter((m): m is ModelEntry => Boolean(m)),
    [activeSlugs]
  );

  const availableToAdd = useMemo(
    () =>
      ALL_MODELS.filter((m) => !activeSlugs.includes(m.slug)).sort((a, b) =>
        a.name.localeCompare(b.name)
      ),
    [activeSlugs]
  );

  const handleAddModel = (slug: string) => {
    if (!slug) return;
    if (isUsingDefaults) {
      // Materialize defaults into compareSlugs first, then add new one if room
      for (const s of defaultSlugs) addCompare(s);
    }
    addCompare(slug);
    setPickerSlug('');
  };

  const handleRemoveModel = (slug: string) => {
    if (isUsingDefaults) {
      const remaining = defaultSlugs.filter((s) => s !== slug);
      setDismissedDefaults(true);
      for (const s of remaining) addCompare(s);
      return;
    }
    removeCompare(slug);
  };

  const handleClearAll = () => {
    setDismissedDefaults(true);
    clearCompare();
  };

  const getPrimaryCmd = (model: ModelEntry): { label: string; cmd: string } => {
    const pair = pairingMap[model.slug];
    const quantObj =
      model.quants.find((q) => q.format === pair?.bestQuant.format) ?? model.quants[0];
    const recipes = generateRuntimeRecipes(model, quantObj, hardware, prefs);
    const primary = recipes[0];
    return {
      label: primary ? primary.label : 'Run',
      cmd: primary?.runCmd ?? model.runtimeSpec.customCli ?? '',
    };
  };

  return (
    <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-8 space-y-6">
      {/* Header */}
      <header className="border-b border-[var(--border-hairline)] pb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            Side-by-Side Reference Matrix
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            Compare Models
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Compare up to 4 open-weights models across VRAM footprint, speed on your hardware,
            architecture, license, and ready-to-run commands.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setHardwareModalOpen(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          <Cpu size={14} className="text-[var(--link-wiki)]" aria-hidden="true" />
          <span>Evaluating on {hardware.shortName}</span>
        </button>
      </header>

      {/* Model Picker Bar */}
      <section className="wiki-surface rounded-lg p-3.5 sm:p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <label htmlFor="compare-picker" className="text-xs font-semibold text-[var(--text-primary)]">
            Add model ({models.length}/4):
          </label>
          <select
            id="compare-picker"
            value={pickerSlug}
            disabled={models.length >= 4 || availableToAdd.length === 0}
            onChange={(e) => handleAddModel(e.target.value)}
            className="min-w-[200px] flex-1 max-w-sm rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-1.5 text-xs text-[var(--text-primary)] disabled:opacity-50"
          >
            <option value="">
              {models.length >= 4
                ? 'Maximum 4 models selected'
                : 'Select a model to add…'}
            </option>
            {availableToAdd.map((m) => (
              <option key={m.slug} value={m.slug}>
                {m.name} ({m.publisher} · {formatParams(m.totalParamsB, m.activeParamsB, m.architecture)})
              </option>
            ))}
          </select>
        </div>

        {models.length > 0 ? (
          <button
            type="button"
            onClick={handleClearAll}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Trash2 size={13} aria-hidden="true" />
            <span>Clear all</span>
          </button>
        ) : null}
      </section>

      {isUsingDefaults && models.length > 0 ? (
        <p className="m-0 text-xs text-[var(--text-muted)]">
          Showing featured models to get started. Add or swap any models above, or click{' '}
          <strong>+ Compare</strong> on any model card across the wiki.
        </p>
      ) : null}

      {/* Comparison Matrix or Empty State */}
      {models.length === 0 ? (
        <div className="wiki-surface rounded-lg px-6 py-12 text-center space-y-3">
          <Scale size={28} className="mx-auto text-[var(--text-muted)]" aria-hidden="true" />
          <p className="font-serif text-xl font-semibold text-[var(--text-primary)]">
            Your comparison tray is empty
          </p>
          <p className="mx-auto max-w-md text-sm text-[var(--text-secondary)]">
            Choose models from the dropdown above, or browse the encyclopedia and click{' '}
            <strong>+ Compare</strong> on up to 4 models.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {defaultSlugs.length > 0 ? (
              <button
                type="button"
                onClick={() => setDismissedDefaults(false)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--link-wiki)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
              >
                <Plus size={13} aria-hidden="true" />
                <span>Load suggested models</span>
              </button>
            ) : null}
            <a
              href="#/"
              className="inline-flex items-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] no-underline hover:bg-[var(--bg-subtle)]"
            >
              Browse Encyclopedia
            </a>
          </div>
        </div>
      ) : (
        <div className="wiki-surface overflow-hidden rounded-lg">
          <div className="thin-scrollbar overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                  <th className="w-40 px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] align-top">
                    Specification
                  </th>
                  {models.map((m) => (
                    <th key={m.slug} className="min-w-[210px] px-4 py-3 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <a
                            href={`#/model/${m.slug}`}
                            className="font-serif text-base font-semibold wiki-link"
                          >
                            {m.name}
                          </a>
                          <div className="mt-0.5 font-normal text-[11px] text-[var(--text-muted)]">
                            {getModalityMeta(m.modality).shortLabel} · {m.publisher}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveModel(m.slug)}
                          aria-label={`Remove ${m.name} from comparison`}
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {/* Hardware Fit */}
                <tr>
                  <th className="bg-[var(--bg-subtle)]/50 px-4 py-3 font-semibold text-[var(--text-secondary)] align-top">
                    Fit on {hardware.shortName}
                  </th>
                  {models.map((m) => {
                    const pair = pairingMap[m.slug];
                    return (
                      <td key={m.slug} className="px-4 py-3 align-top space-y-1">
                        {pair ? (
                          <>
                            <FitBadge status={pair.bestStatus} size="sm" />
                            <p className="m-0 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                              {pair.bestQuant.reason}
                            </p>
                          </>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>

                {/* Best Quant & Total Memory */}
                <tr>
                  <th className="bg-[var(--bg-subtle)]/50 px-4 py-3 font-semibold text-[var(--text-secondary)] align-top">
                    Best Quant &amp; Memory
                  </th>
                  {models.map((m) => {
                    const pair = pairingMap[m.slug];
                    return (
                      <td key={m.slug} className="px-4 py-3 align-top font-mono tabular-nums">
                        {pair ? (
                          <div className="space-y-0.5">
                            <div className="font-semibold text-[var(--text-primary)]">
                              {pair.bestQuant.format} · {formatGb(pair.bestQuant.memory.totalNeededGb)}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)]">
                              Weights {formatGb(pair.bestQuant.memory.weightsGb)} + KV{' '}
                              {formatGb(pair.bestQuant.memory.kvCacheGb)}
                            </div>
                          </div>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>

                {/* Speed Tier */}
                <tr>
                  <th className="bg-[var(--bg-subtle)]/50 px-4 py-3 font-semibold text-[var(--text-secondary)] align-top">
                    Est. Speed
                  </th>
                  {models.map((m) => (
                    <td key={m.slug} className="px-4 py-3 align-top font-mono text-[var(--text-primary)]">
                      {pairingMap[m.slug]?.bestQuant.speedLabel ?? '—'}
                    </td>
                  ))}
                </tr>

                {/* Publisher & Release */}
                <tr>
                  <th className="bg-[var(--bg-subtle)]/50 px-4 py-3 font-semibold text-[var(--text-secondary)] align-top">
                    Publisher &amp; Release
                  </th>
                  {models.map((m) => (
                    <td key={m.slug} className="px-4 py-3 align-top text-[var(--text-primary)]">
                      <div>{m.publisher}</div>
                      <div className="font-mono text-[11px] text-[var(--text-muted)]">
                        {m.releaseDate} ({m.family})
                      </div>
                    </td>
                  ))}
                </tr>

                {/* Architecture */}
                <tr>
                  <th className="bg-[var(--bg-subtle)]/50 px-4 py-3 font-semibold text-[var(--text-secondary)] align-top">
                    Architecture
                  </th>
                  {models.map((m) => (
                    <td key={m.slug} className="px-4 py-3 align-top text-[var(--text-secondary)]">
                      {m.architectureDetail}
                    </td>
                  ))}
                </tr>

                {/* Total / Active Params */}
                <tr>
                  <th className="bg-[var(--bg-subtle)]/50 px-4 py-3 font-semibold text-[var(--text-secondary)] align-top">
                    Parameters
                  </th>
                  {models.map((m) => (
                    <td key={m.slug} className="px-4 py-3 align-top font-mono tabular-nums text-[var(--text-primary)]">
                      {formatParams(m.totalParamsB, m.activeParamsB, m.architecture)}
                    </td>
                  ))}
                </tr>

                {/* Context Length */}
                <tr>
                  <th className="bg-[var(--bg-subtle)]/50 px-4 py-3 font-semibold text-[var(--text-secondary)] align-top">
                    Max Context
                  </th>
                  {models.map((m) => (
                    <td key={m.slug} className="px-4 py-3 align-top font-mono tabular-nums text-[var(--text-primary)]">
                      {m.contextLength > 0
                        ? `${formatContext(m.contextLength)} (${m.contextLength.toLocaleString()})`
                        : 'N/A'}
                    </td>
                  ))}
                </tr>

                {/* License */}
                <tr>
                  <th className="bg-[var(--bg-subtle)]/50 px-4 py-3 font-semibold text-[var(--text-secondary)] align-top">
                    License
                  </th>
                  {models.map((m) => (
                    <td key={m.slug} className="px-4 py-3 align-top space-y-1">
                      <div className="font-mono font-medium text-[var(--text-primary)]">
                        {m.license}
                      </div>
                      <div className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        {m.commercialUse}
                      </div>
                    </td>
                  ))}
                </tr>

                {/* Good For */}
                <tr>
                  <th className="bg-[var(--bg-subtle)]/50 px-4 py-3 font-semibold text-[var(--text-secondary)] align-top">
                    Good For
                  </th>
                  {models.map((m) => (
                    <td key={m.slug} className="px-4 py-3 align-top">
                      <ul className="m-0 space-y-1.5 pl-3.5 text-[11.5px] leading-relaxed text-[var(--text-secondary)] list-disc">
                        {m.goodFor.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </td>
                  ))}
                </tr>

                {/* Trade-offs */}
                <tr>
                  <th className="bg-[var(--bg-subtle)]/50 px-4 py-3 font-semibold text-[var(--text-secondary)] align-top">
                    Trade-offs
                  </th>
                  {models.map((m) => (
                    <td key={m.slug} className="px-4 py-3 align-top">
                      <ul className="m-0 space-y-1.5 pl-3.5 text-[11.5px] leading-relaxed text-[var(--text-secondary)] list-disc">
                        {m.tradeOffs.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </td>
                  ))}
                </tr>

                {/* Primary Run Command */}
                <tr>
                  <th className="bg-[var(--bg-subtle)]/50 px-4 py-3 font-semibold text-[var(--text-secondary)] align-top">
                    Primary Run Command
                  </th>
                  {models.map((m) => {
                    const primary = getPrimaryCmd(m);
                    return (
                      <td key={m.slug} className="px-4 py-3 align-top">
                        <div className="space-y-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-code)] p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10.5px] font-medium text-[var(--text-muted)]">
                              {primary.label}
                            </span>
                            <CopyButton text={primary.cmd} size="xs" />
                          </div>
                          <pre className="thin-scrollbar max-w-[260px] overflow-x-auto font-mono text-[11px] leading-relaxed text-[var(--text-primary)] m-0">
                            <code>{primary.cmd}</code>
                          </pre>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
