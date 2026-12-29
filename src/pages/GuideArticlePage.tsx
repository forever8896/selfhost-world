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
import { GUIDE_COVER_PLATES, GuideTechnicalDiagram } from '../components/GuideDiagrams';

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

  const coverPlate = GUIDE_COVER_PLATES[guide.slug];

  return (
    <div className="mx-auto w-full max-w-[800px] px-4 py-8 sm:px-6 sm:py-12 space-y-8">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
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

      {/* Main Guide Article */}
      <article className="min-w-0 space-y-8">
        <header className="border-b border-[var(--border-hairline)] pb-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
              {guide.category}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
              <Clock size={11} aria-hidden="true" />
              {guide.readingTimeMin} min read
            </span>
            <span className="font-mono text-[11px] tabular-nums">Updated {guide.updatedDate}</span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] leading-[1.1] text-[var(--text-primary)] sm:text-4xl">
            {guide.title}
          </h1>
          <p className="m-0 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            {guide.subtitle}
          </p>
        </header>

        {/* Editorial Cover Plate */}
        {coverPlate ? (
          <figure className="wiki-surface overflow-hidden rounded-2xl">
            <img
              src={coverPlate.src}
              alt={coverPlate.alt}
              width={1440}
              height={810}
              decoding="async"
              loading="eager"
              className="block aspect-video w-full object-cover"
            />
            <figcaption className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 font-mono text-[11px] text-[var(--text-muted)]">
              PLATE {coverPlate.plateNo} · {coverPlate.caption}
            </figcaption>
          </figure>
        ) : null}

        {/* Key Takeaways Summary Box */}
        {guide.keyTakeaways.length > 0 ? (
          <section
            aria-label="Key takeaways"
            className="wiki-surface rounded-2xl border-l-4 border-l-[var(--link-wiki)] p-4 sm:p-6 space-y-3"
          >
            <h2 className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--link-wiki)]">
              Key Takeaways
            </h2>
            <ul className="m-0 space-y-2 pl-4 text-sm leading-relaxed text-[var(--text-primary)] list-disc">
              {guide.keyTakeaways.map((point, idx) => (
                <li key={idx}>{point}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Table of Contents */}
        {guide.sections.length > 1 ? (
          <nav
            aria-label="Table of contents"
            className="wiki-subtle rounded-xl p-4 space-y-2"
          >
            <p className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
              On this page
            </p>
            <ul className="m-0 space-y-1 list-none p-0 text-xs">
              {guide.sections.map((sec) => (
                <li key={sec.id}>
                  <button
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className="wiki-link min-h-[32px] text-left font-medium bg-transparent border-0 p-0 cursor-pointer"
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
          {guide.sections.map((section, index) => (
            <div key={section.id} className="space-y-8">
              <section id={section.id} className="space-y-4 scroll-mt-20">
              <h2 className="border-b border-[var(--border-hairline)] pb-2 font-display text-2xl font-bold tracking-[-0.025em] text-[var(--text-primary)]">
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
                <ul className="m-0 space-y-2 pl-6 text-sm leading-relaxed text-[var(--text-secondary)] list-disc">
                  {section.bullets.map((b, idx) => (
                    <li key={idx}>{b}</li>
                  ))}
                </ul>
              ) : null}

              {section.table ? (
                <div className="wiki-surface overflow-hidden rounded-2xl">
                  {section.table.caption ? (
                    <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)]">
                      {section.table.caption}
                    </div>
                  ) : null}
                  <div
                    className="thin-scrollbar overflow-x-auto focus-visible:outline-2 focus-visible:outline-[var(--link-wiki)]"
                    tabIndex={0}
                    aria-label={section.table.caption ?? `${section.heading} table`}
                  >
                    <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                          {section.table.headers.map((h, i) => (
                            <th key={i} className="px-4 py-3">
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
                                className={`px-4 py-3 ${
                                  cIdx === 0
                                    ? 'font-mono font-medium tabular-nums text-[var(--text-primary)]'
                                    : 'text-[var(--text-secondary)] tabular-nums'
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
                  className={`flex items-start gap-3 rounded-xl border p-4 text-xs leading-relaxed ${
                    section.callout.kind === 'warning'
                      ? 'border-[var(--ochre)]/30 bg-[var(--ochre)]/[0.07] text-[var(--text-primary)] dark:text-[var(--ochre)]'
                      : section.callout.kind === 'tip'
                      ? 'border-[var(--forest)]/30 bg-[var(--forest)]/[0.07] text-[var(--text-primary)] dark:text-[var(--forest)]'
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
              {index === 0 ? <GuideTechnicalDiagram slug={guide.slug} /> : null}
            </div>
          ))}
        </div>

        {/* Related Models */}
        {relatedModels.length > 0 ? (
          <section className="border-t border-[var(--border-hairline)] pt-6 space-y-3">
            <h2 className="font-display text-xl font-bold tracking-[-0.025em] text-[var(--text-primary)]">
              Referenced Models
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {relatedModels.map((model) => {
                const pair = pairingMap[model.slug];
                return (
                  <a
                    key={model.slug}
                    href={`#/model/${model.slug}`}
                    className="wiki-surface group flex items-center justify-between gap-3 rounded-2xl p-4 no-underline transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div className="min-w-0">
                      <span className="block truncate font-display text-base font-semibold tracking-[-0.015em] text-[var(--text-primary)] group-hover:text-[var(--link-wiki)]">
                        {model.name}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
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
            <h2 className="font-display text-xl font-bold tracking-[-0.025em] text-[var(--text-primary)]">
              Continue Reading
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {relatedGuides.map((rel) => (
                <a
                  key={rel.slug}
                  href={`#/guide/${rel.slug}`}
                  className="wiki-surface group flex flex-col justify-between rounded-2xl p-4 no-underline transition-colors hover:border-[var(--border-strong)]"
                >
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium tabular-nums text-[var(--text-muted)]">
                      {rel.category} · {rel.readingTimeMin} min read
                    </span>
                    <span className="block font-display text-base font-semibold tracking-[-0.015em] text-[var(--text-primary)] group-hover:text-[var(--link-wiki)]">
                      {rel.title}
                    </span>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--link-wiki)]">
                    <BookOpen size={12} aria-hidden="true" />
                    Read guide
                    <ArrowRight size={12} aria-hidden="true" />
                  </span>
                </a>
              ))}
            </div>
          </section>
        ) : null}

        <div className="border-t border-[var(--border-hairline)] pt-6">
          <a href="#/guides" className="text-xs font-medium wiki-link">
            ← All Guides
          </a>
        </div>
      </article>
    </div>
  );
}
