import { BookOpen, Search } from 'lucide-react';
import { useWiki } from '../context/WikiContext';

interface NotFoundPageProps {
  missingPath: string;
}

export function NotFoundPage({ missingPath }: NotFoundPageProps) {
  const { setSearchModalOpen } = useWiki();

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-5">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
        <BookOpen size={22} aria-hidden="true" />
      </div>

      <div className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-widest text-[var(--text-muted)]">
          OpenWeights Wiki · 404
        </p>
        <h1 className="font-serif text-3xl font-semibold text-[var(--text-primary)]">
          Article Not Found
        </h1>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          OpenWeights Wiki does not have an encyclopedia entry at{' '}
          <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-xs text-[var(--text-primary)]">
            {missingPath}
          </code>
          . The model slug or guide link may have moved or been misspelled.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
        <a
          href="#/"
          className="rounded-md bg-[var(--link-wiki)] px-4 py-2 text-xs font-semibold text-white no-underline hover:opacity-90"
        >
          Return to Encyclopedia
        </a>
        <button
          type="button"
          onClick={() => setSearchModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          <Search size={13} aria-hidden="true" />
          <span>Search All Articles</span>
        </button>
        <a
          href="#/guides"
          className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] no-underline hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
        >
          Browse Guides
        </a>
      </div>
    </div>
  );
}
