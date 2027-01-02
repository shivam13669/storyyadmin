import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import emailjs from "@emailjs/browser";
import {
  ArrowRight,
  Headphones,
  Phone,
  ShieldCheck,
  Tag,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { CountryCodeSelect } from "@/components/CountryCodeSelect";
import {
  COUNTRY_CODES,
  formatPhoneAsYouType,
  getPhoneValidationError,
  isValidPhoneForCountry,
  type CountryOption,
} from "@/lib/countryCodes";

const SESSION_STORAGE_KEY = "sbf_itinerary_quote_dismissed";
const SCROLL_DELAY_MS = 10_000;
const EMAILJS_SERVICE_ID = "storiesbyfoot";
const EMAILJS_TEMPLATE_ID = "template_57tfwsw";
const EMAILJS_PUBLIC_KEY = "JH95W_X6r4YZ6I_-0";

const INDIA_OPTION =
  COUNTRY_CODES.find((c) => c.code === "IN") || COUNTRY_CODES[0];

const COLLAGE_PHOTOS = {
  lake: "https://cdn.builder.io/api/v1/image/assets%2F76004f6138934696a9d5b53b7a2ec8b1%2Fcb35e2849362485493f50fa8a980c199?format=webp&width=600",
  monastery:
    "https://cdn.builder.io/api/v1/image/assets%2F76004f6138934696a9d5b53b7a2ec8b1%2Fb43a1ae1012c4304b871c14da4052c20?format=webp&width=600",
  rider: "/itinearycard.webp",
};

export function ItineraryQuoteModal() {
  const { pathname } = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [selectedCountry, setSelectedCountry] =
    useState<CountryOption>(INDIA_OPTION);
  const [mobileNumber, setMobileNumber] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isExcludedRoute =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/booking");

  useEffect(() => {
    if (isExcludedRoute || typeof window === "undefined") return;
    if (sessionStorage.getItem(SESSION_STORAGE_KEY) === "1") return;

    let timerId: number | null = null;
    let hasTriggeredScroll = false;

    const handleScroll = () => {
      if (hasTriggeredScroll || window.scrollY <= 40) return;
      hasTriggeredScroll = true;
      window.removeEventListener("scroll", handleScroll);

      timerId = window.setTimeout(() => {
        if (sessionStorage.getItem(SESSION_STORAGE_KEY) !== "1") {
          setIsOpen(true);
        }
      }, SCROLL_DELAY_MS);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [isExcludedRoute]);

  const handleClose = () => {
    try {
      sessionStorage.setItem(SESSION_STORAGE_KEY, "1");
    } catch {
      // Ignore storage failures
    }
    setIsOpen(false);
  };

  const handleCountryChange = (country: CountryOption) => {
    setSelectedCountry(country);
    const digitsOnly = mobileNumber.replace(/\D/g, "");
    if (digitsOnly) {
      const reformatted = formatPhoneAsYouType(digitsOnly, country.code);
      setMobileNumber(reformatted);
      setPhoneError(
        getPhoneValidationError(reformatted, country.code, country.name)
      );
    } else {
      setPhoneError("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    const digitsOnly = mobileNumber.replace(/\D/g, "");

    if (!trimmedName) {
      toast.error("Please enter your full name.");
      return;
    }
    if (!isValidPhoneForCountry(digitsOnly, selectedCountry.code)) {
      const msg =
        getPhoneValidationError(
          mobileNumber,
          selectedCountry.code,
          selectedCountry.name
        ) || `Please enter a valid ${selectedCountry.name} mobile number.`;
      setPhoneError(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      emailjs.init(EMAILJS_PUBLIC_KEY);
      await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
        from_name: trimmedName,
        phone: `${selectedCountry.dial} ${digitsOnly}`,
        country: selectedCountry.name,
        message: `Itinerary & Quote request from popup (${pathname})`,
      });
      toast.success("Thanks! Our travel expert will share your itinerary & quote shortly.");
      handleClose();
    } catch {
      toast.error("Could not submit right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || isExcludedRoute) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="itinerary-quote-title"
    >
      <div className="relative grid w-full max-w-[760px] overflow-hidden rounded-[22px] bg-white font-['Poppins',sans-serif] shadow-[0_28px_60px_-12px_rgba(9,18,44,0.42),0_0_0_1px_rgba(255,255,255,0.14)] md:min-h-[440px] md:grid-cols-[40%_60%]">
        {/* Left Scrapbook Travel Collage Panel (clean white background matching right) */}
        <div className="relative hidden overflow-hidden bg-white md:block">
          {/* Dashed airplane S-curve flight trail + smooth rounded airplane inside same SVG */}
          <svg
            aria-hidden="true"
            viewBox="0 0 130 145"
            className="pointer-events-none absolute right-1 top-4 z-[5] h-36 w-32 text-[#475569]/65"
            fill="none"
          >
            <path
              d="M94,45.5 C64,65.6 50,86 72,100 C94,114 74,130 38,138"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeDasharray="5 6"
              strokeLinecap="round"
            />
            <g transform="translate(105, 38) rotate(56) scale(1.02)">
              <path
                d="M0,-10.5 C1.3,-10.5 2,-8.8 2,-6.5 L2,-2.2 L10.2,2.6 C10.8,3 11,3.7 10.7,4.3 C10.4,4.8 9.8,5 9.1,4.8 L2,2.4 L2,6.8 L5,9 C5.4,9.3 5.5,9.8 5.3,10.3 C5.1,10.7 4.6,10.8 4.1,10.6 L0,9.1 L-4.1,10.6 C-4.6,10.8 -5.1,10.7 -5.3,10.3 C-5.5,9.8 -5.4,9.3 -5,9 L-2,6.8 L-2,2.4 L-9.1,4.8 C-9.8,5 -10.4,4.8 -10.7,4.3 C-11,3.7 -10.8,3 -10.2,2.6 L-2,-2.2 L-2,-6.5 C-2,-8.8 -1.3,-10.5 0,-10.5 Z"
                fill="#1e293b"
              />
            </g>
          </svg>

          {/* Dashed circular arc route trail (uniform circle split by orange pin) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 176 144"
            className="pointer-events-none absolute bottom-5 left-3.5 z-[5] h-36 w-44"
            fill="none"
          >
            {/* Upper circular arc: from behind left edge of 3rd photo down to above pin */}
            <path
              d="M62,14 A54,54 0 0,0 23,70"
              stroke="#475569"
              strokeOpacity="0.6"
              strokeWidth="1.6"
              strokeDasharray="4 4"
              strokeLinecap="round"
            />
            {/* Lower circular arc: exact same radius curving up behind bottom edge of 3rd photo */}
            <path
              d="M40,104 A54,54 0 0,0 124,70"
              stroke="#475569"
              strokeOpacity="0.6"
              strokeWidth="1.6"
              strokeDasharray="4 4"
              strokeLinecap="round"
            />
            <g transform="translate(28, 90) scale(0.84) translate(-28, -90)">
              <path
                d="M28,77 C22,77 17,82 17,88 C17,96 28,106 28,106 C28,106 39,96 39,88 C39,82 34,77 28,77 Z"
                fill="#E9610C"
              />
              <circle cx="28" cy="88" r="4" fill="#ffffff" />
            </g>
          </svg>

          {/* 3 Tilted Polaroid Cards (balanced slightly above center) */}
          <div className="relative z-10 flex h-full w-full -translate-y-2.5 flex-col justify-center px-5 py-6">
            {/* Top-left: Lake photo */}
            <div className="relative ml-2 w-[59%] -rotate-[6deg] rounded-[14px] border-[4px] border-white bg-white shadow-[0_8px_22px_rgba(15,23,42,0.14)]">
              <img
                src={COLLAGE_PHOTOS.lake}
                alt="Himalayan lake journey"
                className="aspect-[4/3] w-full rounded-[10px] object-cover"
              />
            </div>

            {/* Middle-right: Monastery photo */}
            <div className="relative ml-auto mr-1 -mt-5 w-[58%] rotate-[4deg] rounded-[14px] border-[4px] border-white bg-white shadow-[0_10px_24px_rgba(15,23,42,0.15)]">
              <img
                src={COLLAGE_PHOTOS.monastery}
                alt="Mountain monastery route"
                className="aspect-[4/3] w-full rounded-[10px] object-cover"
              />
            </div>

            {/* Bottom-center: Biker road trip photo */}
            <div className="relative ml-10 -mt-5 w-[60%] -rotate-[4deg] rounded-[14px] border-[4px] border-white bg-white shadow-[0_10px_26px_rgba(15,23,42,0.16)]">
              <img
                src={COLLAGE_PHOTOS.rider}
                alt="Bike trip through mountain pass"
                className="aspect-[4/3] w-full rounded-[10px] object-cover object-[center_72%]"
              />
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="relative flex flex-col justify-center px-6 py-8 sm:px-9 sm:py-8">
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="absolute right-4 top-4 flex h-[34px] w-[34px] items-center justify-center rounded-full border border-[#e2e8f0] bg-[#f1f5f9] text-[#334155] transition-colors hover:bg-slate-200"
          >
            <X className="h-[13px] w-[13px]" strokeWidth={2.4} />
          </button>

          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#334155]">
            PLAN YOUR TRIP
          </p>
          <div className="mb-[14px] mt-[8px] h-[2.5px] w-[34px] rounded-full bg-[#E9610C]" />

          <h2
            id="itinerary-quote-title"
            className="text-[26px] font-semibold leading-[1.18] tracking-[-0.02em] text-[#0f172a] sm:text-[30px]"
          >
            Get <span className="text-[#E9610C]">Itinerary &amp; Quote</span>
          </h2>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3">
            <div className="relative flex min-h-[46px] items-center rounded-[12px] border-[1.5px] border-[#e2e8f0] bg-white focus-within:border-[#E9610C]">
              <span className="flex w-[40px] shrink-0 items-center justify-center text-[#64748b]">
                <User className="h-[15px] w-[15px]" />
              </span>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name*"
                required
                className="h-[44px] w-full bg-transparent pr-3 text-[14.5px] font-medium text-[#0f172a] placeholder:text-[#64748b] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center gap-2.5">
                <CountryCodeSelect
                  value={selectedCountry}
                  onChange={handleCountryChange}
                  formatTriggerLabel={(c) => `${c.dial} (${c.code})`}
                  triggerClassName="h-[46px] min-w-[108px] justify-between rounded-[12px] border-[1.5px] border-[#e2e8f0] bg-white px-2.5 text-[12.5px] font-semibold text-[#1e293b]"
                />
                <div
                  className={`relative flex min-h-[46px] flex-1 items-center rounded-[12px] border-[1.5px] bg-white ${
                    phoneError
                      ? "border-red-500 focus-within:border-red-500"
                      : "border-[#e2e8f0] focus-within:border-[#E9610C]"
                  }`}
                >
                  <span className="flex w-[40px] shrink-0 items-center justify-center text-[#64748b]">
                    <Phone className="h-[14px] w-[14px] fill-[#64748b]" />
                  </span>
                  <input
                    type="tel"
                    value={mobileNumber}
                    onChange={(e) => {
                      const formatted = formatPhoneAsYouType(
                        e.target.value,
                        selectedCountry.code,
                        mobileNumber
                      );
                      setMobileNumber(formatted);
                      setPhoneError(
                        formatted.trim()
                          ? getPhoneValidationError(
                              formatted,
                              selectedCountry.code,
                              selectedCountry.name
                            )
                          : ""
                      );
                    }}
                    placeholder="Mobile Number*"
                    required
                    className="h-[44px] w-full bg-transparent pr-3 text-[14.5px] font-medium text-[#0f172a] placeholder:text-[#64748b] focus:outline-none"
                  />
                </div>
              </div>
              {phoneError && (
                <p className="mt-1 text-xs font-medium text-red-500">{phoneError}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-1 flex h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#E9610C] text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#d15408] disabled:opacity-60"
            >
              <span>{isSubmitting ? "Submitting..." : "Submit"}</span>
              {!isSubmitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          {/* Bottom Trust Strip */}
          <div className="mt-[18px] flex items-center justify-between rounded-[14px] border border-[#ffedd5] bg-[#fff7ed] px-[14px] py-[12px]">
            <div className="flex flex-1 items-center justify-center gap-2">
              <ShieldCheck className="h-[19px] w-[19px] shrink-0 text-[#E9610C]" />
              <span className="text-[11.5px] font-semibold leading-[1.25] text-[#1e293b]">
                100%
                <br />
                Trusted
              </span>
            </div>
            <div className="h-[26px] w-px bg-[#fed7aa]" />
            <div className="flex flex-1 items-center justify-center gap-2">
              <Tag className="h-[19px] w-[19px] shrink-0 text-[#E9610C]" />
              <span className="text-[11.5px] font-semibold leading-[1.25] text-[#1e293b]">
                Best Value
                <br />
                Pricing
              </span>
            </div>
            <div className="h-[26px] w-px bg-[#fed7aa]" />
            <div className="flex flex-1 items-center justify-center gap-2">
              <Headphones className="h-[19px] w-[19px] shrink-0 text-[#E9610C]" />
              <span className="text-[11.5px] font-semibold leading-[1.25] text-[#1e293b]">
                24/7
                <br />
                Support
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
