import { ArrowUp } from 'lucide-react';
import { ALL_MODELS } from '../data/models';
import { CompassLogo } from './CompassLogo';

export function Footer({ compact = false }: { compact?: boolean }) {
  return (
    <footer
      className={`${compact ? 'mt-0' : 'mt-16'} border-t border-[var(--border-hairline)] bg-[var(--bg-page)]`}
    >
      <div
        className={`mx-auto flex max-w-[1040px] flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 ${
          compact ? 'py-3' : 'py-6'
        }`}
      >
        <div className="flex items-center gap-3">
          <a
            href="#/"
            className="group inline-flex min-h-[32px] items-center gap-2 font-display text-sm font-bold tracking-[-0.03em] text-[var(--text-primary)] no-underline"
          >
            <CompassLogo
              size={20}
              className="shrink-0 text-[var(--text-primary)] transition-transform duration-300 group-hover:rotate-12"
            />
            <span>selfhost.world</span>
          </a>
          <span className="text-[var(--border-strong)]" aria-hidden="true">
            ·
          </span>
          <p className="m-0 text-xs text-[var(--text-muted)]">
            Private local AI. Zero cloud lock-in.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-medium text-[var(--text-secondary)]"
        >
          <a
            href="#/"
            className="inline-flex min-h-[32px] items-center transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Setup
          </a>
          <a
            href="#/library"
            className="inline-flex min-h-[32px] items-center tabular-nums transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Models ({ALL_MODELS.length})
          </a>
          <a
            href="#/guides"
            className="inline-flex min-h-[32px] items-center transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Guides
          </a>
          {!compact ? (
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="Back to top"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-transparent px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--signal)]/50 hover:text-[var(--signal)] cursor-pointer"
            >
              Top
              <ArrowUp size={12} aria-hidden="true" />
            </button>
          ) : null}
        </nav>
      </div>
    </footer>
  );
}
