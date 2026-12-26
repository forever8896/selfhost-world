import { CopyButton } from './CopyButton';

interface CodeBlockProps {
  code: string;
  label?: string;
  language?: string;
  compact?: boolean;
}

export function CodeBlock({ code, label, language, compact = false }: CodeBlockProps) {
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-code)]">
      {label || language ? (
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2">
          <div className="flex min-w-0 items-center gap-2">
            {label ? (
              <span className="truncate text-xs font-medium text-[var(--text-secondary)]">
                {label}
              </span>
            ) : null}
            {language ? (
              <span className="rounded bg-[var(--bg-surface)] px-2 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)] border border-[var(--border-hairline)]">
                {language}
              </span>
            ) : null}
          </div>
          <CopyButton text={code} size="xs" />
        </div>
      ) : null}
      <div className="relative flex items-start justify-between gap-2">
        <pre
          tabIndex={0}
          aria-label={label ? `${label} code` : language ? `${language} code` : 'Code block'}
          className={`thin-scrollbar min-w-0 flex-1 overflow-x-auto font-mono text-xs leading-relaxed text-[var(--text-primary)] ${
            compact ? 'px-3 py-2' : 'px-4 py-3'
          }`}
        >
          <code>{code}</code>
        </pre>
        {!label && !language ? (
          <div className="shrink-0 p-2">
            <CopyButton text={code} size="xs" />
          </div>
        ) : null}
      </div>
    </div>
  );
}
