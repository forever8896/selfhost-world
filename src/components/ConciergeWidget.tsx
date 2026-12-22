export interface ConciergeWidgetProps {
  /** 'inline' renders embedded inside Home hero/studio; 'floating' renders bottom-right AI Guide launcher */
  variant?: 'inline' | 'floating';
}

// Contract stub — Task 15 (ow-helium) replaces this file with the full interactive Concierge + optional WebGPU LLM widget.
export function ConciergeWidget({ variant = 'inline' }: ConciergeWidgetProps) {
  if (variant === 'floating') return null;
  return (
    <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-sm text-[var(--text-secondary)]">
      Ask OpenWeights Guide (loading…)
    </div>
  );
}
