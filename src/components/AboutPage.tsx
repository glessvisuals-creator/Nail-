import { ArrowRight } from 'lucide-react';
import { PageRoute } from '../types/naile';
import { ATELIER_LOCATIONS, CAMPAIGN_IMAGES } from '../data/naileData';
import { EditorialImage } from './EditorialImage';

interface AboutPageProps {
  onNavigate: (page: PageRoute) => void;
}

export function AboutPage({ onNavigate }: AboutPageProps) {
  return (
    <div className="mx-auto max-w-[1320px] px-6 py-12 sm:px-10 lg:py-20">
      {/* Editorial Intro */}
      <div className="grid grid-cols-1 items-end gap-10 border-b border-[#332522]/12 pb-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="text-xs tracking-[0.2em] uppercase text-[#332522]/65">
            About the Maison
          </p>
          <h1 className="mt-4 font-editorial text-4xl font-normal leading-tight text-[#332522] sm:text-5xl lg:text-6xl">
            Quiet sculpture for the modern hand.
          </h1>
        </div>
        <div className="lg:col-span-5">
          <p className="text-sm leading-relaxed text-[#332522]/80 sm:text-base">
            Born between Paris and Milan, NAILÉ elevates nail artistry into an architectural beauty discipline—rooted in material restraint, anatomical harmony, and editorial sensibility.
          </p>
        </div>
      </div>

      {/* Wide Atelier Feature */}
      <div className="mt-12 grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <EditorialImage
            src={CAMPAIGN_IMAGES.atelierStill}
            alt="NAILÉ sunlit atelier room with travertine plinths and amber botanical glass vessels"
            aspectClassName="aspect-[16/10]"
            fallbackTitle="NAILÉ Flagship Atelier"
          />
        </div>
        <div className="flex flex-col justify-between border border-[#332522]/12 bg-[#FAF7F2] p-8 lg:col-span-4">
          <div>
            <p className="text-xs tracking-[0.18em] uppercase text-[#332522]/60">
              Our Discipline
            </p>
            <h2 className="mt-4 font-editorial text-3xl text-[#332522]">
              Craft over excess.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#332522]/80">
              Every appointment begins with bare-nail assessment and cuticle restoration. We use breathable HEMA-free botanical gels and hand-blended mineral pigments designed to move seamlessly with your wardrobe.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('signature')}
            className="mt-8 inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#332522] underline underline-offset-4 decoration-[#B7A184] hover:decoration-[#332522] cursor-pointer self-start"
          >
            <span>Explore Signature Studio</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Three Pillars */}
      <div className="mt-20 grid grid-cols-1 gap-8 border-t border-[#332522]/12 pt-14 md:grid-cols-3">
        <div>
          <p className="text-xs tabular-nums text-[#332522]/55">01</p>
          <h3 className="mt-2 font-editorial text-2xl text-[#332522]">
            Anatomical Proportion
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-[#332522]/75">
            Each silhouette—from softened square to elongated almond—is shaped specifically to complement finger length, knuckle line, and natural nail curvature.
          </p>
        </div>

        <div>
          <p className="text-xs tabular-nums text-[#332522]/55">02</p>
          <h3 className="mt-2 font-editorial text-2xl text-[#332522]">
            Curated Formulation
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-[#332522]/75">
            Our custom shades are formulated without harsh solvents, balancing long-wearing structural resilience with botanical nourishment for the nail plate.
          </p>
        </div>

        <div>
          <p className="text-xs tabular-nums text-[#332522]/55">03</p>
          <h3 className="mt-2 font-editorial text-2xl text-[#332522]">
            Private Salon Calm
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-[#332522]/75">
            Designed like a contemporary gallery rather than a busy salon, each seat offers acoustic stillness, natural daylight, and unhurried one-on-one artistry.
          </p>
        </div>
      </div>

      {/* Flagship Ateliers */}
      <div className="mt-20 border-t border-[#332522]/12 pt-14">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#332522]/60">
              Global Houses
            </p>
            <h2 className="mt-2 font-editorial text-3xl text-[#332522] sm:text-4xl">
              Our Ateliers
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="bg-[#332522] px-6 py-3 text-xs tracking-[0.16em] uppercase text-[#F5F0E9] transition-colors hover:bg-[#493632] whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            Request Appointment
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {ATELIER_LOCATIONS.map((loc) => (
            <div
              key={loc.id}
              className="border border-[#332522]/12 bg-[#FAF7F2] p-6 flex flex-col justify-between"
            >
              <div>
                <h3 className="font-editorial text-3xl text-[#332522]">
                  {loc.city}
                </h3>
                <p className="mt-1 text-xs tracking-wide text-[#332522]/65">
                  {loc.district}
                </p>
                <p className="mt-5 text-sm text-[#332522]/85">{loc.address}</p>
                <p className="mt-1 text-xs text-[#332522]/65">{loc.hours}</p>
              </div>
              <p className="mt-6 border-t border-[#332522]/10 pt-4 text-xs text-[#332522]/75">
                {loc.specialty}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
