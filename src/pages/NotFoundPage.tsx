import { BookOpen, Search } from 'lucide-react';
import { useWiki } from '../context/WikiContext';

interface NotFoundPageProps {
  missingPath: string;
}

export function NotFoundPage({ missingPath }: NotFoundPageProps) {
  const { setSearchModalOpen } = useWiki();

  return (
    <div className="mx-auto w-full max-w-[800px] px-4 py-8 sm:px-6 sm:py-12 text-center space-y-6">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
        <BookOpen size={22} aria-hidden="true" />
      </div>

      <div className="space-y-2">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
          selfhost.world · 404
        </p>
        <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[var(--text-primary)]">
          Page Not Found
        </h1>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          No entry exists at{' '}
          <code className="rounded bg-[var(--bg-subtle)] px-2 py-1 font-mono text-xs text-[var(--text-primary)]">
            {missingPath}
          </code>
          . The model slug or link may have moved or been misspelled.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <a
          href="#/"
          className="ow-btn-primary inline-flex min-h-[40px] items-center justify-center rounded-full px-4 py-2 text-xs font-semibold no-underline"
        >
          Return to Atlas
        </a>
        <button
          type="button"
          onClick={() => setSearchModalOpen(true)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          <Search size={13} aria-hidden="true" />
          <span>Search All Models</span>
        </button>
        <a
          href="#/guides"
          className="inline-flex min-h-[40px] items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] no-underline transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
        >
          Browse Blueprints
        </a>
      </div>
    </div>
  );
}
