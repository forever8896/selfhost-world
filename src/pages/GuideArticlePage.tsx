import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Clock,
  Info,
  Lightbulb,
} from 'lucide-react';
import type { GuideEntry } from '../types/guide';
import type { ModelEntry } from '../types/model';
import { getModelBySlug } from '../data/models';
import { getGuideBySlug } from '../data/guides';
import { useWiki } from '../context/WikiContext';
import { CodeBlock } from '../components/CodeBlock';
import { FitBadge } from '../components/FitBadge';
import { formatParams } from '../components/formatters';

interface GuideArticlePageProps {
  guide: GuideEntry;
}

export function GuideArticlePage({ guide }: GuideArticlePageProps) {
  const { pairingMap } = useWiki();

  const relatedModels = useMemo(
    () =>
      guide.relatedModelSlugs
        .map((s) => getModelBySlug(s))
        .filter((m): m is ModelEntry => Boolean(m)),
    [guide.relatedModelSlugs]
  );

  const relatedGuides = useMemo(
    () =>
      guide.relatedGuideSlugs
        .map((s) => getGuideBySlug(s))
        .filter((g): g is GuideEntry => Boolean(g)),
    [guide.relatedGuideSlugs]
  );

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="mx-auto max-w-6xl px-3 py-5 sm:px-6 sm:py-8">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
        <a href="#/" className="wiki-link">
          Encyclopedia
        </a>
        <ChevronRight size={13} aria-hidden="true" />
        <a href="#/guides" className="wiki-link">
          Guides
        </a>
        <ChevronRight size={13} aria-hidden="true" />
        <span className="font-medium text-[var(--text-primary)]">{guide.title}</span>
      </nav>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_240px] lg:items-start">
        {/* Main Guide Article */}
        <article className="min-w-0 space-y-6">
          <header className="border-b border-[var(--border-hairline)] pb-5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                {guide.category}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                <Clock size={11} aria-hidden="true" />
                {guide.readingTimeMin} min read
              </span>
              <span className="font-mono text-[11px]">Updated {guide.updatedDate}</span>
            </div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {guide.title}
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              {guide.subtitle}
            </p>
          </header>

          {/* Key Takeaways Summary Box */}
          {guide.keyTakeaways.length > 0 ? (
            <section
              aria-label="Key takeaways"
              className="wiki-surface rounded-lg border-l-4 border-l-[var(--link-wiki)] p-4 sm:p-5 space-y-2"
            >
              <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--link-wiki)]">
                Key Takeaways
              </h2>
              <ul className="m-0 space-y-1.5 pl-4 text-sm leading-relaxed text-[var(--text-primary)] list-disc">
                {guide.keyTakeaways.map((point, idx) => (
                  <li key={idx}>{point}</li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Mobile Table of Contents */}
          {guide.sections.length > 1 ? (
            <nav
              aria-label="Guide contents"
              className="wiki-subtle rounded-lg p-3.5 lg:hidden space-y-1.5"
            >
              <p className="m-0 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                On this page
              </p>
              <ul className="m-0 space-y-1 list-none p-0 text-xs">
                {guide.sections.map((sec) => (
                  <li key={sec.id}>
                    <button
                      type="button"
                      onClick={() => scrollToSection(sec.id)}
                      className="wiki-link text-left font-medium bg-transparent border-0 p-0 cursor-pointer"
                    >
                      {sec.heading}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}

          {/* Sections */}
          <div className="space-y-8">
            {guide.sections.map((section) => (
              <section key={section.id} id={section.id} className="space-y-3.5 scroll-mt-20">
                <h2 className="border-b border-[var(--border-hairline)] pb-1.5 font-serif text-2xl font-semibold text-[var(--text-primary)]">
                  {section.heading}
                </h2>

                <div className="space-y-3 text-sm leading-7 text-[var(--text-primary)]">
                  {section.paragraphs.map((p, idx) => (
                    <p key={idx} className="m-0">
                      {p}
                    </p>
                  ))}
                </div>

                {section.bullets && section.bullets.length > 0 ? (
                  <ul className="m-0 space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)] list-disc">
                    {section.bullets.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                ) : null}

                {section.table ? (
                  <div className="wiki-surface overflow-hidden rounded-lg">
                    {section.table.caption ? (
                      <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)]">
                        {section.table.caption}
                      </div>
                    ) : null}
                    <div className="thin-scrollbar overflow-x-auto">
                      <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                            {section.table.headers.map((h, i) => (
                              <th key={i} className="px-3.5 py-2.5">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-hairline)]">
                          {section.table.rows.map((row, rIdx) => (
                            <tr key={rIdx} className="hover:bg-[var(--bg-subtle)]/50">
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`px-3.5 py-2.5 ${
                                    cIdx === 0
                                      ? 'font-mono font-medium text-[var(--text-primary)]'
                                      : 'text-[var(--text-secondary)]'
                                  }`}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}

                {section.callout ? (
                  <div
                    className={`flex items-start gap-3 rounded-lg border p-4 text-xs leading-relaxed ${
                      section.callout.kind === 'warning'
                        ? 'border-amber-300 bg-amber-50/70 text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-200'
                        : section.callout.kind === 'tip'
                        ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
                        : 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                    }`}
                  >
                    {section.callout.kind === 'warning' ? (
                      <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                    ) : section.callout.kind === 'tip' ? (
                      <Lightbulb size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Info size={16} className="mt-0.5 shrink-0 text-[var(--link-wiki)]" aria-hidden="true" />
                    )}
                    <div className="space-y-1">
                      <p className="m-0 font-semibold">{section.callout.title}</p>
                      <p className="m-0 opacity-90">{section.callout.body}</p>
                    </div>
                  </div>
                ) : null}

                {section.codeBlock ? (
                  <CodeBlock
                    label={section.codeBlock.label}
                    language={section.codeBlock.language}
                    code={section.codeBlock.code}
                  />
                ) : null}
              </section>
            ))}
          </div>

          {/* Related Models */}
          {relatedModels.length > 0 ? (
            <section className="border-t border-[var(--border-hairline)] pt-6 space-y-3">
              <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
                Referenced Models
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {relatedModels.map((model) => {
                  const pair = pairingMap[model.slug];
                  return (
                    <a
                      key={model.slug}
                      href={`#/model/${model.slug}`}
                      className="wiki-surface group flex items-center justify-between gap-2 rounded-lg p-3.5 no-underline transition-colors hover:border-[var(--border-strong)]"
                    >
                      <div className="min-w-0">
                        <span className="block truncate font-serif text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--link-wiki)]">
                          {model.name}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {model.publisher} · {formatParams(model.totalParamsB, model.activeParamsB, model.architecture)}
                        </span>
                      </div>
                      {pair ? <FitBadge status={pair.bestStatus} size="xs" /> : null}
                    </a>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* Related Guides */}
          {relatedGuides.length > 0 ? (
            <section className="border-t border-[var(--border-hairline)] pt-6 space-y-3">
              <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
                Continue Reading
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {relatedGuides.map((rel) => (
                  <a
                    key={rel.slug}
                    href={`#/guide/${rel.slug}`}
                    className="wiki-surface group flex flex-col justify-between rounded-lg p-3.5 no-underline transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div className="space-y-1">
                      <span className="text-[11px] font-medium text-[var(--text-muted)]">
                        {rel.category} · {rel.readingTimeMin} min read
                      </span>
                      <span className="block font-serif text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--link-wiki)]">
                        {rel.title}
                      </span>
                    </div>
                    <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--link-wiki)]">
                      <BookOpen size={12} aria-hidden="true" />
                      Read guide
                      <ArrowRight size={12} aria-hidden="true" />
                    </span>
                  </a>
                ))}
              </div>
            </section>
          ) : null}
        </article>

        {/* Sticky Desktop Table of Contents */}
        <aside className="hidden lg:block lg:sticky lg:top-20">
          <nav
            aria-label="Table of contents"
            className="wiki-surface rounded-lg p-4 space-y-2.5"
          >
            <p className="m-0 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Table of Contents
            </p>
            <ul className="m-0 space-y-1.5 list-none p-0 text-xs">
              {guide.sections.map((sec) => (
                <li key={sec.id}>
                  <button
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className="wiki-link text-left leading-snug bg-transparent border-0 p-0 cursor-pointer"
                  >
                    {sec.heading}
                  </button>
                </li>
              ))}
            </ul>
            <div className="border-t border-[var(--border-hairline)] pt-2.5">
              <a href="#/guides" className="text-xs font-medium wiki-link">
                ← All Guides
              </a>
            </div>
          </nav>
        </aside>
      </div>
    </div>
  );
}
