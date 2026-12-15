import { FormEvent, useState } from 'react';
import { Check, ArrowLeft } from 'lucide-react';
import { SavedSignatureDesign } from '../types/naile';
import { ATELIER_LOCATIONS } from '../data/naileData';

interface ContactPageProps {
  attachedDesignSummary: string;
  savedDesigns: SavedSignatureDesign[];
  onClearAttached: () => void;
}

interface FormState {
  fullName: string;
  email: string;
  phone: string;
  atelier: string;
  service: string;
  preferredDate: string;
  selectedSignature: string;
  notes: string;
}

interface FormErrors {
  fullName?: string;
  email?: string;
  atelier?: string;
  service?: string;
  preferredDate?: string;
}

const SERVICES = [
  'Bespoke Signature Set (Full Sculpt & Art)',
  'Minimalist Manicure & Botanical Care',
  'Sculptural Chrome or 3D Relief Edition',
  'Editorial / Campaign Nail Direction',
];

export function ContactPage({
  attachedDesignSummary,
  savedDesigns,
  onClearAttached,
}: ContactPageProps) {
  const [form, setForm] = useState<FormState>({
    fullName: '',
    email: '',
    phone: '',
    atelier: 'paris',
    service: SERVICES[0],
    preferredDate: '',
    selectedSignature: attachedDesignSummary || '',
    notes: '',
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!form.fullName.trim() || form.fullName.trim().length < 2) {
      next.fullName = 'Please enter your full name.';
    }
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(form.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (!form.atelier) {
      next.atelier = 'Please select an atelier location.';
    }
    if (!form.service) {
      next.service = 'Please choose a consultation service.';
    }
    if (!form.preferredDate) {
      next.preferredDate = 'Please select a preferred date.';
    }
    return next;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    const code = `NL-${Math.floor(1000 + Math.random() * 9000)}`;
    setSubmittedRef(code);
    onClearAttached();
  };

  const selectedAtelierObj = ATELIER_LOCATIONS.find((l) => l.id === form.atelier);

  if (submittedRef) {
    return (
      <section className="mx-auto max-w-[920px] px-6 py-16 sm:px-10 lg:py-24">
        <div className="border border-[#332522]/15 bg-[#FAF7F2] p-8 sm:p-12">
          <div className="inline-flex h-10 w-10 items-center justify-center bg-[#332522] text-[#F5F0E9]">
            <Check className="h-5 w-5" />
          </div>
          <p className="mt-6 text-xs tracking-[0.18em] uppercase text-[#332522]/60">
            Request Received · Reference {submittedRef}
          </p>
          <h1 className="mt-2 font-editorial text-4xl text-[#332522]">
            Thank you, {form.fullName}.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#332522]/80">
            Your appointment inquiry for our{' '}
            <strong className="font-medium text-[#332522]">
              {selectedAtelierObj?.city} Atelier
            </strong>{' '}
            has been prepared. Our concierge responds to private requests within 24 hours to confirm artist availability.
          </p>

          <dl className="mt-8 grid grid-cols-1 gap-4 border-y border-[#332522]/12 py-6 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[#332522]/60">Service</dt>
              <dd className="mt-1 font-medium text-[#332522]">{form.service}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#332522]/60">Preferred Date</dt>
              <dd className="mt-1 font-medium tabular-nums text-[#332522]">
                {form.preferredDate}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#332522]/60">Confirmation Email</dt>
              <dd className="mt-1 font-medium text-[#332522]">{form.email}</dd>
            </div>
            {form.selectedSignature && (
              <div>
                <dt className="text-xs text-[#332522]/60">Attached Signature</dt>
                <dd className="mt-1 font-medium text-[#332522]">
                  {form.selectedSignature}
                </dd>
              </div>
            )}
          </dl>

          <button
            type="button"
            onClick={() => {
              setSubmittedRef(null);
              setForm({
                fullName: '',
                email: '',
                phone: '',
                atelier: 'paris',
                service: SERVICES[0],
                preferredDate: '',
                selectedSignature: '',
                notes: '',
              });
            }}
            className="mt-8 inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#332522] underline underline-offset-4 decoration-[#B7A184] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Submit Another Inquiry</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-[1320px] px-6 py-12 sm:px-10 lg:py-20">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
        {/* Left Atelier Directory */}
        <div className="lg:col-span-5">
          <p className="text-xs tracking-[0.2em] uppercase text-[#332522]/65">
            Concierge &amp; Appointments
          </p>
          <h1 className="mt-3 font-editorial text-4xl font-normal text-[#332522] sm:text-5xl">
            Request an Atelier Visit
          </h1>
          <p className="mt-5 text-sm leading-relaxed text-[#332522]/80 sm:text-base">
            All consultations are conducted by private request to preserve stillness inside each salon. Share your preferred atelier, date, and optional Signature study below.
          </p>

          <div className="mt-10 space-y-6 border-t border-[#332522]/12 pt-8">
            {ATELIER_LOCATIONS.map((loc) => (
              <div key={loc.id} className="border-b border-[#332522]/10 pb-5">
                <div className="flex items-baseline justify-between">
                  <h2 className="font-editorial text-2xl text-[#332522]">
                    {loc.city}
                  </h2>
                  <span className="text-xs text-[#332522]/65 tabular-nums">
                    {loc.phone}
                  </span>
                </div>
                <p className="mt-1 text-sm text-[#332522]/80">{loc.address}</p>
                <p className="mt-1 text-xs text-[#332522]/60">{loc.hours}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right Validated Request Form */}
        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="border border-[#332522]/12 bg-[#FAF7F2] p-6 sm:p-10 space-y-6"
          >
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-name"
                  className="block text-xs tracking-[0.14em] uppercase text-[#332522]/75"
                >
                  Full Name *
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={form.fullName}
                  onChange={(e) => {
                    setForm({ ...form, fullName: e.target.value });
                    if (errors.fullName) setErrors({ ...errors, fullName: undefined });
                  }}
                  aria-invalid={Boolean(errors.fullName)}
                  placeholder="Camille Laurent"
                  className="mt-2 w-full border border-[#332522]/20 bg-[#F5F0E9] px-4 py-3 text-sm text-[#332522] placeholder:text-[#332522]/40 focus:border-[#332522] focus:outline-none"
                />
                {errors.fullName && (
                  <p className="mt-1.5 text-xs text-[#7D2E2E]" role="alert">
                    {errors.fullName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="block text-xs tracking-[0.14em] uppercase text-[#332522]/75"
                >
                  Email Address *
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => {
                    setForm({ ...form, email: e.target.value });
                    if (errors.email) setErrors({ ...errors, email: undefined });
                  }}
                  aria-invalid={Boolean(errors.email)}
                  placeholder="camille@domain.com"
                  className="mt-2 w-full border border-[#332522]/20 bg-[#F5F0E9] px-4 py-3 text-sm text-[#332522] placeholder:text-[#332522]/40 focus:border-[#332522] focus:outline-none"
                />
                {errors.email && (
                  <p className="mt-1.5 text-xs text-[#7D2E2E]" role="alert">
                    {errors.email}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-atelier"
                  className="block text-xs tracking-[0.14em] uppercase text-[#332522]/75"
                >
                  Preferred Atelier *
                </label>
                <select
                  id="contact-atelier"
                  value={form.atelier}
                  onChange={(e) => setForm({ ...form, atelier: e.target.value })}
                  className="mt-2 w-full border border-[#332522]/20 bg-[#F5F0E9] px-4 py-3 text-sm text-[#332522] focus:border-[#332522] focus:outline-none"
                >
                  {ATELIER_LOCATIONS.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.city} — {loc.district}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="contact-date"
                  className="block text-xs tracking-[0.14em] uppercase text-[#332522]/75"
                >
                  Preferred Date *
                </label>
                <input
                  id="contact-date"
                  type="date"
                  value={form.preferredDate}
                  onChange={(e) => {
                    setForm({ ...form, preferredDate: e.target.value });
                    if (errors.preferredDate)
                      setErrors({ ...errors, preferredDate: undefined });
                  }}
                  aria-invalid={Boolean(errors.preferredDate)}
                  className="mt-2 w-full border border-[#332522]/20 bg-[#F5F0E9] px-4 py-3 text-sm tabular-nums text-[#332522] focus:border-[#332522] focus:outline-none"
                />
                {errors.preferredDate && (
                  <p className="mt-1.5 text-xs text-[#7D2E2E]" role="alert">
                    {errors.preferredDate}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="contact-service"
                className="block text-xs tracking-[0.14em] uppercase text-[#332522]/75"
              >
                Consultation Service *
              </label>
              <select
                id="contact-service"
                value={form.service}
                onChange={(e) => setForm({ ...form, service: e.target.value })}
                className="mt-2 w-full border border-[#332522]/20 bg-[#F5F0E9] px-4 py-3 text-sm text-[#332522] focus:border-[#332522] focus:outline-none"
              >
                {SERVICES.map((svc) => (
                  <option key={svc} value={svc}>
                    {svc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="contact-signature"
                className="block text-xs tracking-[0.14em] uppercase text-[#332522]/75"
              >
                Attach Signature Specification (Optional)
              </label>
              <input
                id="contact-signature"
                type="text"
                value={form.selectedSignature}
                onChange={(e) =>
                  setForm({ ...form, selectedSignature: e.target.value })
                }
                placeholder="e.g. Medium Almond · Nude · Glazed · Minimal French Tips"
                className="mt-2 w-full border border-[#332522]/20 bg-[#F5F0E9] px-4 py-3 text-sm text-[#332522] placeholder:text-[#332522]/40 focus:border-[#332522] focus:outline-none"
              />
              {savedDesigns.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {savedDesigns.slice(0, 3).map((d) => {
                    const summary = `${d.name} (${d.config.length} ${d.config.shape}, ${d.config.finish})`;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() =>
                          setForm({ ...form, selectedSignature: summary })
                        }
                        className="border border-[#332522]/20 bg-[#F5F0E9] px-3 py-1 text-xs text-[#332522]/80 hover:border-[#332522] cursor-pointer"
                      >
                        Use “{d.name}”
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="contact-notes"
                className="block text-xs tracking-[0.14em] uppercase text-[#332522]/75"
              >
                Notes &amp; Nail Preferences
              </label>
              <textarea
                id="contact-notes"
                rows={4}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Share upcoming occasions, preferred time of day, or natural nail considerations."
                className="mt-2 w-full border border-[#332522]/20 bg-[#F5F0E9] px-4 py-3 text-sm text-[#332522] placeholder:text-[#332522]/40 focus:border-[#332522] focus:outline-none"
              />
            </div>

            <div className="flex flex-col items-start justify-between gap-4 border-t border-[#332522]/10 pt-5 sm:flex-row sm:items-center">
              <p className="text-xs text-[#332522]/60">
                Inquiry only · No payment required until consultation.
              </p>
              <button
                type="submit"
                className="w-full sm:w-auto bg-[#332522] px-8 py-3.5 text-xs tracking-[0.18em] uppercase text-[#F5F0E9] transition-colors hover:bg-[#493632] cursor-pointer whitespace-nowrap"
              >
                Send Appointment Request
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
