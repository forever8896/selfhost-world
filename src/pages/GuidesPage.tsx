import { useMemo, useState } from 'react';
import { ArrowRight, BookA, BookOpen, Clock } from 'lucide-react';
import type { GuideEntry } from '../types/guide';
import { ALL_GUIDES } from '../data/guides';
import { GLOSSARY_ENTRIES } from '../data/glossary';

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
    <div className="editorial-hero-wash">
      <div className="mx-auto max-w-6xl px-3 py-6 sm:px-6 sm:py-10 space-y-7">
        <header className="space-y-4 border-b border-[var(--border-hairline)] pb-6">
          {/* Unified Learn Hub Switcher */}
          <nav
            aria-label="Learn section"
            className="inline-flex rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
          >
            <a
              href="#/guides"
              aria-current="page"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] no-underline shadow-xs"
            >
              <BookOpen size={13} className="text-[var(--link-wiki)]" aria-hidden="true" />
              <span>Guides</span>
              <span className="font-mono text-[10.5px] tabular-nums text-[var(--text-muted)]">
                {ALL_GUIDES.length}
              </span>
            </a>
            <a
              href="#/glossary"
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] no-underline transition-colors hover:text-[var(--text-primary)]"
            >
              <BookA size={13} aria-hidden="true" />
              <span>Glossary</span>
              <span className="font-mono text-[10.5px] tabular-nums text-[var(--text-muted)]">
                {GLOSSARY_ENTRIES.length}
              </span>
            </a>
          </nav>

          <div className="space-y-2">
            <p className="m-0 font-mono text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
              Learn · Reference Handbooks
            </p>
            <h1 className="editorial-headline m-0 text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl lg:text-5xl">
              Self-Hosting Guides
            </h1>
            <p className="m-0 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
              Practical, jargon-free handbooks covering quantization, VRAM math, local runtimes,
              coding agents, private RAG, and multi-GPU builds.
            </p>
          </div>
        </header>

        {/* Category Filter Tabs */}
        <div
          className="thin-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5"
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
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{cat}</span>
                <span className={`font-mono text-[10.5px] tabular-nums ${active ? 'opacity-75' : 'text-[var(--text-muted)]'}`}>
                  {counts[cat] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Guides Grid */}
        {visibleGuides.length === 0 ? (
          <div className="editorial-card rounded-xl px-6 py-12 text-center space-y-2">
            <p className="m-0 font-serif text-lg font-semibold text-[var(--text-primary)]">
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
                className="editorial-card editorial-card-interactive flex min-w-0 flex-col justify-between rounded-xl p-5 sm:p-6 hover:-translate-y-0.5"
              >
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                      {guide.category}
                    </span>
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={11} aria-hidden="true" />
                        {guide.readingTimeMin} min
                      </span>
                      <span>{guide.updatedDate}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="m-0 font-serif text-2xl font-semibold leading-snug text-[var(--text-primary)]">
                      <a
                        href={`#/guide/${guide.slug}`}
                        className="text-inherit no-underline hover:text-[var(--link-wiki)]"
                      >
                        {guide.title}
                      </a>
                    </h2>
                    <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {guide.summary}
                    </p>
                  </div>

                  {guide.keyTakeaways.length > 0 ? (
                    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/80 px-3.5 py-3 space-y-1.5">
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

                <div className="mt-5 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3.5">
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {guide.sections.length} section{guide.sections.length === 1 ? '' : 's'}
                  </span>
                  <a
                    href={`#/guide/${guide.slug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold wiki-link"
                  >
                    <span>Read guide</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
