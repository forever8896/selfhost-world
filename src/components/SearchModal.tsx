import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookA, BookOpen, FileText, Search, X } from 'lucide-react';
import { ALL_MODELS } from '../data/models';
import { ALL_GUIDES } from '../data/guides';
import { GLOSSARY_ENTRIES } from '../data/glossary';
import { searchGuides, searchModels } from '../lib/search';
import { useWiki } from '../context/WikiContext';
import { FitBadge } from './FitBadge';
import { formatParams, getModalityMeta } from './formatters';

interface SearchResultItem {
  kind: 'model' | 'guide' | 'glossary';
  href: string;
  title: string;
  subtitle: string;
  meta: string;
  slug: string;
}

export function SearchModal() {
  const { searchModalOpen, setSearchModalOpen, pairingMap, hardware } = useWiki();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchModalOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [searchModalOpen]);

  const results = useMemo<SearchResultItem[]>(() => {
    const q = query.trim();
    const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);

    const matchedModels = (q
      ? searchModels(ALL_MODELS, q)
      : [...ALL_MODELS].sort((a, b) => (a.popularity ?? 999) - (b.popularity ?? 999))
    )
      .slice(0, 10)
      .map((m) => ({
        kind: 'model' as const,
        href: `#/model/${m.slug}`,
        title: m.name,
        subtitle: m.summary,
        meta: `${m.publisher} · ${getModalityMeta(m.modality).shortLabel} · ${formatParams(m.totalParamsB, m.activeParamsB, m.architecture)}`,
        slug: m.slug,
      }));

    const matchedGuides = (q ? searchGuides(ALL_GUIDES, q) : ALL_GUIDES)
      .slice(0, 6)
      .map((g) => ({
        kind: 'guide' as const,
        href: `#/guide/${g.slug}`,
        title: g.title,
        subtitle: g.summary,
        meta: `Guide · ${g.category} · ${g.readingTimeMin} min read`,
        slug: g.slug,
      }));

    const matchedGlossary = GLOSSARY_ENTRIES.filter((entry) => {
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
      .slice(0, q ? 6 : 4)
      .map((entry) => ({
        kind: 'glossary' as const,
        href: '#/glossary',
        title: entry.term,
        subtitle: entry.shortDef,
        meta: `Glossary · ${entry.category}`,
        slug: entry.slug,
      }));

    return [...matchedModels, ...matchedGuides, ...matchedGlossary];
  }, [query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!searchModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchModalOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (results.length > 0 ? (i + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) =>
          results.length > 0 ? (i - 1 + results.length) % results.length : 0
        );
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        window.location.hash = results[activeIndex].href;
        setSearchModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchModalOpen, results, activeIndex, setSearchModalOpen]);

  if (!searchModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-3 pt-14 sm:px-4 sm:pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Instant encyclopedia search"
      onClick={(e) => {
        if (e.target === e.currentTarget) setSearchModalOpen(false);
      }}
    >
      <div className="flex max-h-[78vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl">
        {/* Search Input */}
        <div className="flex items-center gap-2.5 border-b border-[var(--border-hairline)] px-4 py-3">
          <Search size={17} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search models, guides, runtimes, or glossary terms…"
            className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
              className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X size={14} aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setSearchModalOpen(false)}
            aria-label="Close search"
            className="rounded border border-[var(--border-hairline)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Results */}
        <div className="thin-scrollbar flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
          {results.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-[var(--text-secondary)]">
              No models, guides, or glossary terms matched{' '}
              <span className="font-mono text-[var(--text-primary)]">"{query}"</span>.
            </div>
          ) : (
            results.map((item, idx) => {
              const isActive = idx === activeIndex;
              const pairing = item.kind === 'model' ? pairingMap[item.slug] : null;
              return (
                <a
                  key={`${item.kind}-${item.slug}`}
                  href={item.href}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => setSearchModalOpen(false)}
                  className={`flex items-start justify-between gap-3 px-4 py-3 no-underline transition-colors ${
                    isActive ? 'bg-[var(--bg-subtle)]' : 'hover:bg-[var(--bg-subtle)]/60'
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-0.5 shrink-0 text-[var(--text-muted)]">
                      {item.kind === 'model' ? (
                        <BookOpen size={15} aria-hidden="true" />
                      ) : item.kind === 'guide' ? (
                        <FileText size={15} aria-hidden="true" />
                      ) : (
                        <BookA size={15} aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-serif text-base font-semibold text-[var(--text-primary)]">
                          {item.title}
                        </span>
                        {pairing ? (
                          <FitBadge
                            status={pairing.bestStatus}
                            size="xs"
                            detail={pairing.bestQuant.format}
                          />
                        ) : null}
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                        {item.meta}
                      </p>
                      <p className="mt-1 line-clamp-1 text-xs text-[var(--text-secondary)]">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    size={14}
                    className="mt-1 shrink-0 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                </a>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-[11px] text-[var(--text-muted)]">
          <span>
            Live fit badges shown for <strong className="font-mono text-[var(--text-primary)]">{hardware.shortName}</strong>
          </span>
          <span className="hidden sm:inline font-mono">
            ↑↓ Navigate · ↵ Open · Esc Close
          </span>
        </div>
      </div>
    </div>
  );
}
