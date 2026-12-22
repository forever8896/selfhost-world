import { useState } from 'react';
import {
  BookOpen,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { useWiki } from '../context/WikiContext';

interface HeaderProps {
  currentPath: string;
}

const FRIENDLY_HEADER_NAMES: Record<string, string> = {
  'apple-m2-16gb': 'MacBook 16 GB',
  'apple-m3-max-64gb': 'MacBook 64 GB',
  'nvidia-rtx-3060-12gb': 'PC · 12 GB',
  'nvidia-rtx-4090-24gb': 'RTX 4090',
  'cpu-laptop-16gb': 'Laptop CPU',
};

export function Header({ currentPath }: HeaderProps) {
  const {
    hardware,
    theme,
    toggleTheme,
    compareSlugs,
    setHardwareModalOpen,
    setSearchModalOpen,
  } = useWiki();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: 'Encyclopedia', href: '#/', match: (p: string) => p === '/' || p.startsWith('/model/') },
    { label: 'Hardware', href: '#/hardware', match: (p: string) => p === '/hardware' },
    { label: 'Guides', href: '#/guides', match: (p: string) => p === '/guides' || p.startsWith('/guide/') },
    { label: 'Glossary', href: '#/glossary', match: (p: string) => p === '/glossary' },
    { label: 'Compare', href: '#/compare', match: (p: string) => p === '/compare', badge: compareSlugs.length },
  ];

  const devicePillLabel = FRIENDLY_HEADER_NAMES[hardware.id] ?? hardware.shortName;

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-page)]/92 backdrop-blur-md">
      <div className="mx-auto flex h-15 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
        {/* Left: Editorial Wordmark + Calm Navigation */}
        <div className="flex min-w-0 items-center gap-6">
          <a
            href="#/"
            onClick={() => setMobileMenuOpen(false)}
            className="group flex shrink-0 items-center gap-2 text-[var(--text-primary)] no-underline"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs transition-colors duration-200 group-hover:border-[var(--text-primary)]">
              <BookOpen size={14} strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="font-serif text-[17px] font-semibold tracking-[-0.02em] sm:text-[19px]">
              OpenWeights<span className="hidden sm:inline font-normal text-[var(--text-secondary)]"> Wiki</span>
            </span>
          </a>

          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-0.5">
            {navItems.map((item) => {
              const active = item.match(currentPath);
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13.5px] font-medium transition-colors duration-200 no-underline ${
                    active
                      ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/75 hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[var(--accent-cobalt)] px-1 font-mono text-[10px] font-semibold text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </a>
              );
            })}
          </nav>
        </div>

        {/* Right: Search + Active Device Pill + Theme Toggle + Mobile Menu */}
        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          {/* Desktop Search trigger */}
          <button
            type="button"
            onClick={() => setSearchModalOpen(true)}
            aria-label="Open instant search"
            className="hidden md:inline-flex h-9 items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-muted)] transition-all duration-200 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Search size={13} aria-hidden="true" />
            <span>Search…</span>
            <kbd className="ml-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.25 font-mono text-[10px] text-[var(--text-muted)]">
              /
            </kbd>
          </button>

          {/* Mobile Search icon button */}
          <button
            type="button"
            onClick={() => setSearchModalOpen(true)}
            aria-label="Open instant search"
            className="inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors duration-200 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] md:hidden cursor-pointer"
          >
            <Search size={14} aria-hidden="true" />
          </button>

          {/* Active Device Pill */}
          <button
            type="button"
            onClick={() => setHardwareModalOpen(true)}
            aria-label={`Change active device (${hardware.name})`}
            title={`Matched to: ${hardware.name} — Click to switch device`}
            className="inline-flex h-8 sm:h-9 min-w-0 max-w-[104px] sm:max-w-[200px] items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 sm:px-3 text-xs font-medium text-[var(--text-primary)] transition-all duration-200 hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400"
              aria-hidden="true"
            />
            <span className="truncate text-[11px] sm:text-xs">{devicePillLabel}</span>
          </button>

          {/* Light / Dark Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors duration-200 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {theme === 'light' ? (
              <Moon size={14} aria-hidden="true" />
            ) : (
              <Sun size={14} aria-hidden="true" />
            )}
          </button>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors duration-200 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] lg:hidden cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X size={15} aria-hidden="true" />
            ) : (
              <Menu size={15} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileMenuOpen ? (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active = item.match(currentPath);
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium no-underline transition-colors ${
                    active
                      ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent-cobalt)] px-1.5 font-mono text-[11px] font-semibold text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </a>
              );
            })}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
