import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Link } from "react-router-dom";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import Navigation from "@/components/Navigation";
import SEO from "@/components/SEO";
import { destinations } from "@/data/destinations";
import { useCurrency } from "@/context/CurrencyContext";
import {
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Heart,
  LayoutGrid,
  List,
  Phone,
  SlidersHorizontal,
  Star,
  Tag,
  Truck,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

const HERO_VIDEO =
  "https://www.storiesbyfoot.com/video/ladakh.mp4";

const PRIMARY = "#5bc1d5";

const CURRENT_YEAR = new Date().getFullYear();

const DEPARTURE_MONTHS = [
  `Apr ${CURRENT_YEAR}`,
  `May ${CURRENT_YEAR}`,
  `Jun ${CURRENT_YEAR}`,
  `Jul ${CURRENT_YEAR}`,
  `Aug ${CURRENT_YEAR}`,
  `Sep ${CURRENT_YEAR}`,
  `Oct ${CURRENT_YEAR}`,
];

const DURATION_OPTIONS = [
  { id: "up-to-6", label: "Up to 6 days" },
  { id: "7-8", label: "7 – 8 days" },
  { id: "9-10", label: "9 – 10 days" },
  { id: "11-plus", label: "11+ days" },
];

const LADAKH_CIRCUITS = [
  { id: "khardungla-pangong", label: "Khardung La & Pangong", keywords: ["khardungla", "pangong"] },
  { id: "nubra-turtuk", label: "Nubra Valley & Turtuk", keywords: ["nubra", "turtuk"] },
  { id: "hanle-umlingla", label: "Hanle & Umling La", keywords: ["hanle", "umling", "migla"] },
  { id: "tso-moriri", label: "Tso Moriri", keywords: ["moriri"] },
  { id: "highway", label: "Manali / Srinagar Route", keywords: ["manali", "srinagar", "jammu", "trans himalayan"] },
];

const SORT_OPTIONS = [
  { value: "relevance", label: "Nearest Departure" },
  { value: "price-low", label: "Price: Low to High" },
  { value: "price-high", label: "Price: High to Low" },
  { value: "rating", label: "Top Rated" },
];

const parsePriceNum = (priceStr?: string): number => {
  if (!priceStr) return 0;
  const num = parseInt(priceStr.replace(/[^0-9]/g, ""), 10);
  return Number.isNaN(num) ? 0 : num;
};

const parseDurationDays = (duration: string): number => {
  const match = duration.match(/(\d+)\s*days?/i);
  if (match) return parseInt(match[1], 10);
  const nightsMatch = duration.match(/(\d+)\s*nights?/i);
  return nightsMatch ? parseInt(nightsMatch[1], 10) + 1 : 6;
};

const formatDateBadge = (dates?: string[], fallbackIdx = 0) => {
  if (dates && dates.length > 0) {
    const d = new Date(dates[0]);
    if (!Number.isNaN(d.getTime())) {
      const day = String(d.getDate()).padStart(2, "0");
      const month = d.toLocaleString("en-US", { month: "short" }).toUpperCase();
      const shortText = `${d.getDate()} ${d.toLocaleString("en-US", { month: "short" })}${
        dates.length > 1 ? ` (+${dates.length - 1})` : ""
      }`;
      return { day, month, shortText };
    }
  }
  const defaults = [
    { day: "15", month: "JUN", shortText: "15 Jun (+4)" },
    { day: "22", month: "JUN", shortText: "22 Jun (+5)" },
    { day: "04", month: "JUL", shortText: "4 Jul (+3)" },
    { day: "18", month: "JUL", shortText: "18 Jul (+2)" },
  ];
  return defaults[fallbackIdx % defaults.length];
};

const places = [
  {
    name: "Shanti Stupa",
    text: "Built in 1991 by a Japanese Buddhist monk, this white-domed stupa offers panoramic views of Leh and is a symbol of peace. It houses relics of Buddha preserved by the 14th Dalai Lama.",
    location: "Shanti Stupa Road, Leh",
    timings: "5 AM – 9 PM",
    best: "July – September",
  },
  {
    name: "Magnetic Hill",
    text: "This natural wonder creates an optical illusion where vehicles appear to defy gravity. A must-see for travelers seeking unique experiences.",
    location: "Srinagar–Leh Road",
    timings: "24x7",
    best: "June – October",
  },
  {
    name: "Leh Palace",
    text: "Also known as the Lachen Palkar Palace, built in 1600, offering stunning views of Leh and a glimpse of Tibetan culture. Special occasions like Galdan Namchot make it extra magical.",
    location: "Namgyal Hill, Leh",
    timings: "8 AM – 5 PM",
    best: "June – September",
  },
  {
    name: "Pangong Tso",
    text: "The world-famous brackish water lake changes color with light and time of day, making it a photographer’s paradise.",
    location: "Leh District",
    timings: "24x7",
    best: "May – September",
  },
  {
    name: "Turtuk",
    text: "A picturesque village near the Line of Control, known for apricots and its unique Balti culture.",
    location: "Nubra, Leh District",
    timings: "24x7",
    best: "April – September",
  },
  {
    name: "Tso Moriri",
    text: "A tranquil high-altitude lake in the Changthang plateau, less crowded and perfect for peace seekers.",
    note: "Inner Line Permit required.",
    location: "Changthang Region",
    timings: "24x7",
    best: "June – August",
  },
  {
    name: "Diskit Monastery",
    text: "The oldest and largest monastery in Nubra Valley, famous for the 33-meter Buddha statue and the Dosmoche Festival.",
    location: "Diskit, Leh District",
    timings: "7 AM – 1 PM, 2 PM – 7 PM",
    best: "May – October",
  },
  {
    name: "Hall of Fame Museum",
    text: "A tribute to the Indian Army soldiers, perfect for history enthusiasts.",
    location: "Leh–Kargil Road, Leh",
    timings: "9 AM – 1 PM, 2 PM – 7 PM (Closed Monday)",
    best: "May – September",
  },
];

const adventures = [
  { label: "Trekking", text: "Explore Himalayan trails with difficulty levels from easy to advanced (May – September)." },
  { label: "Quad Biking", text: "A thrilling ride in the Nubra Valley’s Adventure Valley (June – September, ₹1,000–1,200)." },
  { label: "SUV & Backup Expedition", text: "Traverse breathtaking mountain routes in comfort with our support fleet (June – September)." },
  { label: "Bike Expedition", text: "Guided Royal Enfield Himalayan 452, 411 & Classic 350 rides for first-timers and seasoned riders (June – September)." },
  { label: "Double Hump Camel Safari", text: "Ride Bactrian camels in Hunder’s sand dunes (June – September, ₹750–1,400)." },
  { label: "River Rafting", text: "Enjoy the Zanskar, Padum, and Nimu rivers with gushing waters and majestic mountains (June – August, ₹2,000–3,500)." },
];

const eatPlaces = [
  { name: "The Tibetan Kitchen", text: "Classic Tibetan cuisine; try momos and thukpa." },
  { name: "Gesmo Restaurant", text: "Multi-cuisine dishes and freshly baked goodies." },
  { name: "Chopsticks Noodle Bar", text: "Asian and Tibetan delicacies under a cozy ambiance." },
  { name: "Lamayuru Restaurant", text: "Vegetarian-friendly with Tibetan and international cuisine." },
  { name: "Lehvenda Cafe", text: "Aromatic coffees, pizzas, and a relaxed atmosphere." },
];

const shopPlaces = [
  { name: "Moti Market", text: "Traditional Tibetan handicrafts and souvenirs." },
  { name: "Zanskar Valley Market", text: "Authentic cultural items from Ladakh." },
  { name: "Main Bazaar", text: "Clothing, artifacts, and everyday essentials." },
  { name: "Tibetan Handicraft Emporium", text: "Carpets, jewelry, rare books, and old paintings." },
];

const reachWays = [
  { label: "By Air", text: "Leh Airport (IXL) connects major Indian cities like Delhi, Mumbai, Chandigarh, and Srinagar." },
  { label: "By Road", text: "Choose from the Srinagar–Leh Highway (434 km) or the Manali–Leh Highway. Roads provide scenic views and better acclimatization." },
  { label: "By Train", text: "Nearest major station is Jammu Tawi; onward journey by cab or bus via Srinagar or Manali." },
];

const tips = [
  { label: "Bike & Gear", text: "Choose suitable Royal Enfield bikes and layered riding gear for safety." },
  { label: "Permits", text: "Carry Inner Line Permit (ILP) or Protected Areas Permit (PAP) — arranged by Stories by Foot." },
  { label: "Essentials", text: "Power banks, extra fuel, warm clothes, cash, and photography equipment." },
  { label: "Acclimatization", text: "Allow 1–2 days in Leh to adjust to high altitudes." },
];

const seasons = [
  { label: "Summer (July – September)", text: "Peak season with moderate temperatures and vibrant monastery festivals." },
  { label: "Autumn (October – December)", text: "Fewer crowds, crisp skies, and golden valleys." },
  { label: "Winter (January – March)", text: "Snowy landscapes and frozen lakes for Chadar & winter enthusiasts." },
];

const ladakhFaqs = [
  {
    q: "Which Leh Ladakh tour packages does Stories by Foot offer?",
    a: "We offer 5 curated Ladakh packages ranging from 6 to 14 days: Khardungla Changla Loop (6 Days), India's Last Turn with Turtuk (7 Days), MigLa Throne Ride (8 Days), Ultimate UmlingLa with Tso Moriri (9 Days), and the 14-day Trans Himalayan Ride from Jammu to Manali.",
  },
  {
    q: "What is included in Stories by Foot Ladakh bike & road trip packages?",
    a: "Packages include verified hotel/camp stays, breakfast and dinner, experienced road captains, a backup support vehicle for luggage and spares, emergency oxygen cylinders, basic first-aid, and Inner Line Permits. You can also choose between Royal Enfield Himalayan 452, Himalayan 411, Classic 350, or a seat in our backup vehicle.",
  },
  {
    q: "Are solo travelers welcome on Ladakh group departures?",
    a: "Yes! Over 60% of our Ladakh riders and travelers join solo. Our small-group community departures are structured so solo guests bond easily while riding with full mechanical and medical backup.",
  },
  {
    q: "What is the best time for a Leh Ladakh tour or bike trip?",
    a: "Mid-May to late September is the prime window when both the Manali–Leh and Srinagar–Leh highways, Khardung La, Pangong Tso, Hanle, and Umling La are open with pleasant daytime riding weather.",
  },
  {
    q: "How do I book or customize a Leh Ladakh tour package?",
    a: "Click Details on any Ladakh package above to inspect the day-by-day itinerary, bike options, and departure dates, or click Request Callback to have our Ladakh expedition specialists customize a private or group itinerary for you.",
  },
];

const relatedBlogs = [
  {
    path: "/blog/leh-ladakh-bike-trip-guide",
    title: "Leh Ladakh Bike Trip Guide",
    category: "Ladakh Guide",
    image: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&h=560&q=80",
  },
  {
    path: "/blog/things-to-carry-in-ladakh-bike-trip",
    title: "Things to carry in Ladakh bike trip",
    category: "Packing List",
    image: "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=900&h=560&q=80",
  },
  {
    path: "/blog/petrol-pump-guide-of-ladakh",
    title: "Petrol Pump Guide of Ladakh",
    category: "Fuel Guide",
    image: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&h=560&q=80",
  },
  {
    path: "/blog/zanskar-the-hidden-gem",
    title: "Zanskar the Hidden Gem",
    category: "Zanskar",
    image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=900&h=560&q=80",
  },
  {
    path: "/blog/ladakh-the-land-of-high-passes",
    title: "Ladakh the Land of High Passes",
    category: "Biking Guide",
    image: "https://images.unsplash.com/photo-1454496522488-7a8e488e8606?auto=format&fit=crop&w=900&h=560&q=80",
  },
  {
    path: "/blog/aryan-s-village-of-india-in-ladakh",
    title: "Aryan's Village of India in Ladakh",
    category: "Culture",
    image: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&h=560&q=80",
  },
];

const relatedLinks = [
  { label: "All Community Trips", to: "/destinations" },
  { label: "Khardungla Changla Loop", to: "/destinations/ladakh/khardungla-changla-loop" },
  { label: "India's Last Turn (Turtuk)", to: "/destinations/ladakh/indias-last-turn" },
  { label: "MigLa Throne Ride", to: "/destinations/ladakh/migla-throne-ride" },
  { label: "Ultimate UmlingLa", to: "/destinations/ladakh/ultimate-umlingla" },
  { label: "Trans Himalayan Ride", to: "/destinations/ladakh/trans-himalayan-ride" },
  { label: "Zanskar Valley Packages", to: "/destinations/zanskar" },
  { label: "Ladakh Bike Trip Guide", to: "/blog/leh-ladakh-bike-trip-guide" },
  { label: "Ladakh Packing List", to: "/blog/things-to-carry-in-ladakh-bike-trip" },
  { label: "Permits & Trip Support", to: "/support" },
  { label: "Customize Ladakh Trip", to: "/contact" },
];

const LehLadakhTourPackagesPage = () => {
  const ladakhDest = useMemo(
    () => destinations.find((d) => d.slug === "ladakh") ?? destinations[0],
    []
  );
  const { formatPrice, formatPackagePrice, getEffectivePackagePrice, getEffectiveOldPrice, getPerPersonGstLabel } = useCurrency();

  const [muted, setMuted] = useState(true);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [activeBlogSlide, setActiveBlogSlide] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const ladakhRowRef = useRef<HTMLDivElement>(null);
  const blogRowRef = useRef<HTMLDivElement>(null);
  const sortDropdownRef = useRef<HTMLDivElement>(null);

  // Destinations-style filter & view state (Ladakh-specific filters)
  const [pricePreset, setPricePreset] = useState<string>("all");
  const [minPriceSlider, setMinPriceSlider] = useState<number>(0);
  const [maxPriceSlider, setMaxPriceSlider] = useState<number>(75000);
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [selectedDurations, setSelectedDurations] = useState<string[]>([]);
  const [selectedCircuits, setSelectedCircuits] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<string>("relevance");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState({
    price: true,
    month: true,
    duration: true,
    circuit: false,
  });

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(event.target as Node)) {
        setSortMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSortMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const toggleGroup = (key: keyof typeof openGroups) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleDuration = (id: string) => {
    setSelectedDurations((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleCircuit = (id: string) => {
    setSelectedCircuits((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const basePackages = useMemo(
    () =>
      ladakhDest.packages.map((pkg) => ({
        ...pkg,
        destinationSlug: ladakhDest.slug,
        destinationName: ladakhDest.name,
        destinationRegion: ladakhDest.region,
      })),
    [ladakhDest]
  );

  const clearAllFilters = () => {
    setPricePreset("all");
    setMinPriceSlider(0);
    setMaxPriceSlider(75000);
    setSelectedMonth("all");
    setSelectedDurations([]);
    setSelectedCircuits([]);
  };

  const filteredPackages = useMemo(() => {
    return basePackages.filter((pkg) => {
      const price = parsePriceNum(pkg.price);
      if (price < minPriceSlider || price > maxPriceSlider) return false;

      if (pricePreset === "under-20k" && price >= 20000) return false;
      if (pricePreset === "20k-35k" && (price < 20000 || price > 35000)) return false;
      if (pricePreset === "35k-50k" && (price < 35000 || price > 50000)) return false;
      if (pricePreset === "50k-plus" && price < 50000) return false;

      if (selectedMonth !== "all" && pkg.availableDates && pkg.availableDates.length > 0) {
        const monthShort = selectedMonth.split(" ")[0];
        const hasMonth = pkg.availableDates.some((dStr) => {
          const d = new Date(dStr);
          return d.toLocaleString("en-US", { month: "short" }) === monthShort;
        });
        if (!hasMonth) return false;
      }

      if (selectedDurations.length > 0) {
        const days = parseDurationDays(pkg.duration);
        const matchesAnyDuration = selectedDurations.some((dur) => {
          if (dur === "up-to-6") return days <= 6;
          if (dur === "7-8") return days >= 7 && days <= 8;
          if (dur === "9-10") return days >= 9 && days <= 10;
          if (dur === "11-plus") return days >= 11;
          return false;
        });
        if (!matchesAnyDuration) return false;
      }

      if (selectedCircuits.length > 0) {
        const haystack = `${pkg.name} ${pkg.description} ${pkg.highlights.join(" ")}`.toLowerCase();
        const matchesCircuit = selectedCircuits.some((circuitId) => {
          const circuit = LADAKH_CIRCUITS.find((c) => c.id === circuitId);
          return circuit ? circuit.keywords.some((kw) => haystack.includes(kw)) : false;
        });
        if (!matchesCircuit) return false;
      }

      return true;
    });
  }, [
    basePackages,
    pricePreset,
    minPriceSlider,
    maxPriceSlider,
    selectedMonth,
    selectedDurations,
    selectedCircuits,
  ]);

  const displayPackages = useMemo(() => {
    const sorted = [...filteredPackages];
    if (sortBy === "price-low") {
      sorted.sort((a, b) => parsePriceNum(a.price) - parsePriceNum(b.price));
    } else if (sortBy === "price-high") {
      sorted.sort((a, b) => parsePriceNum(b.price) - parsePriceNum(a.price));
    } else if (sortBy === "rating") {
      sorted.sort((a, b) => b.rating - a.rating);
    }
    return sorted;
  }, [filteredPackages, sortBy]);

  const lowestPriceInr = useMemo(() => {
    const prices = ladakhDest.packages.map((p) => parsePriceNum(p.price)).filter((n) => n > 0);
    return prices.length > 0 ? Math.min(...prices) : 18333;
  }, [ladakhDest.packages]);

  const galleryHighlights = useMemo(
    () =>
      ladakhDest.packages.map((pkg) => ({
        title: pkg.name,
        label: pkg.duration,
        image: pkg.image || ladakhDest.heroImage,
        to: `/destinations/ladakh/${pkg.slug}`,
      })),
    [ladakhDest]
  );

  const activeSortLabel =
    SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label ?? "Nearest Departure";

  const hasActiveFilters =
    pricePreset !== "all" ||
    minPriceSlider > 0 ||
    maxPriceSlider < 75000 ||
    selectedMonth !== "all" ||
    selectedDurations.length > 0 ||
    selectedCircuits.length > 0;

  const toggleSound = () => {
    if (!videoRef.current) return;
    const next = !muted;
    videoRef.current.muted = next;
    setMuted(next);
  };

  const scrollRow = (ref: RefObject<HTMLDivElement>, direction: -1 | 1) => {
    ref.current?.scrollBy({ left: direction * 320, behavior: "smooth" });
  };

  // SEO structured data (TravelAgency + BreadcrumbList + ItemList + FAQPage)
  const seoSchema = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "TravelAgency",
          name: "Stories by Foot",
          url: "https://www.storiesbyfoot.com",
          telephone: "+91-6205129118",
          email: "contact@storiesbyfoot.com",
          areaServed: "IN",
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: "Home",
              item: "https://www.storiesbyfoot.com",
            },
            {
              "@type": "ListItem",
              position: 2,
              name: "Destinations",
              item: "https://www.storiesbyfoot.com/destinations",
            },
            {
              "@type": "ListItem",
              position: 3,
              name: "Leh Ladakh Tour Packages",
              item: "https://www.storiesbyfoot.com/destinations/ladakh",
            },
          ],
        },
        {
          "@type": "ItemList",
          name: "Leh Ladakh Tour Packages & Bike Trips",
          itemListElement: ladakhDest.packages.map((pkg, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: pkg.name,
            url: `https://www.storiesbyfoot.com/destinations/ladakh/${pkg.slug}`,
          })),
        },
        {
          "@type": "FAQPage",
          mainEntity: ladakhFaqs.map((faq) => ({
            "@type": "Question",
            name: faq.q,
            acceptedAnswer: {
              "@type": "Answer",
              text: faq.a,
            },
          })),
        },
      ],
    }),
    [ladakhDest.packages]
  );

  const renderFilterContent = () => (
    <div>
      {/* 1. Price Range */}
      <div className="border-b border-neutral-200">
        <button
          type="button"
          onClick={() => toggleGroup("price")}
          className="flex w-full items-center justify-between px-5 py-4 text-[15px] font-semibold leading-[22.5px] text-gray-900"
        >
          <span>Price Range</span>
          {openGroups.price ? (
            <ChevronUp className="h-4 w-4 text-gray-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-gray-500" />
          )}
        </button>
        {openGroups.price && (
          <div className="px-5 pb-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {[
                { id: "under-20k", label: "Under ₹20,000" },
                { id: "20k-35k", label: "₹20,000 – ₹35,000" },
                { id: "35k-50k", label: "₹35,000 – ₹50,000" },
                { id: "50k-plus", label: "₹50,000+" },
              ].map((pill) => {
                const active = pricePreset === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setPricePreset(active ? "all" : pill.id)}
                    className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm leading-5 transition-colors ${
                      active
                        ? "border-[#5bc1d5] bg-[#5bc1d5]/10 text-[#0e7490] font-medium"
                        : "border-neutral-200 bg-white text-gray-700 hover:border-neutral-300"
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {/* Dual-Thumb Range Slider */}
            <div className="pt-2">
              <div className="relative flex h-5 items-center">
                <div className="h-1.5 w-full rounded-full bg-neutral-200 relative">
                  <div
                    className="absolute inset-y-0 rounded-full bg-[#5bc1d5]"
                    style={{
                      left: `${(minPriceSlider / 75000) * 100}%`,
                      right: `${100 - (maxPriceSlider / 75000) * 100}%`,
                    }}
                  />
                </div>
                <div
                  className="pointer-events-none absolute z-10 h-5 w-5 rounded-full border-2 border-[#5bc1d5] bg-white shadow"
                  style={{
                    left: `calc(${(minPriceSlider / 75000) * 100}% - ${(minPriceSlider / 75000) * 20}px)`,
                  }}
                />
                <div
                  className="pointer-events-none absolute z-10 h-5 w-5 rounded-full border-2 border-[#5bc1d5] bg-white shadow"
                  style={{
                    left: `calc(${(maxPriceSlider / 75000) * 100}% - ${(maxPriceSlider / 75000) * 20}px)`,
                  }}
                />
                <input
                  type="range"
                  min={0}
                  max={75000}
                  step={2500}
                  value={minPriceSlider}
                  onChange={(e) => {
                    const val = Math.min(Number(e.target.value), maxPriceSlider - 2500);
                    setMinPriceSlider(val);
                  }}
                  aria-label="Minimum price"
                  className="pointer-events-none absolute inset-0 z-20 h-full w-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:cursor-grab"
                />
                <input
                  type="range"
                  min={0}
                  max={75000}
                  step={2500}
                  value={maxPriceSlider}
                  onChange={(e) => {
                    const val = Math.max(Number(e.target.value), minPriceSlider + 2500);
                    setMaxPriceSlider(val);
                  }}
                  aria-label="Maximum price"
                  className="pointer-events-none absolute inset-0 z-30 h-full w-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:cursor-grab"
                />
              </div>
              <div className="mt-3 flex items-center justify-between text-sm leading-5 text-gray-600">
                <span>
                  {minPriceSlider === 0 ? "₹0" : formatPrice(minPriceSlider, { fromCurrency: "INR" })}
                </span>
                <span>
                  {maxPriceSlider >= 75000
                    ? "₹75,000+"
                    : formatPrice(maxPriceSlider, { fromCurrency: "INR" })}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. Departure Month */}
      <div className="border-b border-neutral-200">
        <button
          type="button"
          onClick={() => toggleGroup("month")}
          className="flex w-full items-center justify-between px-5 py-4 text-[15px] font-semibold leading-[22.5px] text-gray-900"
        >
          <span>Departure Month</span>
          {openGroups.month ? (
            <ChevronUp className="h-4 w-4 text-gray-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-gray-500" />
          )}
        </button>
        {openGroups.month && (
          <div className="px-5 pb-5 grid grid-cols-3 gap-2">
            {DEPARTURE_MONTHS.map((m) => {
              const [monthName, year] = m.split(" ");
              const active = selectedMonth === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSelectedMonth(active ? "all" : m)}
                  className={`cursor-pointer rounded-lg border px-2 py-1.5 text-center text-sm leading-5 transition-colors ${
                    active
                      ? "border-[#5bc1d5] bg-[#5bc1d5]/10 text-[#0e7490] font-medium"
                      : "border-neutral-200 bg-white text-gray-700 hover:border-neutral-300"
                  }`}
                >
                  <span className="block">{monthName}</span>
                  <span className="block">{year}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Duration */}
      <div className="border-b border-neutral-200">
        <button
          type="button"
          onClick={() => toggleGroup("duration")}
          className="flex w-full items-center justify-between px-5 py-4 text-[15px] font-semibold leading-[22.5px] text-gray-900"
        >
          <span>Duration</span>
          {openGroups.duration ? (
            <ChevronUp className="h-4 w-4 text-gray-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-gray-500" />
          )}
        </button>
        {openGroups.duration && (
          <div className="px-5 pb-5">
            {DURATION_OPTIONS.map((d) => {
              const checked = selectedDurations.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => toggleDuration(d.id)}
                  className="flex w-full cursor-pointer items-center gap-3 py-1.5 text-left text-sm leading-5 text-gray-700 hover:text-gray-900"
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                      checked
                        ? "border-[#5bc1d5] bg-[#5bc1d5] text-white"
                        : "border-neutral-300 bg-white"
                    }`}
                  >
                    {checked && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                  <span>{d.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Ladakh Circuits & Passes */}
      <div>
        <button
          type="button"
          onClick={() => toggleGroup("circuit")}
          className="flex w-full items-center justify-between px-5 py-4 text-[15px] font-semibold leading-[22.5px] text-gray-900"
        >
          <span>Passes &amp; Circuits</span>
          {openGroups.circuit ? (
            <ChevronUp className="h-4 w-4 text-gray-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-gray-500" />
          )}
        </button>
        {openGroups.circuit && (
          <div className="px-5 pb-5">
            {LADAKH_CIRCUITS.map((circuit) => {
              const checked = selectedCircuits.includes(circuit.id);
              return (
                <button
                  key={circuit.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => toggleCircuit(circuit.id)}
                  className="flex w-full cursor-pointer items-center gap-3 py-1.5 text-left text-sm leading-5 text-gray-700 hover:text-gray-900"
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                      checked
                        ? "border-[#5bc1d5] bg-[#5bc1d5] text-white"
                        : "border-neutral-300 bg-white"
                    }`}
                  >
                    {checked && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                  <span>{circuit.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div
      className="min-h-screen bg-white text-[#111827]"
      style={{ fontFamily: 'Poppins, "Poppins Fallback", sans-serif' }}
    >
      <SEO
        title={`Leh Ladakh Tour Packages & Bike Trips ${CURRENT_YEAR} | Stories by Foot`}
        description="Book Leh Ladakh tour packages & bike trips with Stories by Foot. Explore Nubra, Pangong, Hanle, Umling La & Turtuk starting from ₹18,333."
        keywords={`leh ladakh tour packages, ladakh bike trip, leh ladakh packages ${CURRENT_YEAR}, umling la bike trip, pangong nubra tour, stories by foot ladakh`}
        image={ladakhDest.heroImage}
        type="website"
        schema={seoSchema}
      />

      <style>
        {`@keyframes lh-ticker { from { transform: translate3d(0, 0, 0); } to { transform: translate3d(-50%, 0, 0); } }
          .lh-ticker { animation: lh-ticker 35s linear infinite; will-change: transform; transform: translate3d(0, 0, 0); }
          .cv-section { content-visibility: auto; contain-intrinsic-size: 0 500px; }`}
      </style>

      <Navigation />

      <main className="pt-16 pb-16">
        {/* Hero Video Section (original style, keeping current Ladakh video) */}
        <section className="px-4 pt-4">
          <div
            className="relative overflow-hidden rounded-2xl"
            style={{ transform: "translate3d(0, 0, 0)", contain: "paint" }}
          >
            <video
              ref={videoRef}
              className="h-[600px] w-full object-cover md:h-[700px] 2xl:h-[760px]"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
            >
              <source src={HERO_VIDEO} type="video/mp4" />
            </video>
            {/* Light dark overlay (25%) for readable white hero text while keeping the video bright */}
            <div className="absolute inset-0 bg-black/25" />
            <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center text-white">
              <h1 className="font-['Montserrat'] text-[36px] font-bold leading-tight md:text-[50px] min-[992px]:text-[56px] min-[1200px]:text-[64px]">
                Leh Ladakh Tour Packages &amp; Bike Trips
              </h1>
              <p className="mt-4 text-lg md:text-2xl">
                Escape the Ordinary, Embrace the Magic of Ladakh
              </p>
              <div
                className="mt-6 rounded-full px-6 py-2 text-sm font-medium text-white"
                style={{ backgroundColor: PRIMARY }}
              >
                Starting from{" "}
                <span className="ml-1 text-lg font-bold">
                  {formatPrice(lowestPriceInr, { fromCurrency: "INR" })}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleSound}
              aria-label={muted ? "Unmute video" : "Mute video"}
              className="absolute bottom-20 right-4 rounded-full bg-black/50 p-2 text-white hover:bg-black/70"
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-3 bg-neutral-900/90 px-5 py-4 text-white">
              <p className="text-sm md:text-base">
                Need help deciding?{" "}
                <span className="font-semibold">Talk to our travel experts</span>
              </p>
              <Link
                to="/contact"
                className="rounded-full px-5 py-2 text-sm font-semibold text-white hover:opacity-90"
                style={{ backgroundColor: PRIMARY }}
              >
                Request Callback
              </Link>
            </div>
          </div>
        </section>

        {/* Announcement Ticker */}
        <div className="mt-4 overflow-hidden whitespace-nowrap py-2 text-sm font-medium text-black">
          <div className="lh-ticker inline-flex w-max text-black">
            {Array.from({ length: 24 }).map((_, i) => (
              <span key={i} className="cursor-pointer px-6 text-black">
                Early Bird Ladakh 2027 Discounts Live!
              </span>
            ))}
          </div>
        </div>

        {/* About & Travel Guide Section (exact reference card & Read More style) */}
        <section className="container mx-auto mt-8 px-4">
          <div className="relative rounded-2xl border border-gray-200 bg-white p-6 shadow-sm md:p-8">
            <div className={aboutExpanded ? "" : "max-h-40 overflow-hidden"}>
              <h2 className="mb-4 text-xl font-bold text-gray-900 md:text-2xl">
                About Leh Ladakh Tour Packages &amp; Bike Trips
              </h2>
              <div className="mt-5 space-y-4 leading-relaxed text-gray-600">
                <p>
                  Let&apos;s be honest, Ladakh isn&apos;t just a trip. It&apos;s the one you keep
                  talking about for years after you&apos;re back.
                </p>
                <p>
                  The kind of place where you&apos;re riding through a high mountain pass in the
                  morning, sitting by the edge of Pangong Tso in the afternoon, and falling asleep
                  under the clearest sky you&apos;ve ever seen at night. It doesn&apos;t feel real
                  until you&apos;re actually there.
                </p>
                <p>
                  At <strong className="text-gray-900">Stories by Foot</strong>, we&apos;ve been
                  taking people to Ladakh for years — and we know exactly what makes a Ladakh trip
                  genuinely great versus just another tour package. That&apos;s why every itinerary
                  we design is built around real experiences. Not rushed. Not overcrowded. Just you,
                  the mountains, and the kind of freedom that&apos;s hard to find anywhere else.
                </p>
                <p>
                  We offer Leh Ladakh tour packages covering everything from the dramatic roads of
                  the Manali–Leh highway and the sand dunes of Nubra Valley to the remote border
                  village of Turtuk and the world&apos;s highest motorable road at Umling La.
                  Departures are available from Delhi, Mumbai, Bangalore, Chennai, Hyderabad,
                  Ahmedabad and Kolkata — so getting to Ladakh has never been easier.
                </p>
              </div>

              <h3 className="mt-10 text-2xl font-bold text-gray-900">Why Choose Leh Ladakh?</h3>
              <div className="mt-4 space-y-4 leading-relaxed text-gray-600">
                <p>
                  Close your eyes and feel the crisp mountain air. Open them, and you&apos;ll be
                  greeted by turquoise rivers, rugged mountains, and a sky so clear it feels
                  surreal. Leh Ladakh, located at altitudes ranging from 2,800 meters to 4,500
                  meters, is home to the{" "}
                  <strong className="text-gray-900">world&apos;s highest motorable pass</strong> at
                  19,000+ feet.
                </p>
                <p>
                  Leh, the capital, sits at 11,000 ft above sea level and serves as the starting
                  point of your adventure. Explore iconic spots like{" "}
                  <strong className="text-gray-900">
                    Magnetic Hill, Leh Palace, and Shanti Stupa
                  </strong>
                  , and explore our comprehensive{" "}
                  <Link
                    to="/blog/leh-ladakh-bike-trip-guide"
                    className="font-medium text-[#5bc1d5] underline"
                  >
                    Ladakh Travel Guide
                  </Link>{" "}
                  to plan your journey with clarity and confidence.
                </p>
              </div>

              <h3 className="mt-10 text-2xl font-bold text-gray-900">
                Popular Leh Ladakh Tour Packages
              </h3>
              <ul className="mt-4 space-y-3 text-gray-600">
                {ladakhDest.packages.map((pkg) => (
                  <li key={pkg.slug}>
                    <Link
                      to={`/destinations/ladakh/${pkg.slug}`}
                      className="font-semibold text-gray-900 hover:text-[#5bc1d5] underline"
                    >
                      {pkg.name}
                    </Link>{" "}
                    ({pkg.duration}) – Starting at {pkg.price}
                  </li>
                ))}
              </ul>

              <h3 className="mt-10 text-2xl font-bold text-gray-900">
                Best Places to Visit in Leh Ladakh
              </h3>
              <div className="mt-4 space-y-6">
                {places.map((place) => (
                  <div key={place.name}>
                    <h4 className="text-lg font-semibold text-gray-900">{place.name}</h4>
                    <p className="mt-1 text-gray-600">{place.text}</p>
                    {place.note && (
                      <p className="mt-1 text-sm font-medium text-gray-700">{place.note}</p>
                    )}
                    <div className="mt-2 grid gap-1 text-sm text-gray-600 sm:grid-cols-3">
                      <p>
                        <span className="font-medium text-gray-900">Location:</span>{" "}
                        {place.location}
                      </p>
                      <p>
                        <span className="font-medium text-gray-900">Timings:</span>{" "}
                        {place.timings}
                      </p>
                      <p>
                        <span className="font-medium text-gray-900">Best Time:</span>{" "}
                        {place.best}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-6 text-gray-600">
                If you&apos;re looking for something truly unique, read our{" "}
                <Link
                  to="/blog/ladakh-the-land-of-high-passes"
                  className="font-medium text-[#5bc1d5] underline"
                >
                  Ladakh Land of High Passes guide
                </Link>{" "}
                for seasonal highlights and routes.
              </p>

              <h3 className="mt-10 text-2xl font-bold text-gray-900">
                Adventure Activities in Leh Ladakh
              </h3>
              <ul className="mt-4 space-y-3 text-gray-600">
                {adventures.map((item) => (
                  <li key={item.label}>
                    <strong className="text-gray-900">{item.label}:</strong> {item.text}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-gray-600">
                Planning an epic road trip? Read our{" "}
                <Link
                  to="/blog/leh-ladakh-bike-trip-guide"
                  className="font-medium text-[#5bc1d5] underline"
                >
                  Ladakh Bike Trip Guide
                </Link>
                ,{" "}
                <Link
                  to="/blog/things-to-carry-in-ladakh-bike-trip"
                  className="font-medium text-[#5bc1d5] underline"
                >
                  Things to Carry Checklist
                </Link>
                , and{" "}
                <Link
                  to="/blog/petrol-pump-guide-of-ladakh"
                  className="font-medium text-[#5bc1d5] underline"
                >
                  Petrol Pump Guide of Ladakh
                </Link>
                .
              </p>

              <h3 className="mt-10 text-2xl font-bold text-gray-900">Best Places to Eat in Leh</h3>
              <ul className="mt-4 space-y-3 text-gray-600">
                {eatPlaces.map((item) => (
                  <li key={item.name}>
                    <strong className="text-gray-900">{item.name}:</strong> {item.text}
                  </li>
                ))}
              </ul>

              <h3 className="mt-10 text-2xl font-bold text-gray-900">Best Places to Shop in Leh</h3>
              <ul className="mt-4 space-y-3 text-gray-600">
                {shopPlaces.map((item) => (
                  <li key={item.name}>
                    <strong className="text-gray-900">{item.name}:</strong> {item.text}
                  </li>
                ))}
              </ul>

              <h3 className="mt-10 text-2xl font-bold text-gray-900">How to Reach Leh Ladakh</h3>
              <ul className="mt-4 space-y-3 text-gray-600">
                {reachWays.map((item) => (
                  <li key={item.label}>
                    <strong className="text-gray-900">{item.label}:</strong> {item.text}
                  </li>
                ))}
              </ul>

              <h3 className="mt-10 text-2xl font-bold text-gray-900">
                Travel Tips for Leh Ladakh
              </h3>
              <ul className="mt-4 space-y-3 text-gray-600">
                {tips.map((item) => (
                  <li key={item.label}>
                    <strong className="text-gray-900">{item.label}:</strong> {item.text}
                  </li>
                ))}
              </ul>

              <h3 className="mt-10 text-2xl font-bold text-gray-900">Best Time to Visit</h3>
              <ul className="mt-4 space-y-3 text-gray-600">
                {seasons.map((item) => (
                  <li key={item.label}>
                    <strong className="text-gray-900">{item.label}:</strong> {item.text}
                  </li>
                ))}
              </ul>

              <h3 className="mt-10 text-2xl font-bold text-gray-900">Book Now</h3>
              <p className="mt-4 text-gray-600">
                Book your Leh Ladakh tour package with Stories by Foot today and embark on a
                journey filled with adventure, breathtaking landscapes, and cultural experiences
                that will stay with you forever!
              </p>
            </div>

            {!aboutExpanded && (
              <div className="pointer-events-none absolute inset-x-0 bottom-12 h-24 bg-gradient-to-t from-white via-white/90 to-transparent" />
            )}
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setAboutExpanded(!aboutExpanded)}
                className="group flex items-center gap-1 text-sm font-semibold text-[#5bc1d5] transition-colors hover:text-[#0e7490]"
              >
                <span>{aboutExpanded ? "Read Less" : "Read More"}</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${
                    aboutExpanded ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Packages + Destinations-Style Filter Section (exact match with Zanskar/Tawang/Bhutan) */}
        <section className="mx-auto mt-10 w-full px-4">
          <div className="mb-6">
            <h2 className="text-2xl lg:text-[30px] font-semibold leading-9 text-black">
              Ladakh Community Trips
            </h2>
            <p className="mt-1 text-sm sm:text-base text-gray-600">
              Join Stories by Foot&apos;s community adventures! Explore upcoming group trips with confirmed dates.
            </p>
          </div>

          {/* Controls Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-4">
            <div className="text-sm sm:text-base font-semibold text-[#111827]">
              Showing {displayPackages.length} of {basePackages.length} trips
            </div>

            <div className="flex items-center gap-3">
              {/* Mobile Filter Button */}
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="lg:hidden inline-flex items-center gap-2 rounded-lg border border-[#e5e7eb] bg-white px-3 py-2 text-sm font-medium text-gray-700"
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>Filters</span>
              </button>

              {/* Sort Dropdown */}
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-sm text-gray-500">Sort by</span>
                <div ref={sortDropdownRef} className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={sortMenuOpen}
                    onClick={() => setSortMenuOpen((prev) => !prev)}
                    className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm font-medium text-gray-800 transition-colors hover:border-neutral-300 md:min-w-52"
                  >
                    <span>{activeSortLabel}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-gray-500 transition-transform duration-200 ${
                        sortMenuOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {sortMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 z-50 mt-1.5 min-w-52 rounded-xl border border-neutral-200 bg-white p-1 shadow-lg"
                    >
                      {SORT_OPTIONS.map((option) => {
                        const isActive = sortBy === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setSortBy(option.value);
                              setSortMenuOpen(false);
                            }}
                            className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-sm outline-none transition-colors hover:bg-neutral-100 ${
                              isActive ? "font-medium text-[#5bc1d5]" : "font-normal text-gray-700"
                            }`}
                          >
                            <span>{option.label}</span>
                            {isActive && <Check className="h-4 w-4 text-[#5bc1d5]" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Grid / List View Toggle */}
              <div className="hidden sm:flex items-center rounded-lg border border-[#e5e7eb] bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="Grid view"
                  className={`rounded-md p-1.5 transition-colors ${
                    viewMode === "grid"
                      ? "bg-[#1a1a1a] text-white"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="List view"
                  className={`rounded-md p-1.5 transition-colors ${
                    viewMode === "list"
                      ? "bg-[#1a1a1a] text-white"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Left Sticky Sidebar + Right Cards Grid */}
          <div className="flex items-start gap-6">
            <aside className="hidden lg:block w-[300px] shrink-0 overflow-x-hidden overflow-y-auto rounded-2xl border border-neutral-200 bg-white lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)]">
              <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200">
                <h3 className="text-lg font-semibold leading-7 text-gray-900">Filters</h3>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="text-xs font-semibold text-[#5bc1d5] hover:underline"
                  >
                    Clear all
                  </button>
                )}
              </div>
              {renderFilterContent()}
            </aside>

            <div className="flex-1 min-w-0">
              {displayPackages.length === 0 ? (
                <div className="rounded-2xl border border-[#e5e7eb] bg-gray-50 p-12 text-center">
                  <p className="text-lg font-semibold text-gray-900">No matching trips found</p>
                  <p className="text-sm text-gray-600 mt-1">
                    Try adjusting your price range, departure month, or duration filters.
                  </p>
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="mt-5 inline-flex items-center rounded-full bg-[#1a1a1a] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#5bc1d5] transition-colors"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div
                  className={
                    viewMode === "grid"
                      ? "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-5 gap-y-7"
                      : "flex flex-col gap-6"
                  }
                >
                  {displayPackages.map((pkg, idx) => {
                    const dateInfo = formatDateBadge(pkg.availableDates, idx);
                    const baseInr = parsePriceNum(pkg.price);
                    const oldInr = parsePriceNum(pkg.oldPrice);
                    const days = parseDurationDays(pkg.duration);
                    const pkgUrl = `/destinations/${pkg.destinationSlug}/${pkg.slug}`;
                    const isPink = idx % 2 === 1;

                    return (
                      <div
                        key={`${pkg.destinationSlug}-${pkg.slug}`}
                        className={`group relative flex text-sm transition-all duration-300 ${
                          viewMode === "list"
                            ? "flex-col md:flex-row gap-6 border border-[#e5e7eb] rounded-2xl p-4 bg-white"
                            : "flex-col"
                        }`}
                      >
                        {/* Image Area */}
                        <Link
                          to={pkgUrl}
                          className={`relative overflow-hidden rounded-2xl block shrink-0 ${
                            viewMode === "list"
                              ? "w-full md:w-[320px] h-[240px]"
                              : "w-full h-[280px] sm:h-[320px]"
                          }`}
                        >
                          <img
                            src={pkg.image || ladakhDest.heroImage}
                            alt={pkg.name}
                            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                            loading="lazy"
                          />

                          {/* Top-Left White Date Badge */}
                          <div className="absolute top-3 left-3 z-20 w-[70px] py-2 bg-white rounded-2xl shadow-md text-center">
                            <div className="text-[24px] font-bold leading-none text-[#111827]">
                              {dateInfo.day}
                            </div>
                            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#0284c7] mt-0.5">
                              {dateInfo.month}
                            </div>
                          </div>

                          {/* Top-Right Ribbon Badge */}
                          {pkg.badge && (
                            <div
                              className={`absolute top-3 right-0 z-10 inline-flex items-center gap-1 bg-gradient-to-r ${
                                isPink ? "from-pink-500 to-purple-600" : "from-red-600 to-sky-500"
                              } px-2.5 py-1 text-[12px] font-semibold text-white rounded-l shadow-md`}
                            >
                              {isPink ? <Heart className="h-3 w-3" /> : <Tag className="h-3 w-3" />}
                              <span>{pkg.badge}</span>
                            </div>
                          )}
                        </Link>

                        {/* Card Body */}
                        <div
                          className={`flex flex-col flex-1 justify-between ${
                            viewMode === "list" ? "py-1" : "pt-3"
                          }`}
                        >
                          <div>
                            <h3 className="text-[16px] font-semibold leading-6 text-[#111827] min-h-[46px] line-clamp-2">
                              <Link to={pkgUrl} className="hover:text-[#0284c7] transition-colors">
                                {pkg.name}
                              </Link>
                            </h3>

                            {viewMode === "list" && (
                              <p className="mt-2 text-sm text-gray-600 line-clamp-2">
                                {pkg.description}
                              </p>
                            )}

                            {/* Meta Row */}
                            <div className="mt-3 flex items-center justify-between text-[13.5px] text-gray-600">
                              <span className="inline-flex items-center gap-1 font-medium text-gray-800">
                                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                                {pkg.rating} ({pkg.reviews})
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5 text-gray-500" />
                                {dateInfo.shortText}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Truck className="h-3.5 w-3.5 text-gray-500" />
                                {days} days
                              </span>
                            </div>
                          </div>

                          {/* Price & Actions Row */}
                          <div className="mt-3 flex items-center justify-between gap-2">
                            <div>
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-[21px] font-extrabold leading-7 text-[#111827]">
                                  {formatPackagePrice(pkg.slug, baseInr, "Ladakh", { fromCurrency: "INR" })}
                                </span>
                                {getEffectiveOldPrice(pkg.slug, oldInr) > getEffectivePackagePrice(pkg.slug, baseInr) && (
                                  <span className="text-[12px] font-normal text-gray-500 line-through">
                                    {formatPackagePrice(pkg.slug, getEffectiveOldPrice(pkg.slug, oldInr), "Ladakh", { fromCurrency: "INR", useBaseOverride: false })}
                                  </span>
                                )}
                              </div>
                              <p className="text-[12px] font-medium leading-4 text-[#374151]">
                                {getPerPersonGstLabel(pkg.slug)}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <Link
                                to="/contact"
                                aria-label="Request callback"
                                className="flex h-[37px] w-[37px] items-center justify-center rounded-full border-2 border-[#171717] text-[#1a1a1a] transition-colors duration-300 hover:border-[#5bc1d5] hover:bg-[#5bc1d5] hover:text-white"
                              >
                                <Phone className="h-4 w-4" />
                              </Link>
                              <Link
                                to={pkgUrl}
                                className="inline-flex h-[39px] items-center gap-1 rounded-full border-2 border-[#1a1a1a] bg-[#1a1a1a] px-3.5 text-[14px] font-normal text-white transition-colors duration-500 hover:border-[#5bc1d5] hover:bg-[#5bc1d5]"
                              >
                                <ArrowUpRight className="h-4 w-4" />
                                <span>Details</span>
                              </Link>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Frequently Asked Questions (aligned flush-left & spaced like Destinations page) */}
        <section className="mx-auto w-full px-4">
          <div className="mt-20 pt-14 border-t border-[#e5e7eb]">
            <div className="mb-8">
              <h2 className="text-3xl lg:text-5xl font-semibold text-[#111827]">
                Frequently Asked{" "}
                <span className="relative inline-block font-semibold text-[#14b8a6]">
                  <span className="relative z-10">Questions</span>
                  <svg
                    className="pointer-events-none absolute left-0 overflow-visible top-4 h-8 w-[200px] md:h-14 md:-top-0 lg:top-2"
                    viewBox="-10 -10 265.76 87.2"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M 0,40.32 L 0,60.48 L 245.76,60.48 L 245.76,40.32"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                </span>
              </h2>
              <p className="mt-2 text-base text-[#4b5563]">
                Common questions about visiting this destination
              </p>
            </div>

            <Accordion
              type="single"
              collapsible
              defaultValue="faq-0"
              className="divide-y divide-[#e5e7eb] border-y border-[#e5e7eb]"
            >
              {ladakhFaqs.map((faq, index) => (
                <AccordionItem
                  key={faq.q}
                  value={`faq-${index}`}
                  className="border-0 py-1"
                >
                  <AccordionTrigger className="py-4 text-left text-base font-medium text-[#111827] hover:no-underline sm:text-lg">
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="pb-4 pr-8 text-sm leading-relaxed text-gray-600 sm:text-base">
                    {faq.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        {/* Ladakh Package Highlights Gallery (exact reference tall portrait cards with top-left text) */}
        <section className="cv-section container mx-auto mt-14 px-4">
          <div className="relative">
            <div
              ref={ladakhRowRef}
              className="flex gap-4 overflow-x-auto overflow-y-hidden pb-4 scrollbar-hide overscroll-x-contain"
            >
              {galleryHighlights.map((card) => (
                <Link
                  key={card.to}
                  to={card.to}
                  className="group relative h-80 w-56 shrink-0 overflow-hidden rounded-3xl bg-gray-100 block md:h-[36rem] md:w-96"
                >
                  <img
                    src={card.image}
                    alt={card.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-transparent" />
                  <div className="absolute left-5 right-5 top-5 text-white">
                    <span className="block text-xs font-medium text-white/90">
                      Ladakh · {card.label}
                    </span>
                    <p className="mt-1 text-xl font-bold leading-snug md:text-2xl">
                      {card.title}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-end gap-4">
              <button
                type="button"
                aria-label="Previous"
                onClick={() => scrollRow(ladakhRowRef, -1)}
                className="inline-flex items-center gap-1 text-sm font-medium text-gray-700 hover:text-gray-900"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                aria-label="Next"
                onClick={() => scrollRow(ladakhRowRef, 1)}
                className="inline-flex items-center gap-1 text-sm font-medium text-gray-700 hover:text-gray-900"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Related Links */}
        <section className="cv-section container mx-auto mt-12 px-4 md:mt-16">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
            <h2 className="mb-2 text-2xl font-semibold text-black md:text-[30px]">
              Related Links
            </h2>
            <p className="mb-5 text-sm text-gray-600 md:text-base">
              Quick tags and primary links for travellers researching this guide.
            </p>
            <div className="flex flex-wrap gap-2 text-sm">
              {[
                "#LadakhTravelGuide",
                "#StoriesByFoot",
                "#Acclimatization",
                "#InnerLinePermit",
              ].map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700"
                >
                  {tag}
                </span>
              ))}
              {relatedLinks.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 font-medium text-sky-700 transition hover:border-sky-500 hover:bg-white"
                >
                  #{item.label.replace(/\s+/g, "")}
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Related Blogs */}
        <section className="cv-section container mx-auto mt-14 px-4">
          <h2 className="text-2xl font-semibold text-black md:text-[30px]">
            Related Blogs
          </h2>
          <p className="mt-1 text-sm text-gray-600 md:text-base">
            Read our latest travel blogs and guides
          </p>
          <div className="relative mt-6">
            <div
              ref={blogRowRef}
              className="flex gap-5 overflow-x-auto overflow-y-hidden pb-4 scrollbar-hide overscroll-x-contain"
            >
              {relatedBlogs.map((blog) => (
                <Link
                  key={blog.path}
                  to={blog.path}
                  className="group flex basis-[70%] shrink-0 flex-col sm:basis-[45%] md:basis-[30%] lg:basis-[23%]"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-gray-100">
                    <img
                      src={blog.image}
                      alt={blog.title}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <h3 className="mt-3 line-clamp-2 text-sm font-semibold leading-5 text-gray-900 transition-colors group-hover:text-[#5bc1d5]">
                    {blog.title}
                  </h3>
                </Link>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center">
                {[0, 1, 2].map((dot) => (
                  <button
                    key={dot}
                    type="button"
                    aria-label={`Go to slide ${dot + 1}`}
                    onClick={() => {
                      setActiveBlogSlide(dot);
                      blogRowRef.current?.scrollTo({
                        left: dot * 340,
                        behavior: "smooth",
                      });
                    }}
                    className="flex h-6 items-center justify-center rounded-full px-1"
                  >
                    <span
                      className={`h-2 rounded-full transition-all duration-300 ${
                        activeBlogSlide === dot
                          ? "w-5 bg-[#5bc1d5]"
                          : "w-2 bg-gray-300 hover:bg-gray-400"
                      }`}
                    />
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-4">
                <Link
                  to="/blog"
                  className="inline-flex items-center gap-1 rounded-full px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
                >
                  <ArrowUpRight className="h-4 w-4" />
                  <span>View All</span>
                </Link>
                <button
                  type="button"
                  aria-label="Previous"
                  onClick={() => {
                    setActiveBlogSlide((prev) => Math.max(0, prev - 1));
                    scrollRow(blogRowRef, -1);
                  }}
                  className="inline-flex items-center gap-1 text-sm font-medium text-gray-700 hover:text-gray-900"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  aria-label="Next"
                  onClick={() => {
                    setActiveBlogSlide((prev) => Math.min(2, prev + 1));
                    scrollRow(blogRowRef, 1);
                  }}
                  className="inline-flex items-center gap-1 text-sm font-medium text-gray-700 hover:text-gray-900"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Our Related Searches */}
        <section className="cv-section container mx-auto mt-14 px-4">
          <h2 className="text-2xl font-semibold text-black md:text-[30px]">
            Our Related Searches
          </h2>
          <div className="mt-5 flex flex-wrap gap-3">
            {[
              { label: "Leh Ladakh Tour Packages Delhi", to: "/destinations/ladakh" },
              { label: "Leh Ladakh Bike Trip Guide", to: "/blog/leh-ladakh-bike-trip-guide" },
              { label: "Umling La & Hanle Packages", to: "/destinations/ladakh/ultimate-umlingla" },
              { label: "Zanskar Valley Tour Packages", to: "/destinations/zanskar" },
            ].map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-all duration-200 hover:border-[#5bc1d5] hover:bg-[#5bc1d5]/5 hover:text-[#5bc1d5]"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </section>
      </main>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative z-10 flex h-full w-full max-w-xs flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
              <h2 className="text-lg font-semibold text-gray-900">Filters</h2>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setMobileFiltersOpen(false)}
                className="rounded-lg p-1 text-gray-500 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderFilterContent()}</div>
            <div className="flex items-center gap-3 border-t border-neutral-200 p-4">
              <button
                type="button"
                onClick={clearAllFilters}
                className="flex-1 rounded-full border border-neutral-300 py-2.5 text-sm font-medium text-gray-700"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="flex-1 rounded-full bg-[#1a1a1a] py-2.5 text-sm font-medium text-white"
              >
                Show {displayPackages.length} trips
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LehLadakhTourPackagesPage;