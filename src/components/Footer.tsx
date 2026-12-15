import { PageRoute } from '../types/naile';
import { ATELIER_LOCATIONS } from '../data/naileData';

interface FooterProps {
  onNavigate: (page: PageRoute) => void;
  onReplayIntro: () => void;
  onOpenAdmin: () => void;
}

export function Footer({ onNavigate, onReplayIntro, onOpenAdmin }: FooterProps) {
  return (
    <footer className="border-t border-oak surface-travertine text-[#332522]">
      <div className="mx-auto max-w-[1320px] px-6 py-16 sm:px-10 lg:py-20">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Maison Statement */}
          <div className="lg:col-span-5">
            <span className="font-editorial text-3xl tracking-[0.18em] text-[#332522]">
              NAILÉ
            </span>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#332522]/75">
              The Art of Nails. A contemporary luxury beauty house dedicated to sculptural form, quiet precision, and bespoke nail expression.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={onReplayIntro}
                className="text-xs tracking-[0.14em] uppercase text-[#332522]/75 underline underline-offset-4 decoration-[#332522]/30 transition-colors hover:text-[#332522] hover:decoration-[#332522] cursor-pointer"
              >
                Replay Opening Film
              </button>
              <span className="h-3 w-px bg-[#332522]/20" aria-hidden="true" />
              <button
                type="button"
                onClick={onOpenAdmin}
                className="text-xs tracking-[0.14em] uppercase text-[#332522]/75 underline underline-offset-4 decoration-[#B7A184] transition-colors hover:text-[#332522] hover:decoration-[#332522] cursor-pointer"
              >
                Atelier Admin
              </button>
            </div>
          </div>

          {/* Navigation */}
          <div className="lg:col-span-3">
            <h3 className="font-sans text-xs font-medium tracking-[0.16em] uppercase text-[#332522]/60">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="text-[#332522]/85 transition-colors hover:text-[#332522] cursor-pointer"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('gallery')}
                  className="text-[#332522]/85 transition-colors hover:text-[#332522] cursor-pointer"
                >
                  Nail Art Gallery
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('signature')}
                  className="text-[#332522]/85 transition-colors hover:text-[#332522] cursor-pointer"
                >
                  Create Your Signature
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="text-[#332522]/85 transition-colors hover:text-[#332522] cursor-pointer"
                >
                  About NAILÉ
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="text-[#332522]/85 transition-colors hover:text-[#332522] cursor-pointer"
                >
                  Appointment Request
                </button>
              </li>
            </ul>
          </div>

          {/* Ateliers */}
          <div className="lg:col-span-4">
            <h3 className="font-sans text-xs font-medium tracking-[0.16em] uppercase text-[#332522]/60">
              Ateliers
            </h3>
            <div className="mt-4 space-y-4 text-sm">
              {ATELIER_LOCATIONS.map((loc) => (
                <div key={loc.id} className="flex flex-col">
                  <span className="font-medium text-[#332522]">{loc.city}</span>
                  <span className="text-[#332522]/70">{loc.address}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-[#332522]/10 pt-8 text-xs text-[#332522]/60 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} NAILÉ Maison de Beauté. Concept Portfolio Edition.</span>
          <span>Paris · Milan · Tokyo</span>
        </div>
      </div>
    </footer>
  );
}
