import { useState } from 'react';
import { Menu, Volume2, VolumeX, X } from 'lucide-react';
import { PageRoute } from '../types/naile';
import { playCrystalClick } from '../utils/crystalSound';

interface HeaderProps {
  currentPage: PageRoute;
  onNavigate: (page: PageRoute) => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

const NAV_LINKS: { id: PageRoute; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'signature', label: 'Signature' },
  { id: 'about', label: 'About' },
];

export function Header({
  currentPage,
  onNavigate,
  isMuted,
  onToggleMute,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (page: PageRoute) => {
    playCrystalClick();
    onNavigate(page);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#332522]/10 bg-[#F5F0E9]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-8 px-6 sm:px-10">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-editorial text-2xl tracking-[0.18em] text-[#332522] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#332522]"
        >
          NAILÉ
        </button>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-8">
          {NAV_LINKS.map((link) => {
            const isActive = currentPage === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNav(link.id)}
                className={`relative py-1 text-sm tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#332522] ${
                  isActive
                    ? 'font-medium text-[#332522]'
                    : 'text-[#332522]/70 hover:text-[#332522]'
                }`}
              >
                {link.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-px bg-[#332522]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Sound toggle + primary action + Mobile Menu Toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute crystal click sound' : 'Mute crystal click sound'}
            title={isMuted ? 'Sound muted (click to unmute)' : 'Sound on (click to mute)'}
            className="inline-flex h-9 w-9 items-center justify-center border border-[#332522]/15 text-[#332522]/75 transition-colors hover:border-[#332522] hover:text-[#332522] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#332522]"
          >
            {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => handleNav('contact')}
            className={`hidden md:inline-flex items-center justify-center px-5 py-2.5 text-xs tracking-[0.14em] uppercase transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#332522] ${
              currentPage === 'contact'
                ? 'bg-[#B7A184] text-[#332522]'
                : 'bg-[#332522] text-[#F5F0E9] hover:bg-[#493632]'
            }`}
          >
            Book Visit
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 items-center justify-center text-[#332522] md:hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-[#332522]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#332522]/10 bg-[#F5F0E9] px-6 py-6 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
            {NAV_LINKS.map((link) => {
              const isActive = currentPage === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleNav(link.id)}
                  className={`flex items-center justify-between py-3 text-left text-base border-b border-[#332522]/8 cursor-pointer ${
                    isActive ? 'font-medium text-[#332522]' : 'text-[#332522]/75'
                  }`}
                >
                  <span>{link.label}</span>
                  {isActive && <span className="text-xs tracking-wider uppercase text-[#B7A184]">Current</span>}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleNav('contact')}
              className="mt-4 w-full bg-[#332522] px-5 py-3.5 text-center text-xs tracking-[0.16em] uppercase text-[#F5F0E9] cursor-pointer"
            >
              Book Visit
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
