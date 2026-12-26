import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookA, BookOpen, FileText, Search, X } from 'lucide-react';
import { ALL_MODELS } from '../data/models';
import { ALL_GUIDES } from '../data/guides';
import { GLOSSARY_ENTRIES } from '../data/glossary';
import type { FitStatus } from '../types/hardware';
import { searchGuides, searchModels } from '../lib/search';
import { getFriendlyDownloadSize } from '../lib/plainEnglish';
import { useWiki } from '../context/WikiContext';
import { getModalityMeta } from './formatters';

interface SearchResultItem {
  kind: 'model' | 'guide' | 'glossary';
  href: string;
  title: string;
  subtitle: string;
  meta: string;
  slug: string;
  fitStatus?: FitStatus;
  downloadLabel?: string;
  retired?: boolean;
}

const FIT_DOT_CLASS: Record<FitStatus, string> = {
  'runs-great': 'bg-[var(--forest)]',
  'tight-fit': 'bg-[var(--ochre)]',
  'partial-offload': 'bg-[var(--signal)]',
  'wont-fit': 'bg-[var(--plum)]',
};

const FIT_LABEL_SHORT: Record<FitStatus, string> = {
  'runs-great': 'Great fit',
  'tight-fit': 'Tight fit',
  'partial-offload': 'Spills to RAM',
  'wont-fit': 'Too large',
};

export function SearchModal() {
  const { searchModalOpen, setSearchModalOpen, pairingMap, hardware } = useWiki();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!searchModalOpen) return;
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
    setQuery('');
    setActiveIndex(0);
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setSearchModalOpen(false);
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
  }, [searchModalOpen, setSearchModalOpen]);

  const { modelItems, guideItems, glossaryItems, flatResults } = useMemo(() => {
    const q = query.trim();
    const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);

    const models: SearchResultItem[] = (q
      ? searchModels(ALL_MODELS, q)
      : [...ALL_MODELS].sort((a, b) => (a.popularity ?? 999) - (b.popularity ?? 999))
    )
      .slice(0, q ? 8 : 6)
      .map((m) => {
        const pair = pairingMap[m.slug];
        return {
          kind: 'model' as const,
          href: `#/model/${m.slug}`,
          title: m.name,
          subtitle: m.summary,
          meta: `${m.publisher} · ${getModalityMeta(m.modality).shortLabel}`,
          slug: m.slug,
          fitStatus: pair?.bestStatus,
          downloadLabel: pair ? getFriendlyDownloadSize(pair.bestQuant.diskGb).replace(' download', '') : undefined,
          retired: Boolean(m.deprecatedNote),
        };
      });

    const guides: SearchResultItem[] = (q ? searchGuides(ALL_GUIDES, q) : ALL_GUIDES)
      .slice(0, q ? 4 : 3)
      .map((g) => ({
        kind: 'guide' as const,
        href: `#/guide/${g.slug}`,
        title: g.title,
        subtitle: g.summary,
        meta: `${g.category} · ${g.readingTimeMin} min read`,
        slug: g.slug,
      }));

    const glossary: SearchResultItem[] = GLOSSARY_ENTRIES.filter((entry) => {
      if (tokens.length === 0) return true;
      const hay = `${entry.term} ${entry.slug} ${entry.category} ${entry.shortDef} ${entry.explanation}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    })
      .sort((a, b) => {
        if (tokens.length === 0) return a.term.localeCompare(b.term);
        const ql = q.toLowerCase();
        const aExact = a.term.toLowerCase().includes(ql) || a.slug.includes(ql) ? 1 : 0;
        const bExact = b.term.toLowerCase().includes(ql) || b.slug.includes(ql) ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
        return a.term.localeCompare(b.term);
      })
      .slice(0, q ? 4 : 3)
      .map((entry) => ({
        kind: 'glossary' as const,
        href: '#/glossary',
        title: entry.term,
        subtitle: entry.shortDef,
        meta: entry.category,
        slug: entry.slug,
      }));

    return {
      modelItems: models,
      guideItems: guides,
      glossaryItems: glossary,
      flatResults: [...models, ...guides, ...glossary],
    };
  }, [query, pairingMap]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!searchModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (flatResults.length > 0 ? (i + 1) % flatResults.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) =>
          flatResults.length > 0 ? (i - 1 + flatResults.length) % flatResults.length : 0
        );
      } else if (e.key === 'Enter' && flatResults[activeIndex]) {
        e.preventDefault();
        window.location.hash = flatResults[activeIndex].href;
        setSearchModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchModalOpen, flatResults, activeIndex, setSearchModalOpen]);

  if (!searchModalOpen) return null;

  const renderGroup = (
    heading: string,
    items: SearchResultItem[],
    startOffset: number
  ) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-2">
        <div className="py-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
          {heading}
        </div>
        <div className="space-y-1">
          {items.map((item, localIdx) => {
            const idx = startOffset + localIdx;
            const isActive = idx === activeIndex;
            return (
              <a
                key={`${item.kind}-${item.slug}`}
                href={item.href}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => setSearchModalOpen(false)}
                className={`flex min-w-0 items-center justify-between gap-3 rounded-xl px-3 py-2 no-underline transition-colors ${
                  isActive ? 'bg-[var(--bg-subtle)]' : 'hover:bg-[var(--bg-subtle)]/65'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-muted)]">
                    {item.kind === 'model' ? (
                      <BookOpen size={13} aria-hidden="true" />
                    ) : item.kind === 'guide' ? (
                      <FileText size={13} aria-hidden="true" />
                    ) : (
                      <BookA size={13} aria-hidden="true" />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {item.title}
                      </span>
                      {item.retired ? (
                        <span className="inline-flex shrink-0 items-center rounded-full border border-[var(--plum)]/45 bg-[color-mix(in_srgb,var(--plum)_10%,transparent)] px-2 py-1 text-xs font-semibold text-[var(--plum)]">
                          Retired
                        </span>
                      ) : null}
                      {item.fitStatus ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-xs font-medium text-[var(--text-secondary)]">
                          <span
                            className={`h-2 w-2 rounded-full ${FIT_DOT_CLASS[item.fitStatus]}`}
                            aria-hidden="true"
                          />
                          <span className="hidden sm:inline">{FIT_LABEL_SHORT[item.fitStatus]}</span>
                        </span>
                      ) : null}
                    </div>
                    <p className="m-0 truncate text-xs tabular-nums text-[var(--text-muted)]">
                      {item.meta}
                      {item.downloadLabel ? ` · ${item.downloadLabel}` : ''}
                    </p>
                  </div>
                </div>

                <ArrowRight
                  size={13}
                  className={`shrink-0 transition-opacity ${
                    isActive ? 'text-[var(--link-wiki)] opacity-100' : 'text-[var(--text-muted)] opacity-0 sm:opacity-40'
                  }`}
                  aria-hidden="true"
                />
              </a>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#131210]/45 px-4 pt-12 backdrop-blur-xs sm:pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Instant encyclopedia search"
      onClick={(e) => {
        if (e.target === e.currentTarget) setSearchModalOpen(false);
      }}
    >
      <div className="flex max-h-[80vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl">
        {/* Input Bar */}
        <div className="flex items-center gap-3 border-b border-[var(--border-hairline)] px-4 py-4 sm:px-6">
          <Search size={16} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search models, guides, or terms…"
            className="min-h-[44px] min-w-0 flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none sm:min-h-10"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <X size={14} aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setSearchModalOpen(false)}
            aria-label="Close search"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        {/* Grouped Minimal Results */}
        <div className="thin-scrollbar flex-1 space-y-6 divide-y divide-[var(--border-hairline)]/70 overflow-y-auto p-4 sm:p-6">
          {flatResults.length === 0 ? (
            <div className="px-4 py-12 text-center space-y-1">
              <p className="m-0 text-sm font-medium text-[var(--text-primary)]">
                No matches for &ldquo;{query}&rdquo;
              </p>
              <p className="m-0 text-xs text-[var(--text-muted)]">
                Try searching a model name, task, runtime, or concept.
              </p>
            </div>
          ) : (
            <>
              {renderGroup('Models', modelItems, 0)}
              {renderGroup('Guides', guideItems, modelItems.length)}
              {renderGroup('Glossary', glossaryItems, modelItems.length + guideItems.length)}
            </>
          )}
        </div>

        {/* Minimal Command Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 text-[11px] text-[var(--text-muted)] sm:px-6 sm:py-4">
          <span className="truncate">
            Paired to{' '}
            <strong className="font-mono font-medium text-[var(--text-primary)]">
              {hardware.shortName}
            </strong>
          </span>
          <span className="hidden sm:inline font-mono text-xs">
            ↑↓ navigate · ↵ open · esc close
          </span>
        </div>
      </div>
    </div>
  );
}
