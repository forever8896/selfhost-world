import { ArrowUp } from 'lucide-react';
import { ALL_MODELS } from '../data/models';
import { CompassLogo } from './CompassLogo';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[var(--border-hairline)] bg-[var(--bg-page)]">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <a
            href="#/"
            className="group inline-flex min-h-[36px] items-center gap-2 font-display text-sm font-bold tracking-[-0.03em] text-[var(--text-primary)] no-underline"
          >
            <CompassLogo
              size={22}
              className="shrink-0 text-[var(--text-primary)] transition-transform duration-300 group-hover:rotate-12"
            />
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
          className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[var(--text-secondary)]"
        >
          <a
            href="#/"
            className="inline-flex min-h-[36px] items-center transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Atlas
          </a>
          <a
            href="#/library"
            className="inline-flex min-h-[36px] items-center tabular-nums transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Library ({ALL_MODELS.length})
          </a>
          <a
            href="#/interface"
            className="inline-flex min-h-[36px] items-center transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Interface Studio
          </a>
          <a
            href="#/hardware"
            className="inline-flex min-h-[36px] items-center transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Hardware
          </a>
          <a
            href="#/guides"
            className="inline-flex min-h-[36px] items-center transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Blueprints
          </a>
          <a
            href="#/glossary"
            className="inline-flex min-h-[36px] items-center transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Glossary
          </a>
          <a
            href="#/compare"
            className="inline-flex min-h-[36px] items-center transition-colors hover:text-[var(--text-primary)] no-underline"
          >
            Compare
          </a>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Back to top"
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-transparent px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--signal)]/50 hover:text-[var(--signal)] cursor-pointer sm:ml-auto"
          >
            Top
            <ArrowUp size={12} aria-hidden="true" />
          </button>
        </nav>
      </div>
    </footer>
  );
}
