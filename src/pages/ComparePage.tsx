import { useMemo, useState } from 'react';
import { Cpu, Download, Gauge, Plus, Scale, Trash2, X } from 'lucide-react';
import type { ModelEntry } from '../types/model';
import { ALL_MODELS, getModelBySlug } from '../data/models';
import { generateRuntimeRecipes } from '../lib/commands';
import {
  getFriendlyDownloadSize,
  getFriendlyLicense,
  getFriendlySpeedText,
} from '../lib/plainEnglish';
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
    <div className="editorial-hero-wash">
      <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-10 space-y-6">
        {/* Crisp Minimal Header */}
        <header className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="m-0 font-mono text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
              Side-by-Side Comparison
            </p>
            <h1 className="editorial-headline m-0 text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl lg:text-5xl">
              Compare Models
            </h1>
            <p className="m-0 max-w-2xl text-sm text-[var(--text-secondary)]">
              Weigh up to 4 open-weights models on download size, speed, license, and run commands.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setHardwareModalOpen(true)}
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--link-wiki)] hover:text-[var(--link-wiki)] sm:self-auto cursor-pointer"
          >
            <Cpu size={13} className="text-[var(--link-wiki)]" aria-hidden="true" />
            <span className="font-mono text-[11.5px]">{hardware.shortName}</span>
            <span className="text-[var(--text-muted)]">· Switch</span>
          </button>
        </header>

        {/* Picker Bar + Active Model Pills */}
        <section className="editorial-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <label htmlFor="compare-picker" className="text-xs font-semibold text-[var(--text-primary)]">
                Add model ({models.length}/4)
              </label>
              <select
                id="compare-picker"
                value={pickerSlug}
                disabled={models.length >= 4 || availableToAdd.length === 0}
                onChange={(e) => handleAddModel(e.target.value)}
                className="min-w-0 flex-1 basis-[200px] max-w-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--link-wiki)] focus:outline-none disabled:opacity-50"
              >
                <option value="">
                  {models.length >= 4 ? 'Maximum 4 models selected' : 'Select a model to add…'}
                </option>
                {availableToAdd.map((m) => (
                  <option key={m.slug} value={m.slug}>
                    {m.name} ({m.publisher})
                  </option>
                ))}
              </select>
            </div>

            {models.length > 0 ? (
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1.5 self-start rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] sm:self-auto cursor-pointer"
              >
                <Trash2 size={12} aria-hidden="true" />
                <span>Clear all</span>
              </button>
            ) : null}
          </div>

          {models.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-hairline)] pt-3">
              {models.map((m) => (
                <span
                  key={m.slug}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-3 pr-1.5 py-1 text-xs font-medium text-[var(--text-primary)]"
                >
                  <span className="max-w-[180px] truncate">{m.name}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveModel(m.slug)}
                    aria-label={`Remove ${m.name} from comparison`}
                    className="inline-flex h-4.5 w-4.5 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X size={11} aria-hidden="true" />
                  </button>
                </span>
              ))}
              {isUsingDefaults ? (
                <span className="ml-1 text-[11px] text-[var(--text-muted)]">
                  Suggested picks — swap anytime
                </span>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Matrix or Empty State */}
        {models.length === 0 ? (
          <div className="editorial-card rounded-2xl px-6 py-14 text-center space-y-3">
            <Scale size={26} className="mx-auto text-[var(--text-muted)]" aria-hidden="true" />
            <p className="m-0 font-serif text-xl font-semibold text-[var(--text-primary)]">
              Nothing selected to compare
            </p>
            <p className="mx-auto m-0 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
              Add models from the selector above or click <strong>Compare</strong> anywhere in the
              library.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {defaultSlugs.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setDismissedDefaults(false)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--link-wiki)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
                >
                  <Plus size={13} aria-hidden="true" />
                  <span>Load suggested models</span>
                </button>
              ) : null}
              <a
                href="#/library"
                className="inline-flex items-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] no-underline hover:bg-[var(--bg-subtle)]"
              >
                Browse Model Library
              </a>
            </div>
          </div>
        ) : (
          <div className="editorial-card overflow-hidden rounded-2xl">
            <div className="thin-scrollbar overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70">
                    <th className="w-40 px-4 py-4 align-top font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
                      Overview
                    </th>
                    {models.map((m) => {
                      const pair = pairingMap[m.slug];
                      const friendlyLicense = getFriendlyLicense(m.licenseCategory, m.license);
                      return (
                        <th key={m.slug} className="min-w-[220px] px-4 py-4 align-top font-normal">
                          <div className="space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <a
                                  href={`#/model/${m.slug}`}
                                  className="font-serif text-lg font-semibold leading-snug text-[var(--text-primary)] no-underline hover:text-[var(--link-wiki)]"
                                >
                                  {m.name}
                                </a>
                                <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                                  {getModalityMeta(m.modality).shortLabel} · {m.publisher}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveModel(m.slug)}
                                aria-label={`Remove ${m.name} from comparison`}
                                className="rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
                              >
                                <X size={13} aria-hidden="true" />
                              </button>
                            </div>

                            {/* Plain-English At-a-Glance Summary */}
                            {pair ? (
                              <div className="space-y-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
                                <FitBadge status={pair.bestStatus} size="xs" />
                                <div className="flex items-center gap-1.5 pt-0.5 text-[11.5px] text-[var(--text-primary)]">
                                  <Gauge size={11} className="shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
                                  <span className="font-medium">
                                    {getFriendlySpeedText(pair.bestQuant, m.modality)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-secondary)]">
                                  <Download size={11} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                                  <span>{getFriendlyDownloadSize(pair.bestQuant.diskGb)}</span>
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)]">
                                  {friendlyLicense.label}
                                </div>
                              </div>
                            ) : null}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  <tr>
                    <th className="bg-[var(--bg-subtle)]/40 px-4 py-3 align-top font-semibold text-[var(--text-secondary)]">
                      Memory Needed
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

                  <tr>
                    <th className="bg-[var(--bg-subtle)]/40 px-4 py-3 align-top font-semibold text-[var(--text-secondary)]">
                      Architecture
                    </th>
                    {models.map((m) => (
                      <td key={m.slug} className="px-4 py-3 align-top text-[var(--text-secondary)]">
                        {m.architectureDetail}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <th className="bg-[var(--bg-subtle)]/40 px-4 py-3 align-top font-semibold text-[var(--text-secondary)]">
                      Parameters
                    </th>
                    {models.map((m) => (
                      <td key={m.slug} className="px-4 py-3 align-top font-mono tabular-nums text-[var(--text-primary)]">
                        {formatParams(m.totalParamsB, m.activeParamsB, m.architecture)}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <th className="bg-[var(--bg-subtle)]/40 px-4 py-3 align-top font-semibold text-[var(--text-secondary)]">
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

                  <tr>
                    <th className="bg-[var(--bg-subtle)]/40 px-4 py-3 align-top font-semibold text-[var(--text-secondary)]">
                      License
                    </th>
                    {models.map((m) => {
                      const friendly = getFriendlyLicense(m.licenseCategory, m.license);
                      return (
                        <td key={m.slug} className="px-4 py-3 align-top space-y-1">
                          <div className="font-semibold text-[var(--text-primary)]">
                            {friendly.label}
                          </div>
                          <div className="font-mono text-[10.5px] text-[var(--text-muted)]">
                            {m.license}
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  <tr>
                    <th className="bg-[var(--bg-subtle)]/40 px-4 py-3 align-top font-semibold text-[var(--text-secondary)]">
                      Best For
                    </th>
                    {models.map((m) => (
                      <td key={m.slug} className="px-4 py-3 align-top">
                        <ul className="m-0 list-disc space-y-1 pl-3.5 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                          {m.goodFor.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <th className="bg-[var(--bg-subtle)]/40 px-4 py-3 align-top font-semibold text-[var(--text-secondary)]">
                      Trade-offs
                    </th>
                    {models.map((m) => (
                      <td key={m.slug} className="px-4 py-3 align-top">
                        <ul className="m-0 list-disc space-y-1 pl-3.5 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                          {m.tradeOffs.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <th className="bg-[var(--bg-subtle)]/40 px-4 py-3 align-top font-semibold text-[var(--text-secondary)]">
                      Run Command
                    </th>
                    {models.map((m) => {
                      const primary = getPrimaryCmd(m);
                      return (
                        <td key={m.slug} className="px-4 py-3 align-top">
                          <div className="space-y-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-code)] p-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[10px] font-medium text-[var(--text-muted)]">
                                {primary.label}
                              </span>
                              <CopyButton text={primary.cmd} size="xs" />
                            </div>
                            <pre className="thin-scrollbar m-0 max-w-[260px] overflow-x-auto font-mono text-[11px] leading-relaxed text-[var(--text-primary)]">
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
    </div>
  );
}
