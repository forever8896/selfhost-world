import { BookOpen } from 'lucide-react';
import { ALL_MODELS } from '../data/models';
import { ALL_GUIDES } from '../data/guides';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-md space-y-2">
            <a
              href="#/"
              className="inline-flex items-center gap-2 font-serif text-lg font-semibold text-[var(--text-primary)] no-underline hover:opacity-85"
            >
              <BookOpen size={18} aria-hidden="true" />
              <span>OpenWeights Wiki</span>
            </a>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              The modern reference encyclopedia of open-weights AI self-hosting. Cataloging{' '}
              <span className="font-mono tabular-nums">{ALL_MODELS.length}</span> models and{' '}
              <span className="font-mono tabular-nums">{ALL_GUIDES.length}</span> practical guides
              with deterministic VRAM math and local runtime recipes.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-[var(--text-secondary)]"
          >
            <a href="#/" className="wiki-link">
              Encyclopedia
            </a>
            <a href="#/hardware" className="wiki-link">
              Hardware Pairing
            </a>
            <a href="#/compare" className="wiki-link">
              Compare Models
            </a>
            <a href="#/guides" className="wiki-link">
              Self-Hosting Guides
            </a>
            <a href="#/glossary" className="wiki-link">
              Glossary
            </a>
          </nav>
        </div>

        <div className="mt-6 border-t border-[var(--border-hairline)] pt-4 text-[11px] leading-relaxed text-[var(--text-muted)]">
          Memory and throughput figures are deterministic engineering estimates based on published
          parameter counts, quantization bit-widths, KV-cache geometry, and memory bandwidth. Actual
          runtime memory varies slightly by driver, context length, and backend flags.
        </div>
      </div>
    </footer>
  );
}
