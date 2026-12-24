import { useState } from 'react';
import { Layers, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { useWiki } from '../context/WikiContext';
import { CompassLogo } from './CompassLogo';

interface HeaderProps {
  currentPath: string;
}

const FRIENDLY_HEADER_NAMES: Record<string, string> = {
  'apple-m1-8gb': 'Mac 8 GB',
  'apple-m2-16gb': 'Mac 16 GB',
  'apple-m4-pro-24gb': 'Mac 24 GB',
  'apple-m3-pro-36gb': 'Mac 36 GB',
  'apple-m4-pro-48gb': 'Mac 48 GB',
  'apple-m3-max-64gb': 'Mac 64 GB',
  'apple-m4-max-128gb': 'Mac 128 GB',
  'apple-m2-ultra-192gb': 'Mac 192 GB',
  'apple-m3-ultra-512gb': 'Mac 512 GB',
  'nvidia-rtx-3060-12gb': 'PC 12 GB',
  'nvidia-rtx-4060ti-16gb': 'RTX 16 GB',
  'nvidia-rtx-3090-24gb': 'RTX 3090',
  'nvidia-rtx-4090-24gb': 'RTX 4090',
  'nvidia-rtx-5090-32gb': 'RTX 5090',
  'nvidia-2x-3090-48gb': '2× 3090',
  'nvidia-2x-4090-48gb': '2× 4090',
  'nvidia-rtx-6000-ada-48gb': 'RTX 6000',
  'nvidia-h100-80gb': 'H100 80 GB',
  'amd-rx-7900-xtx-24gb': '7900 XTX',
  'amd-strix-halo-128gb': 'Strix 128 GB',
  'cpu-laptop-16gb': 'CPU 16 GB',
  'cpu-workstation-64gb': 'CPU 64 GB',
};

function BrandMark() {
  return (
    <span
      className="flex h-7 w-7 shrink-0 items-center justify-center text-[var(--text-primary)] transition-transform duration-300 group-hover:rotate-12"
      aria-hidden="true"
    >
      <CompassLogo size={28} />
    </span>
  );
}

export function Header({ currentPath }: HeaderProps) {
  const {
    hardware,
    theme,
    toggleTheme,
    compareSlugs,
    cartModelSlugs,
    setCartDrawerOpen,
    setHardwareModalOpen,
    setSearchModalOpen,
  } = useWiki();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const primaryNav = [
    { label: 'Atlas', href: '#/', match: (p: string) => p === '/' },
    {
      label: 'Library',
      href: '#/library',
      match: (p: string) => p === '/library' || p.startsWith('/model/'),
    },
    { label: 'Interface', href: '#/interface', match: (p: string) => p === '/interface' },
    {
      label: 'Blueprints',
      href: '#/guides',
      match: (p: string) => p === '/guides' || p.startsWith('/guide/') || p === '/glossary',
    },
    { label: 'Hardware', href: '#/hardware', match: (p: string) => p === '/hardware' },
  ];

  const showCompareInDesktop = compareSlugs.length > 0 || currentPath === '/compare';
  const devicePillLabel = FRIENDLY_HEADER_NAMES[hardware.id] ?? hardware.shortName;
  const mobileDevicePillLabel =
    FRIENDLY_HEADER_NAMES[hardware.id] ??
    hardware.shortName.split('·')[0].trim();
  const cartCount = cartModelSlugs.length;

  return (
    <header className="ow-site-header sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-page)]/90 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-1.5 px-2.5 sm:gap-2 sm:px-6">
        {/* Left: Minimal geometric mark + 1-word wordmark */}
        <a
          href="#/"
          onClick={() => setMobileMenuOpen(false)}
          className="group flex shrink-0 items-center gap-1 sm:gap-2 text-[var(--text-primary)] no-underline"
        >
          <BrandMark />
          <span className="font-display text-[13.5px] font-bold tracking-[-0.03em] sm:text-[16px]">
            OpenWeights
          </span>
        </a>

        {/* Center (desktop): Editorial navigation bar with vermilion active dot */}
        <nav
          aria-label="Main navigation"
          className="hidden lg:flex items-center gap-1"
        >
          {primaryNav.map((item) => {
            const active = item.match(currentPath);
            return (
              <a
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[14px] transition-colors duration-150 no-underline ${
                  active
                    ? 'font-semibold text-[var(--text-primary)]'
                    : 'font-medium text-[var(--text-secondary)] hover:text-[var(--signal)]'
                }`}
              >
                {active ? (
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--signal)]"
                    aria-hidden="true"
                  />
                ) : null}
                {item.label}
              </a>
            );
          })}

          {showCompareInDesktop ? (
            <a
              href="#/compare"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[14px] transition-colors duration-150 no-underline ${
                currentPath === '/compare'
                  ? 'font-semibold text-[var(--text-primary)]'
                  : 'font-medium text-[var(--text-secondary)] hover:text-[var(--signal)]'
              }`}
            >
              {currentPath === '/compare' ? (
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--signal)]"
                  aria-hidden="true"
                />
              ) : null}
              <span>Compare</span>
              {compareSlugs.length > 0 ? (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--signal)] px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                  {compareSlugs.length}
                </span>
              ) : null}
            </a>
          ) : null}
        </nav>

        {/* Right: Search + Stack Cart + Active Device Pill + Theme Toggle + Mobile Menu */}
        <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
          {/* Desktop Search pill */}
          <button
            type="button"
            onClick={() => setSearchModalOpen(true)}
            aria-label="Open instant search"
            className="hidden md:inline-flex h-8 items-center gap-2 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Search size={13} aria-hidden="true" />
            <span>Search</span>
            <kbd className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--text-muted)]">
              ⌘K
            </kbd>
          </button>

          {/* Mobile Search icon */}
          <button
            type="button"
            onClick={() => setSearchModalOpen(true)}
            aria-label="Open instant search"
            className="inline-flex h-7.5 w-7.5 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] md:hidden cursor-pointer"
          >
            <Search size={13} aria-hidden="true" />
          </button>

          {/* Stack Cart trigger — compact icon+corner badge on mobile, warm pill on sm+ */}
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            aria-label="Open Stack Cart"
            title={`Stack Cart (${cartCount})`}
            className="relative inline-flex h-7.5 w-7.5 sm:h-8 sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] sm:px-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--border-strong)] cursor-pointer"
          >
            <Layers size={13} className="shrink-0 text-[var(--signal)]" aria-hidden="true" />
            <span className="hidden xl:inline">Stack</span>
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--signal)] px-1 font-mono text-[9.5px] font-semibold leading-none text-white tabular-nums absolute -top-1 -right-1 sm:static">
              {cartCount}
            </span>
          </button>

          {/* Active Device Pill — math checked <= 390px across all presets & exact probes */}
          <button
            type="button"
            onClick={() => setHardwareModalOpen(true)}
            aria-label={`Change active device (${hardware.name})`}
            title={`Matched to ${hardware.name} — Click to switch device`}
            className="inline-flex h-7.5 sm:h-8 min-w-0 max-w-[104px] sm:max-w-[190px] items-center gap-1 sm:gap-1.5 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 sm:px-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--border-strong)] cursor-pointer"
          >
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--forest)]"
              aria-hidden="true"
            />
            <span className="truncate text-[10.5px] sm:hidden">{mobileDevicePillLabel}</span>
            <span className="hidden truncate text-xs sm:inline">{devicePillLabel}</span>
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="inline-flex h-7.5 w-7.5 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {theme === 'light' ? (
              <Moon size={13} aria-hidden="true" />
            ) : (
              <Sun size={13} aria-hidden="true" />
            )}
          </button>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-7.5 w-7.5 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] lg:hidden cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X size={13} aria-hidden="true" />
            ) : (
              <Menu size={13} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileMenuOpen ? (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-xl px-4 py-3 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {[
              ...primaryNav,
              {
                label: 'Glossary',
                href: '#/glossary',
                match: (p: string) => p === '/glossary',
                badge: 0,
              },
              {
                label: 'Compare',
                href: '#/compare',
                match: (p: string) => p === '/compare',
                badge: compareSlugs.length,
              },
            ].map((item) => {
              const active = item.match(currentPath);
              const badge = 'badge' in item ? item.badge : 0;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium no-underline transition-colors ${
                    active
                      ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{item.label}</span>
                  {badge && badge > 0 ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--signal)] px-1.5 font-mono text-[11px] font-semibold text-white tabular-nums">
                      {badge}
                    </span>
                  ) : null}
                </a>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setCartDrawerOpen(true);
              }}
              className="flex items-center justify-between rounded-xl border-0 bg-transparent px-3.5 py-2.5 text-left text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <span>Stack Cart</span>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--signal)] px-1.5 font-mono text-[11px] font-semibold text-white tabular-nums">
                {cartCount}
              </span>
            </button>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
