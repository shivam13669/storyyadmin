import { Link } from "react-router-dom";
import Navigation from "@/components/Navigation";
import SEO from "@/components/SEO";

type TextTestimonial =
  | {
      id: string;
      type: "google";
      name: string;
      rating: number;
      timeAgo: string;
      text: string;
    }
  | {
      id: string;
      type: "curated";
      name: string;
      tag: string;
      text: string;
    };

// Verified working Stories by Foot trip photos (uniform 3-column grid above reviews)
const GALLERY_PHOTOS = [
  {
    src: "https://cdn.builder.io/api/v1/image/assets%2F76004f6138934696a9d5b53b7a2ec8b1%2Fe413e4f9377b436f9b2830f4d4d696c4?format=webp&width=800",
    alt: "Ladakh road trip by Stories by Foot",
  },
  {
    src: "https://cdn.builder.io/api/v1/image/assets%2F76004f6138934696a9d5b53b7a2ec8b1%2Fcb35e2849362485493f50fa8a980c199?format=webp&width=800",
    alt: "Zanskar valley journey by Stories by Foot",
  },
  {
    src: "https://cdn.builder.io/api/v1/image/assets%2F76004f6138934696a9d5b53b7a2ec8b1%2Fb43a1ae1012c4304b871c14da4052c20?format=webp&width=800",
    alt: "Tawang monastery route by Stories by Foot",
  },
  {
    src: "https://cdn.builder.io/api/v1/image/assets%2F76004f6138934696a9d5b53b7a2ec8b1%2F9594b942348f416db273b387c03cbfbc?format=webp&width=800",
    alt: "Bhutan trail by Stories by Foot",
  },
  {
    src: "https://cdn.builder.io/api/v1/image/assets%2F76004f6138934696a9d5b53b7a2ec8b1%2F5061e66c75644089a066b3dc02fb3282?format=webp&width=800",
    alt: "Nepal mountains by Stories by Foot",
  },
  {
    src: "https://images.unsplash.com/photo-1542718610-a1d656d1884c?q=80&w=800&auto=format&fit=crop",
    alt: "Meghalaya highlands by Stories by Foot",
  },
  {
    src: "/images/vibe1.jpg",
    alt: "Group travel memories with Stories by Foot",
  },
  {
    src: "/images/vibe2.jpg",
    alt: "Mountain road moments with Stories by Foot",
  },
  {
    src: "/images/vibe3.jpg",
    alt: "Scenic stops with Stories by Foot",
  },
];

const testimonials: TextTestimonial[] = [
  {
    id: "arjun-mehta",
    type: "google",
    name: "Arjun Mehta",
    rating: 5,
    timeAgo: "2w ago",
    text: "Stories by Foot turned the intimidating Himalayas into a dream ride. Every halt had hot chai, every route had a backup plan, and they never stopped surprising us with hidden gems.",
  },
  {
    id: "diksha-meshram",
    type: "curated",
    name: "Diksha Meshram",
    tag: "Solo Trip",
    text: "I came solo, but I left with a family. That's what this Ladakh trip turned into. Shoutout to Stories by Foot for making it such a wholesome adventure.",
  },
  {
    id: "neha-kapoor",
    type: "google",
    name: "Neha Kapoor",
    rating: 5,
    timeAgo: "1mo ago",
    text: "From bamboo homestays to private rafting sessions, the itinerary was a perfect blend of thrill and serenity. Their crew felt like family by the end of the trip.",
  },
  {
    id: "ganesh-deshmukh",
    type: "google",
    name: "Ganesh Deshmukh",
    rating: 5,
    timeAgo: "3w ago",
    text: "If you're thinking about doing Ladakh—just do it with Nitin and his team. Everything was on point. The stay, the bikes, the food—zero stress and 100% fun.",
  },
  {
    id: "kabir-singh",
    type: "curated",
    name: "Kabir Singh",
    tag: "Adventure",
    text: "I have done a dozen driving trips, but none matched the precision of Stories by Foot. The lead marshals navigated blizzards like pros and kept morale sky high.",
  },
  {
    id: "gurleen-kaur",
    type: "google",
    name: "Gurleen Kaur",
    rating: 5,
    timeAgo: "2mo ago",
    text: "Exploring Meghalaya with Stories by Foot was like walking into a dream. The double-decker bridge treks, caves, and waterfalls—everything was magical. Can't wait to travel with you guys again!",
  },
  {
    id: "lara-dsouza",
    type: "google",
    name: "Lara Dsouza",
    rating: 5,
    timeAgo: "1mo ago",
    text: "Sunrise meditations, organic breakfasts, and mindful hikes. They curated every little detail so I could focus on teaching and soaking in the mountains.",
  },
  {
    id: "vishal-kumar",
    type: "curated",
    name: "Vishal Kumar",
    tag: "Comfortable",
    text: "Nitin curated the perfect Kashmir itinerary. Peaceful shikara rides, warm Kashmiri hospitality, and stunning meadows—it was straight out of a movie. Thanks, Stories by Foot!",
  },
  {
    id: "vikram-reddy",
    type: "google",
    name: "Vikram Reddy",
    rating: 5,
    timeAgo: "3mo ago",
    text: "Disconnecting from code and connecting with nature was exactly what I needed. The camel rides under starlit skies, bonfire stories, and the expertise of local guides made this journey truly magical.",
  },
  {
    id: "sumanth-reddy",
    type: "google",
    name: "Sumanth Reddy",
    rating: 5,
    timeAgo: "2mo ago",
    text: "Kedarnath was not just a trek—it was spiritual and transformative. The guides from Stories by Foot were incredibly helpful and knowledgeable. Nitin was there checking on everyone, which made us feel safe and cared for.",
  },
  {
    id: "priya-malhotra",
    type: "curated",
    name: "Priya Malhotra",
    tag: "Travel Guide",
    text: "As a travel writer, I've explored many regions, but the storytelling approach of Stories by Foot was exceptional. They don't just guide you through destinations, they unveil the soul of each place through authentic local connections.",
  },
  {
    id: "chinmay",
    type: "google",
    name: "Chinmay",
    rating: 5,
    timeAgo: "1mo ago",
    text: "Nitin and his team nailed it! From planning to execution, the Ladakh bike trip was seamless. We had the best views, smooth coordination, and great vibes throughout. Looking forward to more trips with Stories by Foot.",
  },
  {
    id: "shraddha",
    type: "google",
    name: "Shraddha",
    rating: 4,
    timeAgo: "2mo ago",
    text: "This was my second trip with Stories by Foot and once again, they nailed it. The Ladakh circuit was challenging but so rewarding. Our guide made sure everyone felt safe and taken care of.",
  },
  {
    id: "naveen-reddy",
    type: "curated",
    name: "Naveen Reddy",
    tag: "Friends",
    text: "I've done many trips, but this Ladakh ride was special. The guides were extremely helpful, and our group felt like a family. Would 100% recommend Stories by Foot if you're looking for something real and adventurous!",
  },
  {
    id: "firoz",
    type: "google",
    name: "Firoz",
    rating: 5,
    timeAgo: "3w ago",
    text: "Absolutely mind-blowing experience! Riding through the high passes of Ladakh with Stories by Foot was a dream come true. Everything was well-organized—from accommodations to food. Hats off to the team!",
  },
  {
    id: "aarohi-bhandari",
    type: "curated",
    name: "Aarohi Bhandari",
    tag: "Lifetime Experience",
    text: "My crew captured rhinos at dawn while the Stories by Foot team handled logistics, permits, and local storytellers. I never imagined adventure travel could feel this effortless.",
  },
];

const AuthorAvatar = () => (
  <img
    src="/logo-testimonials.png"
    alt="Stories by Foot"
    className="h-10 w-auto shrink-0 object-contain"
  />
);

const TestimonialsPage = () => {
  return (
    <div className="min-h-screen bg-white text-black">
      <SEO
        title="Traveler Stories & Reviews | Testimonials | Stories by Foot"
        description="Read reviews and stories from travelers who completed bike trips and road journeys in Ladakh, Spiti, Tawang, Bhutan, Nepal, and Meghalaya with Stories by Foot."
        keywords="stories by foot reviews, traveler testimonials, ladakh bike trip reviews, spiti valley road trip feedback"
      />
      <Navigation />

      <main>
        {/* Hero Banner - exact Contact / Support page design */}
        <section
          className="relative pt-[114px] pb-[96px] sm:pt-[124px] sm:pb-[112px] mb-10"
          style={{
            backgroundColor: "#DF8255",
          }}
        >
          {/* Subtle testimonials backdrop: oversized quote marks, stars & gentle waves */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <svg
              aria-hidden="true"
              viewBox="0 0 1440 426"
              preserveAspectRatio="none"
              className="h-full w-full"
            >
              {/* Soft flowing ribbon curves */}
              <path
                d="M-60,310 C280,220 520,390 860,290 C1140,210 1310,270 1500,200"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.14"
                strokeWidth="1.5"
              />
              <path
                d="M-60,120 C240,200 500,50 820,140 C1100,215 1290,100 1500,155"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.12"
                strokeWidth="1.5"
                strokeDasharray="6 8"
              />
              {/* Oversized subtle left & right quotation marks */}
              <text
                x="110"
                y="265"
                fill="#FFFFFF"
                fillOpacity="0.11"
                fontSize="260"
                fontFamily="Georgia, serif"
                fontWeight="700"
              >
                &ldquo;
              </text>
              <text
                x="1220"
                y="340"
                fill="#FFFFFF"
                fillOpacity="0.11"
                fontSize="260"
                fontFamily="Georgia, serif"
                fontWeight="700"
              >
                &rdquo;
              </text>
              {/* Subtle floating review stars */}
              <g fill="#FFFFFF" fillOpacity="0.22">
                <path d="M270 105l4 8 9 1-6.5 6 1.5 9-8-4.5-8 4.5 1.5-9-6.5-6 9-1z" />
                <path d="M1140 92l4.5 9 10 1.2-7.2 7 1.7 10-9-5-9 5 1.7-10-7.2-7 10-1.2z" />
                <path d="M1045 258l3 6 7 1-5 4.5 1.2 7-6.2-3.5-6.2 3.5 1.2-7-5-4.5 7-1z" />
                <path d="M365 272l2.8 5.6 6.2.8-4.5 4.3 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.5-4.3 6.2-.8z" />
              </g>
            </svg>
          </div>

          <div className="relative z-20 mx-auto flex max-w-[1128px] flex-col items-center justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-0">
            {/* Left Column: Big 120+ Stat & Google Rating (matching earlier Testimonials highlight) */}
            <div className="text-center lg:text-left">
              <div className="text-6xl font-bold leading-none tracking-[-0.025em] text-white drop-shadow-[0_4px_4px_rgba(0,0,0,0.08)] sm:text-7xl lg:text-[84px]">
                120+
              </div>
              <p className="mt-2 text-base font-normal leading-7 text-white/95 sm:text-lg">
                Traveler Stories &amp; Journeys
              </p>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-lg font-semibold leading-7 text-white lg:justify-start sm:text-xl">
                <span className="text-[#fde047]" aria-hidden="true">★</span>
                4.9+ on Google Reviews
              </p>
            </div>

            {/* Right Column: Headline, Description & CTAs */}
            <div className="max-w-xl text-center lg:text-left">
              <h1 className="text-[28px] font-bold leading-[1.15] text-white drop-shadow-[0_4px_4px_rgba(0,0,0,0.06)] sm:text-[40px] sm:leading-[44px]">
                Traveler Stories &amp; Reviews
              </h1>
              <p className="mt-3 text-[15px] font-normal leading-relaxed text-white/90 sm:text-[17px]">
                Real voices from travelers who&apos;ve turned their dream routes
                into unforgettable journeys with Stories by Foot.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
                <Link
                  to="/destinations"
                  className="inline-flex h-11 items-center justify-center rounded-full bg-white px-6 text-sm font-semibold text-[#1A1A1A] shadow-md transition-all hover:bg-primary hover:text-white hover:shadow-lg"
                >
                  Explore Trips »
                </Link>
                <a
                  href="#google-reviews"
                  className="inline-flex h-11 items-center justify-center rounded-full border border-white/80 bg-transparent px-6 text-sm font-medium text-white transition-colors hover:bg-white hover:text-[#1A1A1A]"
                >
                  Read Google Reviews
                </a>
              </div>
            </div>
          </div>

          {/* Gentle convex arch transitioning cleanly into white gallery below */}
          <div className="pointer-events-none absolute inset-x-0 -bottom-px overflow-hidden leading-none">
            <svg
              viewBox="0 0 1440 32"
              preserveAspectRatio="none"
              className="h-[24px] w-full sm:h-[28px]"
            >
              <path
                d="M0,32 C360,0 1080,0 1440,32 L1440,32 L0,32 Z"
                fill="#FFFFFF"
              />
            </svg>
          </div>
        </section>

        {/* Uniform 3-Column Photo Grid (leading above the reviews, matching live layout) */}
        <section className="bg-white px-4 pb-6 md:px-10 font-['Poppins',sans-serif]">
          <div className="mx-auto grid max-w-[1380px] grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {GALLERY_PHOTOS.map((photo, idx) => (
              <div
                key={photo.src}
                className="relative overflow-hidden rounded-xl bg-gray-100"
              >
                <img
                  src={photo.src}
                  alt={photo.alt}
                  className="block aspect-[16/10] w-full object-cover"
                  loading={idx < 3 ? "eager" : "lazy"}
                />
                {idx < 3 && (
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/35 via-white/10 to-transparent" />
                )}
                <span className="absolute left-3 top-3 rounded-full bg-black/45 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
                  Google
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 3-Column Masonry Text Reviews Below Photo Grid */}
        <section id="google-reviews" className="bg-white px-4 pb-20 md:px-10 font-['Poppins',sans-serif]">
          <div className="mx-auto max-w-[1380px] columns-1 gap-6 space-y-6 md:columns-2 lg:columns-3">
            {testimonials.map((item) =>
              item.type === "google" ? (
                <article
                  key={item.id}
                  className="break-inside-avoid rounded-2xl bg-[#fafafa] p-6 shadow-sm"
                >
                  <div className="mb-3 flex items-center">
                    <span className="rounded bg-blue-100 px-2 py-1 text-xs font-semibold text-blue-800">
                      Google
                    </span>
                    <span className="ml-auto text-xs font-normal text-gray-500">
                      {item.timeAgo}
                    </span>
                  </div>
                  <div className="mb-3 flex items-center gap-2">
                    <span className="text-lg leading-7 text-yellow-400">
                      {"★".repeat(item.rating)}
                      {"☆".repeat(5 - item.rating)}
                    </span>
                    <span className="text-xs font-medium text-gray-600">
                      {item.rating.toFixed(1)}
                    </span>
                  </div>
                  <p className="whitespace-pre-line text-base font-normal leading-relaxed text-black">
                    {item.text}
                  </p>
                  <div className="mt-5 flex items-center gap-3">
                    <AuthorAvatar />
                    <div>
                      <p className="text-sm font-semibold leading-5 text-black">
                        {item.name}
                      </p>
                      <p className="text-xs font-normal leading-4 text-black">
                        Google Review
                      </p>
                    </div>
                  </div>
                </article>
              ) : (
                <article
                  key={item.id}
                  className="break-inside-avoid rounded-2xl bg-[#fafafa] p-6 shadow-sm"
                >
                  <p className="whitespace-pre-line text-base font-normal leading-relaxed text-black">
                    {item.text}
                  </p>
                  <div className="mt-5 flex items-center gap-3">
                    <AuthorAvatar />
                    <div>
                      <p className="text-sm font-semibold leading-5 text-black">
                        {item.name}
                      </p>
                      <p className="text-xs font-normal leading-4 text-gray-600">
                        {item.tag}
                      </p>
                    </div>
                  </div>
                </article>
              )
            )}
          </div>
        </section>
      </main>
    </div>
  );
};

export default TestimonialsPage;