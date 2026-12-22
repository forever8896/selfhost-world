import { ALL_MODELS } from '../data/models';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-[var(--border-hairline)] bg-[var(--bg-page)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <a
            href="#/"
            className="inline-flex items-center gap-2 font-display text-sm font-bold tracking-[-0.03em] text-[var(--text-primary)] no-underline"
          >
            <span
              className="flex h-5 w-5 items-center justify-center rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
              aria-hidden="true"
            >
              <svg width="11" height="11" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="5.25" stroke="currentColor" strokeWidth="1.9" />
                <circle cx="8" cy="8" r="2" fill="#10b981" />
              </svg>
            </span>
            <span>OpenWeights</span>
          </a>
          <span className="hidden text-[var(--border-strong)] sm:inline" aria-hidden="true">
            ·
          </span>
          <p className="text-xs text-[var(--text-muted)]">
            Private open-weights AI, matched to your hardware.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[var(--text-secondary)]"
        >
          <a href="#/" className="transition-colors hover:text-[var(--text-primary)] no-underline">
            Finder
          </a>
          <a
            href="#/library"
            className="transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Library ({ALL_MODELS.length})
          </a>
          <a
            href="#/interface"
            className="transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Interface Studio
          </a>
          <a
            href="#/hardware"
            className="transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Hardware
          </a>
          <a
            href="#/guides"
            className="transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Guides
          </a>
          <a
            href="#/glossary"
            className="transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Glossary
          </a>
          <a
            href="#/compare"
            className="transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Compare
          </a>
        </nav>
      </div>
    </footer>
  );
}
