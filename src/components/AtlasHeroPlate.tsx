import type { ReactNode } from 'react';

export type AtlasHeroPlateVariant =
  | 'library'
  | 'hardware'
  | 'guides'
  | 'playbooks'
  | 'compare'
  | 'studio';

interface AtlasHeroPlateProps {
  patternId: string;
  variant?: AtlasHeroPlateVariant;
  eyebrow: ReactNode;
  title: string;
  subtitle?: string;
  leftExtra?: ReactNode;
  rightSlot?: ReactNode;
  stats?: Array<{ value: string; label: string }>;
}

function CartographicArtwork({
  patternId,
  variant,
}: {
  patternId: string;
  variant?: AtlasHeroPlateVariant;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {variant ? (
        <>
          <img
            src={`/art/plates/${variant}.webp`}
            alt=""
            aria-hidden="true"
            width={2048}
            height={878}
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-right opacity-90"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, #161512 0%, rgba(22,21,18,0.88) 40%, rgba(22,21,18,0.18) 72%, rgba(22,21,18,0.28) 100%)',
            }}
          />
        </>
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 84% 14%, rgba(200,75,40,.16), transparent 43%), radial-gradient(ellipse at 2% 94%, rgba(27,94,75,.2), transparent 47%)',
          }}
        />
      )}
      <svg
        className={`absolute inset-0 h-full w-full text-[#d8cbb4] ${
          variant ? 'opacity-[0.09]' : 'opacity-[0.13]'
        }`}
        viewBox="0 0 1200 430"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <pattern id={patternId} width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M48 0H0V48" stroke="currentColor" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="1200" height="430" fill={`url(#${patternId})`} opacity="0.28" />
        <g stroke="currentColor" strokeWidth="1.1">
          {Array.from({ length: 10 }, (_, index) => (
            <path
              key={index}
              transform={`translate(${index * 7} ${index * 10})`}
              d="M-90 310C64 174 172 382 324 252S488 58 650 148 786 356 946 214 1100 48 1280 126"
            />
          ))}
        </g>
        <g transform="translate(1040 104)" stroke="currentColor">
          <circle r="68" strokeDasharray="2 7" />
          <circle r="46" />
          <path d="M0-86V86M-86 0H86M-54-54L54 54M-54 54L54-54" strokeWidth="0.8" />
          <path d="M0-46L10-10 0 0-10-10Z" fill="var(--signal)" stroke="none" />
          <path d="M0 46L10 10 0 0-10 10Z" fill="currentColor" stroke="none" opacity="0.55" />
          <circle r="5" fill="#161512" />
        </g>
        <path d="M54 370H270M54 362V378M162 362V378M270 362V378" stroke="currentColor" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#161512] to-transparent" />
    </div>
  );
}

export function AtlasHeroPlate({
  patternId,
  variant,
  eyebrow,
  title,
  subtitle,
  leftExtra,
  rightSlot,
  stats,
}: AtlasHeroPlateProps) {
  return (
    <header className="dark relative isolate min-w-0 max-w-full overflow-hidden rounded-3xl border border-[#35322c] bg-[#161512] shadow-[0_28px_70px_-36px_rgba(22,21,18,0.8)]">
      <CartographicArtwork patternId={patternId} variant={variant} />
      <div className="relative z-10 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <div className="flex min-w-0 flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 max-w-2xl">
            <div className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ochre)]">
              {eyebrow}
            </div>
            <h1 className="font-display m-0 break-words text-3xl font-bold leading-[1.1] tracking-[-0.03em] text-[var(--text-primary)] sm:text-5xl">
              {title}
            </h1>
            {subtitle ? (
              <p className="m-0 mt-3 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
                {subtitle}
              </p>
            ) : null}
            {leftExtra ? <div className="mt-4 min-w-0">{leftExtra}</div> : null}
          </div>

          {rightSlot ? (
            <div className="w-full min-w-0 shrink-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 p-4 backdrop-blur-sm lg:w-[320px]">
              {rightSlot}
            </div>
          ) : null}
        </div>
      </div>

      {stats && stats.length > 0 ? (
        <dl className="relative z-10 m-0 grid w-full min-w-0 grid-cols-3 border-t border-[var(--border-hairline)] bg-[#161512]/70">
          {stats.map(({ value, label }, index) => (
            <div
              key={`${label}-${index}`}
              className={`min-w-0 px-3 py-4 text-center sm:px-6 sm:text-left ${
                index > 0 ? 'border-l border-[var(--border-hairline)]' : ''
              }`}
            >
              <dd
                className="m-0 truncate font-mono text-base font-semibold tabular-nums text-[var(--text-primary)] sm:text-xl"
                title={value}
              >
                {value}
              </dd>
              <dt
                className="mt-1 truncate font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]"
                title={label}
              >
                {label}
              </dt>
            </div>
          ))}
        </dl>
      ) : null}
    </header>
  );
}
