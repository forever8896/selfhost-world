import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Clock } from 'lucide-react';
import type { GuideEntry } from '../types/guide';
import { ALL_GUIDES } from '../data/guides';

type GuideCategoryFilter = 'All' | GuideEntry['category'];

const CATEGORIES: GuideCategoryFilter[] = [
  'All',
  'Fundamentals',
  'Hardware & Math',
  'Runtimes',
  'Workflows',
];

export function GuidesPage() {
  const [category, setCategory] = useState<GuideCategoryFilter>('All');

  const counts = useMemo(() => {
    const map: Record<string, number> = { All: ALL_GUIDES.length };
    for (const c of CATEGORIES) {
      if (c !== 'All') {
        map[c] = ALL_GUIDES.filter((g) => g.category === c).length;
      }
    }
    return map;
  }, []);

  const visibleGuides = useMemo(() => {
    if (category === 'All') return ALL_GUIDES;
    return ALL_GUIDES.filter((g) => g.category === category);
  }, [category]);

  return (
    <div className="mx-auto max-w-6xl px-3 py-6 sm:px-6 sm:py-8 space-y-6">
      <header className="border-b border-[var(--border-hairline)] pb-5 space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
          Reference Handbooks
        </p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
          Self-Hosting Guides &amp; Explainers
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
          Clear, jargon-free encyclopedic guides on weight quantization, VRAM &amp; KV-cache math,
          choosing local inference runtimes, coding agents, local RAG, and multi-GPU setups.
        </p>
      </header>

      {/* Category Filter Tabs */}
      <div
        className="thin-scrollbar flex gap-1.5 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Guide categories"
      >
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(cat)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>{cat}</span>
              <span className={`font-mono text-[11px] tabular-nums ${active ? 'opacity-80' : 'text-[var(--text-muted)]'}`}>
                {counts[cat] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Guides Grid */}
      {visibleGuides.length === 0 ? (
        <div className="wiki-surface rounded-lg px-6 py-12 text-center space-y-2">
          <p className="font-serif text-lg font-semibold text-[var(--text-primary)]">
            No guides in {category} yet
          </p>
          <button
            type="button"
            onClick={() => setCategory('All')}
            className="text-xs font-semibold wiki-link cursor-pointer bg-transparent border-0"
          >
            View all guides →
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {visibleGuides.map((guide) => (
            <article
              key={guide.slug}
              className="wiki-surface flex flex-col justify-between rounded-lg p-5 transition-colors hover:border-[var(--border-strong)]"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                    {guide.category}
                  </span>
                  <div className="flex items-center gap-3 font-mono text-[11px]">
                    <span className="inline-flex items-center gap-1">
                      <Clock size={11} aria-hidden="true" />
                      {guide.readingTimeMin} min read
                    </span>
                    <span>Updated {guide.updatedDate}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <h2 className="font-serif text-2xl font-semibold leading-snug text-[var(--text-primary)]">
                    <a href={`#/guide/${guide.slug}`} className="wiki-link">
                      {guide.title}
                    </a>
                  </h2>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {guide.subtitle}
                  </p>
                </div>

                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {guide.summary}
                </p>

                {guide.keyTakeaways.length > 0 ? (
                  <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-1">
                    <p className="m-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Key Takeaways
                    </p>
                    <ul className="m-0 space-y-1 pl-4 text-[11.5px] leading-relaxed text-[var(--text-secondary)] list-disc">
                      {guide.keyTakeaways.slice(0, 2).map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  {guide.sections.length} section{guide.sections.length === 1 ? '' : 's'}
                </span>
                <a
                  href={`#/guide/${guide.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold wiki-link"
                >
                  <BookOpen size={13} aria-hidden="true" />
                  <span>Read reference guide</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
