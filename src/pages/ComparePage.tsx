import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Cpu, Download, Gauge, Link2, Plus, Scale, Trash2, X } from 'lucide-react';
import type { FitStatus } from '../types/hardware';
import type { ModelEntry } from '../types/model';
import { ALL_MODELS, getModelBySlug } from '../data/models';
import { generateRuntimeRecipes } from '../lib/commands';
import {
  getFriendlyDownloadSize,
  getFriendlyLicense,
  getFriendlySpeedText,
} from '../lib/plainEnglish';
import { useWiki } from '../context/WikiContext';
import { AtlasHeroPlate } from '../components/AtlasHeroPlate';
import { FitBadge } from '../components/FitBadge';
import { CopyButton } from '../components/CopyButton';
import {
  copyToClipboard,
  formatContext,
  formatGb,
  formatParams,
  getModalityMeta,
} from '../components/formatters';

const FIT_RANK: Record<FitStatus, number> = {
  'runs-great': 0,
  'tight-fit': 1,
  'partial-offload': 2,
  'wont-fit': 3,
};

const MODALITY_RANK: Partial<Record<ModelEntry['modality'], number>> = {
  llm: 0,
  coding: 1,
  reasoning: 2,
};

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
  const [shareStatus, setShareStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const shareTimerRef = useRef<number | null>(null);

  const defaultSlugs = useMemo(() => {
    return [...ALL_MODELS]
      .sort((a, b) => {
        const aFit = FIT_RANK[pairingMap[a.slug]?.bestStatus ?? 'wont-fit'];
        const bFit = FIT_RANK[pairingMap[b.slug]?.bestStatus ?? 'wont-fit'];
        if (aFit !== bFit) return aFit - bFit;

        const aModality = MODALITY_RANK[a.modality] ?? 3;
        const bModality = MODALITY_RANK[b.modality] ?? 3;
        if (aModality !== bModality) return aModality - bModality;

        return (a.popularity ?? 999) - (b.popularity ?? 999);
      })
      .slice(0, Math.min(3, ALL_MODELS.length))
      .map((m) => m.slug);
  }, [pairingMap]);

  useEffect(() => {
    const queryStart = window.location.hash.indexOf('?');
    if (queryStart < 0) return;

    const sharedModels = new URLSearchParams(window.location.hash.slice(queryStart + 1)).get('models');
    if (!sharedModels) return;

    const validSlugs = Array.from(
      new Set(
        sharedModels
          .split(',')
          .map((slug) => slug.trim())
          .filter((slug) => Boolean(getModelBySlug(slug)))
      )
    ).slice(0, 4);
    if (validSlugs.length === 0) return;

    clearCompare();
    setDismissedDefaults(true);
    for (const slug of validSlugs) addCompare(slug);
  }, [addCompare, clearCompare]);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
    };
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

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#/compare?models=${activeSlugs.join(',')}`;
    const copied = await copyToClipboard(shareUrl);
    setShareStatus(copied ? 'copied' : 'error');
    if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
    shareTimerRef.current = window.setTimeout(() => setShareStatus('idle'), 2000);
  };

  const locallyFittingModels = models.filter((model) => {
    const status = pairingMap[model.slug]?.bestStatus;
    return status === 'runs-great' || status === 'tight-fit';
  }).length;

  return (
    <div className="editorial-hero-wash">
      <div className="mx-auto w-full max-w-[1200px] space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-12">
        <AtlasHeroPlate
          patternId="compare-hero-grid"
          variant="compare"
          eyebrow={
            <span className="inline-flex items-center gap-2 text-[var(--signal)]">
              <Scale size={14} aria-hidden="true" />
              Compare
            </span>
          }
          title="Side by side."
          subtitle="Compare memory, speed, license, and commands."
          rightSlot={
            <>
              <p className="m-0 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                Active device
              </p>
              <div className="mt-2 flex min-w-0 items-center gap-2">
                <Cpu size={16} className="shrink-0 text-[var(--ochre)]" aria-hidden="true" />
                <p
                  className="m-0 min-w-0 truncate text-sm font-semibold text-[var(--text-primary)]"
                  title={hardware.shortName}
                >
                  {hardware.shortName}
                </p>
              </div>
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setHardwareModalOpen(true)}
                  className="inline-flex min-h-[36px] w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--ochre)] hover:text-[var(--ochre)] cursor-pointer"
                >
                  <Cpu size={12} aria-hidden="true" />
                  Switch device
                </button>
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="ow-btn-primary inline-flex min-h-[36px] w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  {shareStatus === 'copied' ? (
                    <Check size={12} aria-hidden="true" />
                  ) : (
                    <Link2 size={12} aria-hidden="true" />
                  )}
                  <span aria-live="polite">
                    {shareStatus === 'copied'
                      ? 'Copied'
                      : shareStatus === 'error'
                      ? 'Copy failed'
                      : 'Share compare link'}
                  </span>
                </button>
              </div>
            </>
          }
          stats={[
            { value: `${models.length} / 4`, label: 'Selected' },
            { value: hardware.shortName, label: 'Active machine' },
            { value: `${locallyFittingModels} fit`, label: 'Run locally' },
          ]}
        />

        {/* Picker Bar + Active Model Pills */}
        <section className="editorial-card rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <label htmlFor="compare-picker" className="text-xs font-semibold text-[var(--text-primary)]">
                Add model (<span className="font-mono tabular-nums">{models.length}/4</span>)
              </label>
              <select
                id="compare-picker"
                value={pickerSlug}
                disabled={models.length >= 4 || availableToAdd.length === 0}
                onChange={(e) => handleAddModel(e.target.value)}
                className="min-h-[40px] min-w-0 flex-1 basis-[200px] max-w-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--link-wiki)] focus:outline-none disabled:opacity-50"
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
                className="inline-flex min-h-[36px] items-center gap-2 self-start rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] sm:self-auto cursor-pointer"
              >
                <Trash2 size={12} aria-hidden="true" />
                <span>Clear all</span>
              </button>
            ) : null}
          </div>

          {models.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3">
              {models.map((m) => (
                <span
                  key={m.slug}
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-3 pr-1 py-1 text-xs font-medium text-[var(--text-primary)]"
                >
                  <span className="max-w-[180px] truncate">{m.name}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveModel(m.slug)}
                    aria-label={`Remove ${m.name} from comparison`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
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
          <div className="editorial-card rounded-2xl p-6 sm:py-12 text-center space-y-3">
            <Scale size={26} className="mx-auto text-[var(--text-muted)]" aria-hidden="true" />
            <p className="m-0 font-display text-xl font-semibold text-[var(--text-primary)]">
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
                  className="ow-btn-primary inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus size={13} aria-hidden="true" />
                  <span>Load suggested models</span>
                </button>
              ) : null}
              <a
                href="#/library"
                className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] no-underline hover:bg-[var(--bg-subtle)]"
              >
                Browse Model Library
              </a>
            </div>
          </div>
        ) : (
          <div className="editorial-card overflow-hidden rounded-2xl">
            <div
              tabIndex={0}
              aria-label="Model comparison table"
              className="thin-scrollbar overflow-x-auto"
            >
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70">
                    <th className="w-40 px-4 py-4 align-top font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                      Overview
                    </th>
                    {models.map((m) => {
                      const pair = pairingMap[m.slug];
                      const friendlyLicense = getFriendlyLicense(m.licenseCategory, m.license);
                      return (
                        <th key={m.slug} className="min-w-[220px] px-4 py-4 align-top font-normal">
                          <div className="space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <a
                                  href={`#/model/${m.slug}`}
                                  className="font-display text-lg font-semibold leading-snug text-[var(--text-primary)] no-underline hover:text-[var(--link-wiki)]"
                                >
                                  {m.name}
                                </a>
                                <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                                  {getModalityMeta(m.modality).shortLabel} · {m.publisher}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveModel(m.slug)}
                                aria-label={`Remove ${m.name} from comparison`}
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
                              >
                                <X size={13} aria-hidden="true" />
                              </button>
                            </div>

                            {/* Plain-English At-a-Glance Summary */}
                            {pair ? (
                              <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
                                <FitBadge status={pair.bestStatus} size="xs" />
                                <div className="flex items-center gap-2 pt-1 text-xs text-[var(--text-primary)]">
                                  <Gauge size={12} className="shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
                                  <span className="font-medium tabular-nums">
                                    {getFriendlySpeedText(pair.bestQuant, m.modality)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                                  <Download size={12} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                                  <span className="tabular-nums">{getFriendlyDownloadSize(pair.bestQuant.diskGb)}</span>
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
                            <div className="space-y-1">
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
                          <div className="font-mono text-[11px] text-[var(--text-muted)]">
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
                        <ul className="m-0 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[var(--text-secondary)]">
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
                        <ul className="m-0 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[var(--text-secondary)]">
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
                          <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-code)] p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-medium text-[var(--text-muted)]">
                                {primary.label}
                              </span>
                              <CopyButton text={primary.cmd} size="xs" />
                            </div>
                            <pre
                              tabIndex={0}
                              aria-label={`${m.name} run command`}
                              className="thin-scrollbar m-0 w-full overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed text-[var(--text-primary)]"
                            >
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
