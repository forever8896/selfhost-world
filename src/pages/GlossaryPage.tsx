import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, FileText, Search, X } from 'lucide-react';
import {
  GLOSSARY_ENTRIES,
  type GlossaryCategory,
} from '../data/glossary';
import { getGuideBySlug } from '../data/guides';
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
    <div className="mx-auto max-w-5xl px-3 py-6 sm:px-6 sm:py-8 space-y-6">
      {/* Editorial Header */}
      <header className="border-b border-[var(--border-hairline)] pb-5 space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
          Reference Lexicon · {GLOSSARY_ENTRIES.length} Terms
        </p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
          Self-Hosting Glossary
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">
          Plain-English definitions of the formats, memory mechanisms, attention architectures, and
          runtime jargon you encounter when running open-weights AI models locally.
        </p>
      </header>

      {/* Search + Category Pills */}
      <section className="wiki-surface rounded-lg p-3.5 sm:p-4 space-y-3">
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
              className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] py-2 pl-9 pr-8 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--link-wiki)] focus:outline-none"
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
              className="inline-flex shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Reset filters
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Glossary categories">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            aria-pressed={selectedCategory === 'all'}
            className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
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
                className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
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
                className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--bg-page)] px-1.5 font-mono text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--link-wiki)] hover:text-[var(--link-wiki)] cursor-pointer"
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
          Showing <strong className="font-mono tabular-nums text-[var(--text-primary)]">{filteredEntries.length}</strong>{' '}
          {filteredEntries.length === 1 ? 'term' : 'terms'}
        </span>
      </div>

      {/* A–Z Encyclopedia Entries */}
      {groupedByLetter.length === 0 ? (
        <div className="wiki-surface rounded-lg px-5 py-10 text-center space-y-2">
          <p className="font-serif text-lg font-semibold text-[var(--text-primary)]">
            No matching glossary entries
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Try clearing your filter or searching for a broader term like{' '}
            <span className="font-mono">quantization</span>, <span className="font-mono">attention</span>, or{' '}
            <span className="font-mono">memory</span>.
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
                <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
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
                      className="wiki-surface scroll-mt-20 rounded-lg p-4 sm:p-5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
                          {entry.term}
                        </h3>
                        <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                          {entry.category}
                        </span>
                      </div>

                      <p className="text-sm font-medium leading-relaxed text-[var(--text-primary)]">
                        {entry.shortDef}
                      </p>
                      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                        {entry.explanation}
                      </p>

                      {relatedGuide || relatedModels.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[var(--border-hairline)] pt-3 text-xs">
                          {relatedGuide ? (
                            <a
                              href={`#/guide/${relatedGuide.slug}`}
                              className="inline-flex items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 font-medium text-[var(--link-wiki)] no-underline hover:border-[var(--link-wiki)]"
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
                                  className="rounded border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 py-0.5 font-mono text-[11px] wiki-link hover:border-[var(--border-strong)]"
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
  );
}
