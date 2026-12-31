import { Link } from "react-router-dom";
import Navigation from "@/components/Navigation";
import SEO from "@/components/SEO";
import { testimonials } from "@/data/testimonialsData";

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
          className="relative pt-[114px] pb-[110px] sm:pt-[124px] sm:pb-[128px]"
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

          <div className="relative z-20 mx-auto max-w-[1128px] px-4 text-center sm:px-6 lg:px-0">
            <h1 className="text-[28px] font-bold leading-[1.15] text-white drop-shadow-[0_4px_4px_rgba(0,0,0,0.06)] sm:text-[40px] sm:leading-[44px]">
              Traveler Stories &amp; Reviews
            </h1>
            <p className="mx-auto mt-3 max-w-2xl text-[15px] font-normal leading-relaxed text-white/90 sm:text-[17px]">
              Real voices from travelers who&apos;ve turned their dream routes
              into unforgettable journeys with Stories by Foot.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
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

        {/* Floating Stat Card overlapping the Hero & Gallery transition */}
        <div className="relative z-30 -mt-12 mb-10 px-4 sm:-mt-14 md:px-10">
          <div className="mx-auto max-w-[700px] rounded-2xl border border-gray-100 bg-white px-6 py-5 shadow-[0_14px_38px_rgba(0,0,0,0.08)] sm:px-8 sm:py-6">
            <div className="grid grid-cols-1 divide-y divide-gray-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="flex flex-col items-center justify-center pb-4 text-center sm:pb-0 sm:pr-6">
                <div className="inline-flex items-center text-4xl font-bold leading-none tracking-tight text-[#1A1A1A] sm:text-[42px]">
                  <span>120</span>
                  <span className="ml-0.5 -translate-y-[0.06em]">+</span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-gray-600 sm:text-[15px]">
                  Traveler Stories &amp; Journeys
                </p>
              </div>
              <div className="flex flex-col items-center justify-center pt-4 text-center sm:pl-6 sm:pt-0">
                <div className="inline-flex items-center gap-1.5 text-4xl font-bold leading-none tracking-tight text-[#1A1A1A] sm:text-[42px]">
                  <span className="text-3xl text-[#facc15] sm:text-[34px]" aria-hidden="true">★</span>
                  <span>4.9</span>
                  <span className="-ml-1 -translate-y-[0.06em]">+</span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-gray-600 sm:text-[15px]">
                  on Google Reviews
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Top 3-Column Photo Row leading into mixed masonry */}
        <section className="bg-white px-4 pb-6 md:px-10 font-['Poppins',sans-serif]">
          <div className="mx-auto grid max-w-[1380px] grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {GALLERY_PHOTOS.slice(0, 3).map((photo) => (
              <div
                key={photo.src}
                className="relative overflow-hidden rounded-xl bg-gray-100"
              >
                <img
                  src={photo.src}
                  alt={photo.alt}
                  className="block aspect-[16/10] w-full object-cover"
                  loading="eager"
                />
                <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/35 via-white/10 to-transparent" />
                <span className="absolute left-3 top-3 rounded-full bg-black/45 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
                  Google
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 3-Column Masonry Text Reviews with Interleaved Photos */}
        <section id="google-reviews" className="bg-white px-4 pb-20 md:px-10 font-['Poppins',sans-serif]">
          <div className="mx-auto max-w-[1380px] columns-1 gap-6 space-y-6 md:columns-2 lg:columns-3">
            {testimonials.map((item, idx) => {
              const photoSlot =
                idx > 0 && idx % 12 === 0
                  ? GALLERY_PHOTOS[(3 + Math.floor(idx / 12) - 1) % GALLERY_PHOTOS.length]
                  : null;

              const reviewCard =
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
                );

              if (!photoSlot) return reviewCard;

              return (
                <div key={`${item.id}-with-photo`} className="contents">
                  {reviewCard}
                  <div className="relative break-inside-avoid overflow-hidden rounded-xl bg-gray-100">
                    <img
                      src={photoSlot.src}
                      alt={photoSlot.alt}
                      className="block aspect-[16/10] w-full object-cover"
                      loading="lazy"
                    />
                    <span className="absolute left-3 top-3 rounded-full bg-black/45 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
                      Google
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};

export default TestimonialsPage;