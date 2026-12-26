import { useEffect } from 'react';
import { Check, X } from 'lucide-react';
import { useWiki } from '../context/WikiContext';

export function ToastBanner() {
  const { toast, dismissToast } = useWiki();
  const toastId = toast?.id;

  useEffect(() => {
    if (toastId === undefined) return;
    const timer = window.setTimeout(dismissToast, 3200);
    return () => window.clearTimeout(timer);
  }, [toastId, dismissToast]);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:right-6 z-[60] flex justify-center sm:justify-end pointer-events-none"
    >
      <div className="pointer-events-auto inline-flex max-w-full items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2 pl-3 pr-2 text-xs text-[var(--text-primary)] shadow-lg">
        <span
          className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--forest)] text-white dark:text-[#111110]"
          aria-hidden="true"
        >
          <Check size={10} />
        </span>
        <span className="truncate font-medium">{toast.message}</span>
        {toast.actionLabel && toast.onAction ? (
          <button
            type="button"
            onClick={() => {
              toast.onAction?.();
              dismissToast();
            }}
            className="min-h-[32px] cursor-pointer rounded-lg border-0 bg-transparent px-2 py-1 text-xs font-semibold text-[var(--signal)] hover:underline"
          >
            {toast.actionLabel}
          </button>
        ) : null}
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Dismiss"
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          <X size={12} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
