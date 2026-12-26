import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, HelpCircle, X } from 'lucide-react';
import { GLOSSARY_ENTRIES } from '../data/glossary';

interface TermHintProps {
  termSlug: string;
  label?: string;
  className?: string;
}

interface FallbackTerm {
  term: string;
  shortDef: string;
}

const FALLBACK_TERMS: Record<string, FallbackTerm> = {
  quantization: {
    term: 'Quantization',
    shortDef:
      'Compressing a model’s weights (e.g., from 16-bit to 4-bit) so it uses far less memory and runs faster with minimal quality loss.',
  },
  'kv-cache': {
    term: 'KV Cache',
    shortDef:
      'Short-term memory that remembers the conversation so far. Longer context windows make this grow noticeably.',
  },
  vram: {
    term: 'VRAM (Video Memory)',
    shortDef:
      'Fast memory on your graphics card (or shared unified memory on Macs) where AI models live while generating answers.',
  },
  moe: {
    term: 'MoE (Mixture of Experts)',
    shortDef:
      'A smart design where only a small slice of the model activates per word—giving big-model knowledge at small-model speed.',
  },
  'context-length': {
    term: 'Context Window',
    shortDef:
      'How much text (your prompt, pasted files, and chat history) the model can read and remember at once.',
  },
  gguf: {
    term: 'GGUF',
    shortDef:
      'The standard single-file download format used by Ollama, llama.cpp, and LM Studio to run models locally.',
  },
  mlx: {
    term: 'MLX',
    shortDef:
      'Apple’s native framework for running AI models smoothly on Mac M1–M4 chips using unified memory.',
  },
  gqa: {
    term: 'GQA (Grouped-Query Attention)',
    shortDef:
      'An attention design that shares memory across heads so long conversations need far less RAM.',
  },
  'flash-attention': {
    term: 'Flash Attention',
    shortDef:
      'A fast memory-saving attention trick that prevents crashes and speeds up long prompts.',
  },
  architecture: {
    term: 'Architecture',
    shortDef:
      'The internal blueprint of the model—for example Dense (uses all parameters per word) vs. MoE (uses only a fast subset).',
  },
};

function resolveTerm(slug: string): FallbackTerm {
  const fromGlossary = GLOSSARY_ENTRIES.find((entry) => entry.slug === slug);
  if (fromGlossary) {
    return { term: fromGlossary.term, shortDef: fromGlossary.shortDef };
  }
  if (slug === 'context-length') {
    const rope = GLOSSARY_ENTRIES.find((entry) => entry.slug === 'context-length-rope');
    if (rope) return { term: 'Context Window', shortDef: rope.shortDef };
  }
  return (
    FALLBACK_TERMS[slug] ?? {
      term: slug.replace(/-/g, ' '),
      shortDef: 'Browse the Self-Hosting Glossary for a plain-English explanation of this term.',
    }
  );
}

export function TermHint({ termSlug, label, className = '' }: TermHintProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);
  const popoverId = useId();
  const resolved = resolveTerm(termSlug);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [open]);

  return (
    <span ref={containerRef} className={`relative inline-flex items-center ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        aria-label={`Explain ${label ?? resolved.term}`}
        className="inline-flex items-center gap-1 border-0 border-b border-dotted border-[var(--border-strong)] bg-transparent p-0 text-left font-inherit text-inherit hover:border-[var(--link-wiki)] hover:text-[var(--link-wiki)] focus-visible:outline-2 cursor-pointer"
      >
        {label ? <span>{label}</span> : null}
        <HelpCircle
          size={12}
          className="shrink-0 text-[var(--text-muted)]"
          aria-hidden="true"
        />
      </button>

      {open ? (
        <span
          id={popoverId}
          role="dialog"
          aria-label={resolved.term}
          className="fixed inset-x-4 bottom-4 z-50 block rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 text-left text-xs shadow-xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-full sm:mt-2 sm:w-72 sm:max-w-[calc(100vw-2rem)]"
        >
          <span className="flex items-start justify-between gap-2">
            <span className="font-display text-sm font-semibold text-[var(--text-primary)]">
              {resolved.term}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close definition"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer bg-transparent border-0"
            >
              <X size={13} aria-hidden="true" />
            </button>
          </span>
          <span className="mt-2 block font-sans text-xs font-normal leading-relaxed text-[var(--text-secondary)]">
            {resolved.shortDef}
          </span>
          <a
            href="#/glossary"
            onClick={() => setOpen(false)}
            className="mt-3 inline-flex items-center gap-1 font-sans text-xs font-semibold wiki-link"
          >
            <span>Read in Glossary</span>
            <ArrowRight size={11} aria-hidden="true" />
          </a>
        </span>
      ) : null}
    </span>
  );
}
