export type HardwareIllustrationFamily = 'apple' | 'nvidia' | 'amd' | 'cpu';

export interface HardwareIllustrationProps {
  family: HardwareIllustrationFamily;
  className?: string;
}

/**
 * Precision hairline vector schematics (Linear × Stripe × Teenage Engineering aesthetic).
 * Uses currentColor + CSS variables so every illustration adapts cleanly to light and dark modes.
 */
export function HardwareIllustration({ family, className = 'h-12 w-16' }: HardwareIllustrationProps) {
  if (family === 'apple') {
    return (
      <svg
        viewBox="0 0 88 56"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        {/* Subtle registration crosshairs */}
        <path d="M5 10H9M7 8V12" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" strokeLinecap="round" />
        <path d="M79 46H83M81 44V48" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" strokeLinecap="round" />

        {/* Unibody laptop lid */}
        <rect
          x="17"
          y="9"
          width="54"
          height="33"
          rx="4"
          fill="currentColor"
          fillOpacity="0.035"
          stroke="currentColor"
          strokeWidth="1.25"
        />
        {/* Inner display hairline */}
        <rect
          x="20"
          y="12"
          width="48"
          height="27"
          rx="2"
          stroke="currentColor"
          strokeOpacity="0.28"
          strokeWidth="0.9"
        />
        {/* Tiny camera notch */}
        <rect x="41" y="12" width="6" height="1.8" rx="0.9" fill="currentColor" fillOpacity="0.35" />

        {/* Unified Silicon SoC tile centered in display */}
        <rect
          x="36"
          y="19"
          width="16"
          height="13"
          rx="2.5"
          fill="currentColor"
          fillOpacity="0.06"
          stroke="currentColor"
          strokeWidth="1.1"
        />
        <rect
          x="39.5"
          y="22.5"
          width="9"
          height="6"
          rx="1"
          fill="currentColor"
          fillOpacity="0.12"
        />
        {/* Unified memory bus pins */}
        <path
          d="M39 17V19M44 17V19M49 17V19M39 32V34M44 32V34M49 32V34M34 23H36M34 28H36M52 23H54M52 28H54"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        {/* Status accent dot */}
        <circle cx="44" cy="25.5" r="1.2" fill="var(--accent-cobalt)" />

        {/* Precision unibody base deck */}
        <path
          d="M11 42H77L74.5 45.2C73.8 46 72.8 46.5 71.7 46.5H16.3C15.2 46.5 14.2 46 13.5 45.2L11 42Z"
          fill="currentColor"
          fillOpacity="0.06"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        {/* Thumb indent */}
        <path d="M39 42.1H49" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.1" strokeLinecap="round" />
      </svg>
    );
  }

  if (family === 'nvidia') {
    return (
      <svg
        viewBox="0 0 88 56"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        {/* Subtle top airflow ruler ticks */}
        <path
          d="M18 11H24M28 11H34M38 11H44"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* I/O bracket */}
        <path
          d="M10 13V42M10 13H13.5"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <path
          d="M10 21H13M10 27H13M10 33H13"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1"
        />

        {/* GPU shroud body */}
        <rect
          x="13.5"
          y="14"
          width="63"
          height="26"
          rx="3.5"
          fill="currentColor"
          fillOpacity="0.035"
          stroke="currentColor"
          strokeWidth="1.25"
        />
        {/* Inner bezel chamfer */}
        <rect
          x="16"
          y="16.5"
          width="58"
          height="21"
          rx="2"
          stroke="currentColor"
          strokeOpacity="0.18"
          strokeWidth="0.9"
        />

        {/* Left axial fan */}
        <circle cx="31" cy="27" r="8.2" stroke="currentColor" strokeWidth="1.15" />
        <circle cx="31" cy="27" r="2.2" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="0.9" />
        <path
          d="M31 18.8C33.4 20.4 33.4 23 31 24.8M39.2 27C37.6 29.4 35 29.4 33.2 27M31 35.2C28.6 33.6 28.6 31 31 29.2M22.8 27C24.4 24.6 27 24.6 28.8 27"
          stroke="currentColor"
          strokeOpacity="0.48"
          strokeWidth="0.9"
          strokeLinecap="round"
        />

        {/* Center divider fin array */}
        <path
          d="M44 19V35M46.5 21V33"
          stroke="currentColor"
          strokeOpacity="0.24"
          strokeWidth="0.9"
          strokeLinecap="round"
        />

        {/* Right axial fan */}
        <circle cx="59.5" cy="27" r="8.2" stroke="currentColor" strokeWidth="1.15" />
        <circle cx="59.5" cy="27" r="2.2" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="0.9" />
        <path
          d="M59.5 18.8C61.9 20.4 61.9 23 59.5 24.8M67.7 27C66.1 29.4 63.5 29.4 61.7 27M59.5 35.2C57.1 33.6 57.1 31 59.5 29.2M51.3 27C52.9 24.6 55.5 24.6 57.3 27"
          stroke="currentColor"
          strokeOpacity="0.48"
          strokeWidth="0.9"
          strokeLinecap="round"
        />

        {/* Emerald status LED */}
        <circle cx="71.5" cy="19.5" r="1.4" fill="var(--accent-emerald)" />

        {/* PCIe edge connector */}
        <path
          d="M21 40V43.5H48V40M51.5 40V43.5H61V40"
          fill="currentColor"
          fillOpacity="0.08"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path
          d="M24 41.8H26M29 41.8H31M34 41.8H36M39 41.8H41M44 41.8H46"
          stroke="currentColor"
          strokeOpacity="0.38"
          strokeWidth="0.9"
        />
      </svg>
    );
  }

  if (family === 'amd') {
    return (
      <svg
        viewBox="0 0 88 56"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        {/* Minimalist workstation tower / SFF APU chassis */}
        <rect
          x="26"
          y="7"
          width="36"
          height="40"
          rx="4"
          fill="currentColor"
          fillOpacity="0.035"
          stroke="currentColor"
          strokeWidth="1.25"
        />
        {/* Side chamfer / front panel split */}
        <path d="M51 7V47" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />

        {/* Precision horizontal intake louvers */}
        <path
          d="M31 15H46M31 19H46M31 23H46M31 27H46M31 31H46M31 35H46"
          stroke="currentColor"
          strokeOpacity="0.48"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        {/* Diagonal airflow sheen tick */}
        <path
          d="M33 40H44"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* Front column: power button, indicator LED, I/O ports */}
        <circle cx="56.5" cy="14" r="1.5" fill="var(--accent-cobalt)" />
        <rect x="55" y="21" width="3" height="6" rx="1" stroke="currentColor" strokeOpacity="0.45" strokeWidth="0.9" />
        <rect x="55" y="30" width="3" height="2.2" rx="0.6" fill="currentColor" fillOpacity="0.3" />
        <rect x="55" y="34" width="3" height="2.2" rx="0.6" fill="currentColor" fillOpacity="0.3" />

        {/* Machined feet */}
        <path
          d="M31 47V49.5H36V47M52 47V49.5H57V47"
          fill="currentColor"
          fillOpacity="0.1"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        {/* Subtle side micro-ticks */}
        <path d="M18 22H22M66 22H70" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" strokeLinecap="round" />
      </svg>
    );
  }

  // 'cpu': minimalist slim notebook
  return (
    <svg
      viewBox="0 0 88 56"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Slim notebook screen */}
      <rect
        x="21"
        y="10"
        width="46"
        height="29"
        rx="3"
        fill="currentColor"
        fillOpacity="0.03"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      {/* Quiet hairline screen content */}
      <path
        d="M27 17H40M27 21.5H49M27 26H36"
        stroke="currentColor"
        strokeOpacity="0.34"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      {/* Tiny corner CPU die indicator */}
      <rect
        x="53"
        y="17"
        width="8"
        height="8"
        rx="1.5"
        fill="currentColor"
        fillOpacity="0.07"
        stroke="currentColor"
        strokeOpacity="0.55"
        strokeWidth="0.9"
      />
      <circle cx="57" cy="21" r="1.2" fill="currentColor" fillOpacity="0.5" />

      {/* Featherweight tapered deck */}
      <path
        d="M13 39H75L72.5 43.2C72 44 71.1 44.5 70.1 44.5H17.9C16.9 44.5 16 44 15.5 43.2L13 39Z"
        fill="currentColor"
        fillOpacity="0.055"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Minimalist keyboard dot-matrix line */}
      <path
        d="M24 41.5H64"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1"
        strokeDasharray="2 3"
        strokeLinecap="round"
      />
    </svg>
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
