import {
  Mail as MailIcon,
  Phone as PhoneIcon,
  Search,
  ChevronDown,
  ChevronRight,
  MapPin,
  Clock,
  Send,
  Globe,
  MessageSquare,
  LifeBuoy,
} from "lucide-react";
import emailjs from "@emailjs/browser";
import { Link } from "react-router-dom";
import WhatsAppIcon from "./icons/WhatsAppIcon";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { Popover, PopoverTrigger, PopoverContent } from "./ui/popover";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "./ui/accordion";
import { useToast } from "@/hooks/use-toast";
import { FormEvent, useState, useEffect } from "react";

// EmailJS Credentials
const EMAILJS_SERVICE_ID = "storiesbyfoot";
const EMAILJS_TEMPLATE_ID = "template_57tfwsw";
const EMAILJS_PUBLIC_KEY = "JH95W_X6r4YZ6I_-0";

const COUNTRIES = [
  { code: "IN", name: "India", dial: "+91" },
  { code: "US", name: "United States", dial: "+1" },
  { code: "GB", name: "United Kingdom", dial: "+44" },
  { code: "CA", name: "Canada", dial: "+1" },
  { code: "AU", name: "Australia", dial: "+61" },
  { code: "DE", name: "Germany", dial: "+49" },
  { code: "FR", name: "France", dial: "+33" },
  { code: "IT", name: "Italy", dial: "+39" },
  { code: "ES", name: "Spain", dial: "+34" },
  { code: "JP", name: "Japan", dial: "+81" },
  { code: "CN", name: "China", dial: "+86" },
  { code: "SG", name: "Singapore", dial: "+65" },
  { code: "MY", name: "Malaysia", dial: "+60" },
  { code: "TH", name: "Thailand", dial: "+66" },
  { code: "PH", name: "Philippines", dial: "+63" },
  { code: "ID", name: "Indonesia", dial: "+62" },
  { code: "BD", name: "Bangladesh", dial: "+880" },
  { code: "PK", name: "Pakistan", dial: "+92" },
  { code: "SL", name: "Sri Lanka", dial: "+94" },
  { code: "NP", name: "Nepal", dial: "+977" },
];

const CONTACT_FAQS = [
  {
    id: "faq-1",
    question: "What destinations do you offer?",
    answer:
      "We offer curated adventures across India and international destinations including Ladakh, Northeast India, Rajasthan, Kerala, and more. Each itinerary is customizable based on your preferences and interests.",
  },
  {
    id: "faq-2",
    question: "How do I book a tour?",
    answer:
      "You can fill out our contact form, call us, or chat on WhatsApp. Our team will then provide personalized recommendations and assist with the entire booking process from start to finish.",
  },
  {
    id: "faq-3",
    question: "What's included in the tour package?",
    answer:
      "Most packages include accommodation, meals, guided tours, and transportation within the destination. Specific inclusions vary by package. We'll provide a detailed breakdown when discussing your itinerary.",
  },
  {
    id: "faq-4",
    question: "Can I customize my itinerary?",
    answer:
      "Absolutely! We specialize in custom itineraries. Whether you want to add activities, change destinations, or adjust dates, our experts will work with you to create your perfect journey.",
  },
  {
    id: "faq-5",
    question: "What is your cancellation policy?",
    answer:
      "Our cancellation policy is flexible and depends on the specific package and booking timeframe. Please contact us for detailed information about cancellation terms and refund policies.",
  },
  {
    id: "faq-6",
    question: "How far in advance should I book?",
    answer:
      "We recommend booking at least 30-45 days in advance to ensure the best availability and pricing. However, we also accommodate last-minute bookings based on availability.",
  },
];

const Contact = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState(COUNTRIES[0]);
  const [countrySearch, setCountrySearch] = useState("");
  const [openCountryPopover, setOpenCountryPopover] = useState(false);
  const [showThankYou, setShowThankYou] = useState(false);

  // Initialize EmailJS
  useEffect(() => {
    emailjs.init(EMAILJS_PUBLIC_KEY);
  }, []);

  const filteredCountries = COUNTRIES.filter(
    (country) =>
      country.name.toLowerCase().includes(countrySearch.toLowerCase()) ||
      country.dial.includes(countrySearch) ||
      country.code.toLowerCase().includes(countrySearch.toLowerCase())
  );

  const handleCountrySelect = (country: (typeof COUNTRIES)[0]) => {
    setSelectedCountry(country);
    setOpenCountryPopover(false);
    setCountrySearch("");
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get("name") || "");
    const email = String(formData.get("email") || "");
    const phone = String(formData.get("phone") || "");
    const message = String(formData.get("message") || "");

    if (!name || !email || !phone || !message) {
      toast({
        title: "Error",
        description: "Please fill in all fields",
      });
      return;
    }

    setLoading(true);

    const fullPhoneNumber = selectedCountry.dial + phone;

    const contactData = {
      fullName: name,
      email: email,
      phone: fullPhoneNumber,
      message: message,
    };

    try {
      await emailjs.send(
        EMAILJS_SERVICE_ID,
        EMAILJS_TEMPLATE_ID,
        contactData
      );

      setShowThankYou(true);
      form.reset();
      setSelectedCountry(COUNTRIES[0]);
    } catch (error) {
      console.error("Error sending message:", error);
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col">
      {/* Hero Banner with soft warm orange shade */}
      <section
        className="relative pt-[114px] pb-[148px] sm:pt-[124px] sm:pb-[168px]"
        style={{
          backgroundColor: "#DF8255",
        }}
      >
        {/* Subtle Himalayan ridge & travel trail backdrop */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 426"
            preserveAspectRatio="none"
            className="h-full w-full"
          >
            {/* Distant mountain silhouette */}
            <path
              d="M0,426 L0,255 L140,190 L270,230 L430,140 L580,210 L740,120 L910,200 L1060,130 L1220,195 L1350,150 L1440,190 L1440,426 Z"
              fill="#FFFFFF"
              fillOpacity="0.06"
            />
            {/* Closer mountain ridge */}
            <path
              d="M0,426 L0,310 L180,250 L330,290 L510,205 L680,270 L850,190 L1020,260 L1190,200 L1330,250 L1440,220 L1440,426 Z"
              fill="#FFFFFF"
              fillOpacity="0.09"
            />
            {/* Subtle dashed expedition route */}
            <path
              d="M-40,145 Q260,65 560,125 T1160,100 T1480,135"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.22"
              strokeWidth="1.5"
              strokeDasharray="6 8"
            />
            {/* Waypoint dots */}
            <circle cx="255" cy="96" r="3" fill="#FFFFFF" fillOpacity="0.3" />
            <circle cx="740" cy="120" r="3.5" fill="#FFFFFF" fillOpacity="0.3" />
            <circle cx="1165" cy="101" r="3" fill="#FFFFFF" fillOpacity="0.3" />
          </svg>
        </div>

        <div className="relative z-20 mx-auto max-w-[1128px] px-4 text-center sm:px-6 lg:px-0">
          <h1 className="text-[28px] font-bold leading-[1.15] text-white drop-shadow-[0_4px_4px_rgba(0,0,0,0.06)] sm:text-[40px] sm:leading-[44px]">
            Get in Touch With Us
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-[15px] font-normal leading-relaxed text-white/90 sm:text-[17px]">
            Our travel experts are ready to craft your perfect Himalayan or
            custom adventure. Reach out with any questions.
          </p>
        </div>

        {/* Gentle convex arch transitioning into #fbf0e9 */}
        <div className="pointer-events-none absolute inset-x-0 -bottom-px overflow-hidden leading-none">
          <svg
            viewBox="0 0 1440 32"
            preserveAspectRatio="none"
            className="h-[24px] w-full sm:h-[28px]"
          >
            <path
              d="M0,32 C360,0 1080,0 1440,32 L1440,32 L0,32 Z"
              fill="#fbf0e9"
            />
          </svg>
        </div>
      </section>

      {/* Overlapping Main Content Grid */}
      <section
        className="relative z-10 mx-auto -mt-[96px] w-full max-w-[1128px] px-4 sm:-mt-[104px] sm:px-6 lg:px-0"
        style={{
          background: "linear-gradient(180deg, transparent 0, #fbf0e9 140px)",
        }}
      >
        <div className="grid grid-cols-1 items-start gap-[24px] lg:grid-cols-12">
          {/* Left: Send a Message Form Card (matching SubmitTicketCard style) */}
          <div className="rounded-[24px] border-[0.5px] border-[#e8e8eb] bg-white p-[24px] sm:p-[28px] lg:col-span-7">
            <div>
              <h2 className="text-[24px] font-bold leading-[32px] text-[#202020]">
                Send Us a Message
              </h2>
              <p className="mt-1 text-[14px] font-medium leading-[20px] text-[#89898b]">
                Please fill out the form below to get personalized trip recommendations within 24 hours.
              </p>
            </div>

            <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-[20px]">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="name"
                    className="mb-2 flex items-center gap-1 text-[14px] font-semibold text-[#202020]"
                  >
                    <span>Full name</span>
                    <span className="font-bold text-[#ff4d00]">*</span>
                  </label>
                  <Input
                    id="name"
                    name="name"
                    placeholder="Enter your full name"
                    required
                    className="h-[48px] rounded-[8px] border-[1.5px] border-[#e8e8eb] bg-white px-[12px] text-[14px] text-[#202020] placeholder:text-[#89898b] focus-visible:border-[#f36812] focus-visible:ring-0 focus-visible:ring-offset-0"
                  />
                </div>
                <div>
                  <label
                    htmlFor="email"
                    className="mb-2 flex items-center gap-1 text-[14px] font-semibold text-[#202020]"
                  >
                    <span>Email address</span>
                    <span className="font-bold text-[#ff4d00]">*</span>
                  </label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="john@example.com"
                    required
                    className="h-[48px] rounded-[8px] border-[1.5px] border-[#e8e8eb] bg-white px-[12px] text-[14px] text-[#202020] placeholder:text-[#89898b] focus-visible:border-[#f36812] focus-visible:ring-0 focus-visible:ring-offset-0"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="phone"
                  className="mb-2 flex items-center gap-1 text-[14px] font-semibold text-[#202020]"
                >
                  <span>Phone number</span>
                  <span className="font-bold text-[#ff4d00]">*</span>
                </label>
                <div className="flex gap-2.5">
                  <Popover
                    open={openCountryPopover}
                    onOpenChange={(open) => {
                      setOpenCountryPopover(open);
                      if (!open) setCountrySearch("");
                    }}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className={`flex h-[48px] w-[100px] items-center justify-between rounded-[8px] border-[1.5px] bg-white px-[12px] text-[#202020] hover:bg-white hover:text-[#202020] ${
                          openCountryPopover ? "border-[#f36812]" : "border-[#e8e8eb]"
                        }`}
                      >
                        <span className="text-[14px] font-medium">
                          {selectedCountry.dial}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 text-[#202020] transition-transform duration-150 ${
                            openCountryPopover ? "rotate-180" : ""
                          }`}
                        />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent
                      className="w-56 rounded-[12px] border border-[#e8e8eb] bg-white p-0 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
                      align="start"
                    >
                      <div className="p-2">
                        <div className="relative mb-2">
                          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#89898b]" />
                          <input
                            type="text"
                            placeholder="Search country..."
                            value={countrySearch}
                            onChange={(e) => setCountrySearch(e.target.value)}
                            className="w-full rounded-[8px] border border-[#e8e8eb] bg-white py-2 pl-9 pr-3 text-sm text-[#202020] placeholder:text-[#89898b] focus:border-[#f36812] focus:outline-none"
                            autoFocus
                          />
                        </div>
                        <div className="max-h-60 overflow-y-auto scrollbar-hide">
                          {filteredCountries.map((country) => (
                            <button
                              key={country.code}
                              type="button"
                              onClick={() => handleCountrySelect(country)}
                              className="group flex w-full items-center justify-between rounded-[8px] px-3 py-2 text-left text-sm font-medium text-[#202020] transition-colors hover:bg-[#fbf0e9]"
                            >
                              <span>{country.name}</span>
                              <span className="text-[#89898b] group-hover:text-[#e9610c]">
                                {country.dial}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    placeholder="9876543210"
                    className="h-[48px] flex-1 rounded-[8px] border-[1.5px] border-[#e8e8eb] bg-white px-[12px] text-[14px] text-[#202020] placeholder:text-[#89898b] focus-visible:border-[#f36812] focus-visible:ring-0 focus-visible:ring-offset-0"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="message"
                  className="mb-2 flex items-center gap-1 text-[14px] font-semibold text-[#202020]"
                >
                  <span>Message</span>
                  <span className="font-bold text-[#ff4d00]">*</span>
                </label>
                <Textarea
                  id="message"
                  name="message"
                  placeholder="Tell us about the dream adventure you're planning"
                  required
                  className="min-h-[140px] w-full resize-y rounded-[8px] border-[1.5px] border-[#e8e8eb] bg-white px-[14px] py-[12px] text-[14px] font-normal text-[#202020] placeholder:text-[#89898b] focus-visible:border-[#f36812] focus-visible:ring-0 focus-visible:ring-offset-0"
                />
              </div>

              <div>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-[40px] items-center justify-center gap-2 rounded-[12px] bg-[#f36812] px-[20px] py-[8px] text-[14px] font-semibold leading-[20px] text-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] transition hover:bg-[#e9610c] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <span>Send Message</span>
                      <Send className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Right: Contact Info + Base Camp Cards */}
          <div className="flex flex-col gap-[24px] lg:col-span-5">
            {/* Talk to Our Experts Card */}
            <div className="rounded-[24px] border-[0.5px] border-[#e8e8eb] bg-white p-[24px] transition-shadow hover:shadow-[0_4px_12px_#0000001a]">
              <h2 className="text-[18px] font-bold leading-[26px] text-[#202020]">
                Talk to Our Experts
              </h2>
              <p className="mt-1 text-[13px] font-medium leading-[20px] text-[#68686A]">
                Direct channels for booking enquiries, custom itineraries &amp;
                trip support.
              </p>

              <div className="my-4 border-t border-[#f2f2f2]" />

              <div className="flex flex-col gap-3">
                {/* WhatsApp */}
                <a
                  href="https://wa.me/916205129118"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-3.5 rounded-[14px] border border-[#f2f2f2] bg-[#fcfbfa] p-3.5 transition hover:border-[#E9610C]/30 hover:bg-[#FFF5EE]"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#ecfdf3] text-[#16a34a] transition group-hover:bg-[#16a34a] group-hover:text-white">
                    <WhatsAppIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#68686A]">
                      WhatsApp
                    </p>
                    <p className="text-[14px] font-semibold text-[#202020] group-hover:text-[#E9610C]">
                      Chat with us now
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#8E8E93] transition group-hover:translate-x-0.5 group-hover:text-[#E9610C]" />
                </a>

                {/* Call Us */}
                <div className="flex items-start gap-3.5 rounded-[14px] border border-[#f2f2f2] bg-[#fcfbfa] p-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#FFF5EE] text-[#E9610C]">
                    <PhoneIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#68686A]">
                      Call Us
                    </p>
                    <div className="mt-0.5 space-y-0.5">
                      <a
                        href="tel:+916205129118"
                        className="block text-[14px] font-semibold text-[#202020] transition hover:text-[#E9610C]"
                      >
                        +91 62051 29118
                      </a>
                      <a
                        href="tel:+916283620764"
                        className="block text-[14px] font-semibold text-[#202020] transition hover:text-[#E9610C]"
                      >
                        +91 62836 20764
                      </a>
                    </div>
                  </div>
                </div>

                {/* Email */}
                <div className="flex items-start gap-3.5 rounded-[14px] border border-[#f2f2f2] bg-[#fcfbfa] p-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#eff6ff] text-[#2563eb]">
                    <MailIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#68686A]">
                      Email
                    </p>
                    <div className="mt-0.5 space-y-0.5">
                      <a
                        href="mailto:contact@storiesbyfoot.com"
                        className="block truncate text-[14px] font-semibold text-[#202020] transition hover:text-[#E9610C]"
                      >
                        contact@storiesbyfoot.com
                      </a>
                      <a
                        href="mailto:storiesbyfoot@gmail.com"
                        className="block truncate text-[14px] font-semibold text-[#202020] transition hover:text-[#E9610C]"
                      >
                        storiesbyfoot@gmail.com
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="my-4 border-t border-[#f2f2f2]" />

              {/* Extra Info Row */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#FFF5EE] text-[#E9610C]">
                    <Clock className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[13px] font-semibold text-[#202020]">
                      Available
                    </p>
                    <p className="text-[12px] text-[#68686A]">24×7</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#FFF5EE] text-[#E9610C]">
                    <Globe className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[13px] font-semibold text-[#202020]">
                      Global Support
                    </p>
                    <p className="text-[12px] text-[#68686A]">
                      Multilingual help
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Our Base Camp / Office Card */}
            <div className="rounded-[24px] border-[0.5px] border-[#e8e8eb] bg-white p-[24px] transition-shadow hover:shadow-[0_4px_12px_#0000001a]">
              <div className="flex items-center gap-2.5">
                <MapPin className="h-5 w-5 shrink-0 text-[#E9610C]" />
                <h2 className="text-[16px] font-bold leading-[24px] text-[#202020]">
                  Our Base Camp — Main Office
                </h2>
              </div>

              <div className="my-3.5 border-t border-[#f2f2f2]" />

              <p className="text-[14px] font-medium leading-[22px] text-[#202020]">
                91, GK Crystal Home, KL Highway,
                <br />
                SAS Nagar, Punjab - 140307, India
              </p>
              <p className="mt-2 text-[13px] text-[#68686A]">
                Drop by for a coffee and let&apos;s talk about your next
                destination.
              </p>
            </div>
          </div>
        </div>

        {/* FAQ Card */}
        <div className="mt-[24px] rounded-[24px] border-[0.5px] border-[#e8e8eb] bg-white p-[24px] sm:p-[32px]">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-[20px] font-bold leading-[28px] text-[#202020] sm:text-[24px] sm:leading-[32px]">
                Frequently Asked Questions
              </h2>
              <p className="mt-1 text-[14px] font-medium text-[#68686A]">
                Quick answers to common questions about our tours and booking
                process.
              </p>
            </div>
            <Link
              to="/support"
              className="inline-flex w-fit items-center gap-1.5 text-[14px] font-semibold text-[#E9610C] transition hover:underline"
            >
              <span>Browse all help topics</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="my-5 border-t border-[#f2f2f2]" />

          <Accordion type="single" collapsible className="grid gap-3 md:grid-cols-2">
            {CONTACT_FAQS.map((faq) => (
              <AccordionItem
                key={faq.id}
                value={faq.id}
                className="rounded-[14px] border border-[#e8e8eb] bg-[#fcfbfa] px-4 transition hover:border-[#E9610C]/40"
              >
                <AccordionTrigger className="py-4 text-left text-[14px] font-semibold text-[#202020] hover:text-[#E9610C] hover:no-underline">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="pb-4 text-[13.5px] leading-[22px] text-[#68686A]">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>

        {/* Bottom Support CTA Card (matches Support page's bottom card) */}
        <div className="mt-[24px] rounded-[24px] border-[0.5px] border-[#e8e8eb] bg-white p-[20px] py-8 text-center">
          <h2 className="text-[22px] font-bold leading-[30px] text-[#202020] sm:text-[24px] sm:leading-[32px]">
            Need help with an existing booking?
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-[14px] font-medium leading-[20px] text-[#68686A]">
            Explore our Help Center for permits, packing lists, refund policies,
            or raise a support ticket directly.
          </p>
          <div className="mt-5 flex flex-col items-center justify-center gap-[12px] sm:flex-row">
            <Link
              to="/support"
              className="inline-flex h-[40px] w-full items-center justify-center gap-[8px] rounded-[12px] bg-[#F36812] px-[20px] text-[14px] font-semibold text-white transition hover:bg-[#E9610C] sm:w-auto"
            >
              <LifeBuoy className="h-4 w-4" />
              Visit Help Center
            </Link>
            <a
              href="https://wa.me/916205129118"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-[40px] w-full items-center justify-center gap-[8px] rounded-[12px] border-[1.5px] border-[#F36812] bg-transparent px-[20px] text-[14px] font-semibold text-[#E9610C] transition hover:bg-[#FFF5EE] sm:w-auto"
            >
              <WhatsAppIcon className="h-4 w-4" />
              Chat on WhatsApp
            </a>
          </div>
        </div>
      </section>

      {/* Thank You Modal */}
      <Dialog open={showThankYou} onOpenChange={setShowThankYou}>
        <DialogContent className="max-w-md overflow-hidden rounded-[24px] border border-[#e8e8eb] bg-white p-0 shadow-[0_12px_36px_rgba(0,0,0,0.14)]">
          <DialogTitle className="sr-only">
            Message Sent Successfully
          </DialogTitle>
          <div
            className="relative flex h-36 items-center justify-center"
            style={{
              background:
                "linear-gradient(105deg, #E87838 0%, #DF8255 52%, #C49B98 100%)",
            }}
          >
            <div className="flex h-20 w-20 translate-y-9 items-center justify-center rounded-full border border-[#e8e8eb] bg-white shadow-lg">
              <Send className="h-9 w-9 text-[#E9610C]" />
            </div>
          </div>
          <div className="space-y-5 px-8 pb-8 pt-14 text-center">
            <div className="space-y-2">
              <h2 className="text-[24px] font-bold text-[#202020]">
                Message Sent!
              </h2>
              <p className="text-[14px] leading-relaxed text-[#68686A]">
                Thank you for reaching out. One of our adventure specialists
                will contact you shortly to help plan your journey.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowThankYou(false)}
              className="inline-flex h-[44px] w-full items-center justify-center rounded-[12px] bg-[#F36812] text-[14px] font-semibold text-white transition hover:bg-[#E9610C]"
            >
              Done
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Contact;
