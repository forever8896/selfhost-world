interface CompassLogoProps {
  size?: number;
  className?: string;
}

/**
 * Official OpenWeights Compass Rose logo mark — north needle inked in
 * International Vermilion (--signal) over a crisp architectural compass grid.
 */
export function CompassLogo({ size = 28, className = '' }: CompassLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-26 -26 52 52"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle r="17" stroke="currentColor" strokeWidth="1.4" opacity="0.5" />
      <circle
        r="20.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeDasharray="1.4 3.2"
        opacity="0.55"
      />
      <path
        d="M-11.5 -11.5L11.5 11.5M-11.5 11.5L11.5 -11.5"
        stroke="currentColor"
        strokeWidth="1.25"
        opacity="0.65"
      />
      {[0, 90, 180, 270].map((angle) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <path
            d="M0 0L-4.3 -4.3 0 -24.5 4.3 -4.3Z"
            fill={angle === 0 ? 'var(--signal, #c84b28)' : 'currentColor'}
          />
          <path d="M0 0V-24.5L4.3 -4.3Z" fill="#ffffff" opacity="0.55" />
        </g>
      ))}
      <circle r="3.2" fill="var(--bg-surface, #ffffff)" stroke="currentColor" strokeWidth="1.15" />
    </svg>
  );
}
