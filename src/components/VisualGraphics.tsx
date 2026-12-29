export type HardwareIllustrationFamily = 'apple' | 'nvidia' | 'amd' | 'cpu';

export interface HardwareIllustrationProps {
  family: HardwareIllustrationFamily;
  className?: string;
}

const HARDWARE_ILLUSTRATION_SOURCES: Record<HardwareIllustrationFamily, string> = {
  apple: '/art/hardware/apple.webp',
  nvidia: '/art/hardware/nvidia.webp',
  amd: '/art/hardware/workstation.webp',
  cpu: '/art/hardware/cpu.webp',
};

/** Native-alpha architectural objects for each hardware family. */
export function HardwareIllustration({ family, className = 'h-16 w-24' }: HardwareIllustrationProps) {
  const src = HARDWARE_ILLUSTRATION_SOURCES[family];
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={768}
      height={576}
      decoding="async"
      className={`ow-hw-art object-contain select-none ${className}`}
    />
  );
}

export type PlaybookGraphicKind =
  | 'mic'
  | 'volume'
  | 'file-text'
  | 'keyboard'
  | 'message'
  | 'code'
  | 'eye'
  | 'image';

export interface PlaybookMiniGraphicProps {
  kind: PlaybookGraphicKind;
  className?: string;
}

/**
 * Miniature animated vector art for workflow / playbook cards.
 * Animations respect prefers-reduced-motion via src/index.css.
 */
export function PlaybookMiniGraphic({ kind, className = 'h-9 w-9' }: PlaybookMiniGraphicProps) {
  switch (kind) {
    case 'mic':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="9"
            fill="currentColor"
            fillOpacity="0.04"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          <rect className="ow-wave-bar" style={{ animationDelay: '0ms' }} x="9.5" y="13" width="2.2" height="10" rx="1.1" fill="currentColor" />
          <rect className="ow-wave-bar" style={{ animationDelay: '180ms' }} x="13.5" y="9.5" width="2.2" height="17" rx="1.1" fill="var(--accent-cobalt)" />
          <rect className="ow-wave-bar" style={{ animationDelay: '90ms' }} x="17.5" y="11.5" width="2.2" height="13" rx="1.1" fill="currentColor" />
          <rect className="ow-wave-bar" style={{ animationDelay: '270ms' }} x="21.5" y="8.5" width="2.2" height="19" rx="1.1" fill="currentColor" />
          <rect className="ow-wave-bar" style={{ animationDelay: '140ms' }} x="25.5" y="14" width="2.2" height="8" rx="1.1" fill="currentColor" />
        </svg>
      );

    case 'volume':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="9"
            fill="currentColor"
            fillOpacity="0.04"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          <circle
            className="ow-pulse-ring"
            style={{ animationDelay: '0ms' }}
            cx="18"
            cy="18"
            r="6"
            stroke="currentColor"
            strokeOpacity="0.45"
            strokeWidth="1.1"
          />
          <circle
            className="ow-pulse-ring"
            style={{ animationDelay: '650ms' }}
            cx="18"
            cy="18"
            r="9.5"
            stroke="var(--accent-cobalt)"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          <circle
            cx="18"
            cy="18"
            r="12"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="0.9"
          />
          <circle cx="18" cy="18" r="2.6" fill="currentColor" />
        </svg>
      );

    case 'file-text':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="9"
            fill="currentColor"
            fillOpacity="0.04"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          {/* Rear vault sheet */}
          <rect
            x="13"
            y="7.5"
            width="13.5"
            height="17"
            rx="2"
            stroke="currentColor"
            strokeOpacity="0.24"
            strokeWidth="1"
          />
          {/* Front document sheet */}
          <rect
            x="9.5"
            y="10.5"
            width="14.5"
            height="18"
            rx="2"
            fill="var(--bg-surface)"
            stroke="currentColor"
            strokeWidth="1.15"
          />
          <path
            d="M12.5 15.5H20.5M12.5 19.2H21M12.5 22.9H18"
            stroke="currentColor"
            strokeOpacity="0.45"
            strokeWidth="1"
            strokeLinecap="round"
          />
          {/* Scan beam */}
          <line
            className="ow-scan-beam"
            x1="10.5"
            y1="11"
            x2="23"
            y2="11"
            stroke="var(--accent-cobalt)"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'keyboard':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="9"
            fill="currentColor"
            fillOpacity="0.04"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          {/* Keycap base */}
          <rect
            x="8"
            y="10"
            width="20"
            height="17.5"
            rx="4"
            fill="currentColor"
            fillOpacity="0.08"
            stroke="currentColor"
            strokeWidth="1.1"
          />
          {/* Keycap top surface */}
          <rect
            x="9.5"
            y="9"
            width="17"
            height="14.5"
            rx="3"
            fill="var(--bg-surface)"
            stroke="currentColor"
            strokeOpacity="0.65"
            strokeWidth="1"
          />
          <path d="M14.5 16.5H21.5M18 13V20" stroke="currentColor" strokeOpacity="0.32" strokeWidth="0.9" strokeLinecap="round" />
          <circle className="ow-key-pulse" cx="22.5" cy="12.5" r="1.4" fill="var(--accent-emerald)" />
        </svg>
      );

    case 'message':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="9"
            fill="currentColor"
            fillOpacity="0.04"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          <path
            d="M9.5 13C9.5 11.3 10.8 10 12.5 10H23.5C25.2 10 26.5 11.3 26.5 13V20C26.5 21.7 25.2 23 23.5 23H15.5L11 26.5V23H12.5C10.8 23 9.5 21.7 9.5 20V13Z"
            fill="var(--bg-surface)"
            stroke="currentColor"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path d="M13.5 15H22.5M13.5 18.5H19" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.1" strokeLinecap="round" />
          <circle className="ow-blink" cx="22" cy="18.5" r="1.2" fill="var(--accent-cobalt)" />
        </svg>
      );

    case 'code':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="9"
            fill="currentColor"
            fillOpacity="0.04"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          <rect
            x="8"
            y="10"
            width="20"
            height="16"
            rx="3"
            fill="var(--bg-surface)"
            stroke="currentColor"
            strokeWidth="1.15"
          />
          <path
            d="M12.5 15L16.2 18L12.5 21"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className="ow-blink"
            d="M18.5 21H23.2"
            stroke="var(--accent-cobalt)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'eye':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="9"
            fill="currentColor"
            fillOpacity="0.04"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          {/* Corner optical reticle brackets */}
          <path
            d="M9 13.5V10.5H12M24 10.5H27V13.5M27 22.5V25.5H24M12 25.5H9V22.5"
            stroke="currentColor"
            strokeOpacity="0.48"
            strokeWidth="1.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Concentric lens rings */}
          <circle cx="18" cy="18" r="5.8" stroke="currentColor" strokeWidth="1.15" />
          <circle cx="18" cy="18" r="2.2" fill="var(--accent-cobalt)" />
          <path
            d="M18 9.8V12M18 24V26.2M9.8 18H12M24 18H26.2"
            stroke="currentColor"
            strokeOpacity="0.35"
            strokeWidth="0.95"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'image':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="9"
            fill="currentColor"
            fillOpacity="0.04"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          {/* Golden-ratio outer frame */}
          <rect
            x="8"
            y="11"
            width="20"
            height="14"
            rx="2.5"
            fill="var(--bg-surface)"
            stroke="currentColor"
            strokeWidth="1.15"
          />
          {/* Golden-ratio vertical divider */}
          <path d="M20.4 11V25" stroke="currentColor" strokeOpacity="0.18" strokeWidth="0.9" />
          {/* Precision horizon arc */}
          <path
            d="M8.5 22C12.5 17.5 16.5 17.5 20.4 20.2C22.8 18.6 25.4 18.6 27.5 20.5"
            stroke="currentColor"
            strokeOpacity="0.6"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          {/* Focal sun node */}
          <circle cx="24" cy="15" r="1.8" fill="var(--accent-cobalt)" />
        </svg>
      );
  }
}
