import { useMemo, useState } from 'react';
import { ArrowRight, BookA, BookOpen, FileText, Search, X } from 'lucide-react';
import {
  GLOSSARY_ENTRIES,
  type GlossaryCategory,
} from '../data/glossary';
import { ALL_GUIDES, getGuideBySlug } from '../data/guides';
import { getModelBySlug } from '../data/models';

const CATEGORY_ORDER: GlossaryCategory[] = [
  'Quantization & Formats',
  'Architecture',
  'Memory & Performance',
  'Runtimes & Serving',
  'Image, Audio & RAG',
];

export function GlossaryPage() {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<GlossaryCategory | 'all'>('all');

  const sortedEntries = useMemo(
    () =>
      [...GLOSSARY_ENTRIES].sort((a, b) =>
        a.term.localeCompare(b.term, 'en', { sensitivity: 'base' })
      ),
    []
  );

  const categories = useMemo(() => {
    const present = new Set(sortedEntries.map((e) => e.category));
    return CATEGORY_ORDER.filter((c) => present.has(c));
  }, [sortedEntries]);

  const filteredEntries = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return sortedEntries.filter((entry) => {
      if (selectedCategory !== 'all' && entry.category !== selectedCategory) {
        return false;
      }
      if (tokens.length === 0) return true;
      const haystack = `${entry.term} ${entry.slug} ${entry.category} ${entry.shortDef} ${entry.explanation}`.toLowerCase();
      return tokens.every((t) => haystack.includes(t));
    });
  }, [sortedEntries, query, selectedCategory]);

  const groupedByLetter = useMemo(() => {
    const map = new Map<string, typeof filteredEntries>();
    for (const entry of filteredEntries) {
      const firstChar = entry.term.charAt(0).toUpperCase();
      const letter = /[A-Z]/.test(firstChar) ? firstChar : '#';
      const bucket = map.get(letter);
      if (bucket) {
        bucket.push(entry);
      } else {
        map.set(letter, [entry]);
      }
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredEntries]);

  const hasActiveFilters = query.trim().length > 0 || selectedCategory !== 'all';

  return (
    <div className="editorial-hero-wash">
      <div className="mx-auto max-w-5xl px-3 py-6 sm:px-6 sm:py-10 space-y-6">
        {/* Editorial Header + Unified Learn Switcher */}
        <header className="space-y-4 border-b border-[var(--border-hairline)] pb-6">
          <nav
            aria-label="Learn section"
            className="inline-flex rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
          >
            <a
              href="#/guides"
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] no-underline transition-colors hover:text-[var(--text-primary)]"
            >
              <BookOpen size={13} aria-hidden="true" />
              <span>Guides</span>
              <span className="font-mono text-[10.5px] tabular-nums text-[var(--text-muted)]">
                {ALL_GUIDES.length}
              </span>
            </a>
            <a
              href="#/glossary"
              aria-current="page"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] no-underline shadow-xs"
            >
              <BookA size={13} className="text-[var(--link-wiki)]" aria-hidden="true" />
              <span>Glossary</span>
              <span className="font-mono text-[10.5px] tabular-nums text-[var(--text-muted)]">
                {GLOSSARY_ENTRIES.length}
              </span>
            </a>
          </nav>

          <div className="space-y-2">
            <p className="m-0 font-mono text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
              Learn · Reference Lexicon
            </p>
            <h1 className="editorial-headline m-0 text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl lg:text-5xl">
              Self-Hosting Glossary
            </h1>
            <p className="m-0 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
              Plain-English definitions of the formats, memory terms, and runtime jargon behind
              running open-weights AI locally.
            </p>
          </div>
        </header>

        {/* Search + Category Pills */}
        <section className="editorial-card rounded-xl p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter terms (e.g., GGUF, KV cache, MoE, FP8)…"
                aria-label="Filter glossary terms"
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] py-2 pl-9 pr-8 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--link-wiki)] focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear glossary filter"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              ) : null}
            </div>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSelectedCategory('all');
                }}
                className="inline-flex shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Reset filters
              </button>
            ) : null}
          </div>

          <div
            className="thin-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5"
            role="group"
            aria-label="Glossary categories"
          >
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              aria-pressed={selectedCategory === 'all'}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              All ({sortedEntries.length})
            </button>
            {categories.map((cat) => {
              const count = sortedEntries.filter((e) => e.category === cat).length;
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(active ? 'all' : cat)}
                  aria-pressed={active}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>

          {/* A–Z Jump Strip */}
          {groupedByLetter.length > 1 ? (
            <nav
              aria-label="Jump to letter"
              className="flex flex-wrap items-center gap-1 border-t border-[var(--border-hairline)] pt-2.5"
            >
              <span className="mr-1 font-mono text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
                Index:
              </span>
              {groupedByLetter.map(([letter]) => (
                <button
                  key={letter}
                  type="button"
                  onClick={() => {
                    const target = document.getElementById(`glossary-letter-${letter}`);
                    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--bg-page)] px-1.5 font-mono text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--link-wiki)] hover:text-[var(--link-wiki)] cursor-pointer"
                >
                  {letter}
                </button>
              ))}
            </nav>
          ) : null}
        </section>

        {/* Results Count */}
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>
            Showing{' '}
            <strong className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
              {filteredEntries.length}
            </strong>{' '}
            {filteredEntries.length === 1 ? 'term' : 'terms'}
          </span>
        </div>

        {/* A–Z Encyclopedia Entries */}
        {groupedByLetter.length === 0 ? (
          <div className="editorial-card rounded-xl px-5 py-12 text-center space-y-2">
            <p className="m-0 font-serif text-lg font-semibold text-[var(--text-primary)]">
              No matching glossary entries
            </p>
            <p className="m-0 text-xs text-[var(--text-secondary)]">
              Try a broader keyword like <span className="font-mono">quantization</span>,{' '}
              <span className="font-mono">attention</span>, or <span className="font-mono">memory</span>.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {groupedByLetter.map(([letter, entries]) => (
              <section
                key={letter}
                id={`glossary-letter-${letter}`}
                className="scroll-mt-20 space-y-3"
              >
                <div className="flex items-center gap-3 border-b border-[var(--border-strong)] pb-1.5">
                  <h2 className="m-0 font-serif text-2xl font-semibold text-[var(--text-primary)]">
                    {letter}
                  </h2>
                  <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                    {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>

                <div className="space-y-3">
                  {entries.map((entry) => {
                    const relatedGuide = entry.relatedGuideSlug
                      ? getGuideBySlug(entry.relatedGuideSlug)
                      : undefined;
                    const relatedModels = entry.relatedModelSlugs
                      .map((slug) => getModelBySlug(slug))
                      .filter((m): m is NonNullable<typeof m> => Boolean(m));

                    return (
                      <article
                        key={entry.slug}
                        id={`term-${entry.slug}`}
                        className="editorial-card editorial-card-interactive scroll-mt-20 rounded-xl p-4 sm:p-5 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="m-0 font-serif text-xl font-semibold text-[var(--text-primary)]">
                            {entry.term}
                          </h3>
                          <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                            {entry.category}
                          </span>
                        </div>

                        <p className="m-0 text-sm font-medium leading-relaxed text-[var(--text-primary)]">
                          {entry.shortDef}
                        </p>
                        <p className="m-0 text-sm leading-relaxed text-[var(--text-secondary)]">
                          {entry.explanation}
                        </p>

                        {relatedGuide || relatedModels.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[var(--border-hairline)] pt-3 text-xs">
                            {relatedGuide ? (
                              <a
                                href={`#/guide/${relatedGuide.slug}`}
                                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 font-medium text-[var(--link-wiki)] no-underline transition-colors hover:border-[var(--link-wiki)]"
                              >
                                <FileText size={12} aria-hidden="true" />
                                <span>Guide: {relatedGuide.title}</span>
                                <ArrowRight size={11} aria-hidden="true" />
                              </a>
                            ) : null}

                            {relatedModels.length > 0 ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                                  <BookOpen size={11} aria-hidden="true" />
                                  Examples:
                                </span>
                                {relatedModels.map((model) => (
                                  <a
                                    key={model.slug}
                                    href={`#/model/${model.slug}`}
                                    className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 py-0.5 font-mono text-[11px] wiki-link hover:border-[var(--border-strong)]"
                                  >
                                    {model.name}
                                  </a>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
