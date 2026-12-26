import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyToClipboard } from './formatters';

interface CopyButtonProps {
  text: string;
  label?: string;
  size?: 'xs' | 'sm';
  className?: string;
}

export function CopyButton({
  text,
  label = 'Copy',
  size = 'sm',
  className = '',
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? 'Copied to clipboard' : `${label} command`}
      className={`inline-flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-sans font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer ${
        size === 'xs' ? 'min-h-[32px] px-2 py-1 text-[11px]' : 'min-h-[36px] px-3 py-2 text-xs'
      } ${className}`}
    >
      {copied ? (
        <>
          <Check size={12} className="text-[var(--forest)]" aria-hidden="true" />
          <span className="text-[var(--forest)]">Copied</span>
        </>
      ) : (
        <>
          <Copy size={12} aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
