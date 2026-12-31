const HappyTravelersIcon = () => (
  <svg viewBox="0 0 64 64" className="w-16 h-16" fill="none" aria-hidden="true">
    {/* Left & right travelers */}
    <circle cx="17" cy="24" r="6" fill="#38BDF8" stroke="#0369A1" strokeWidth="1.8" />
    <path
      d="M7.5 47c0-5.5 4.2-9.5 9.5-9.5s9.5 4 9.5 9.5"
      fill="#BAE6FD"
      stroke="#0369A1"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle cx="47" cy="24" r="6" fill="#38BDF8" stroke="#0369A1" strokeWidth="1.8" />
    <path
      d="M37.5 47c0-5.5 4.2-9.5 9.5-9.5s9.5 4 9.5 9.5"
      fill="#BAE6FD"
      stroke="#0369A1"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    {/* Center lead traveler */}
    <circle cx="32" cy="21" r="8" fill="#0EA5E9" stroke="#0369A1" strokeWidth="2" />
    <path
      d="M28.8 21.8c.9 1.3 2 1.9 3.2 1.9s2.3-.6 3.2-1.9"
      stroke="#FFFFFF"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M19 52c0-7.2 5.8-12.5 13-12.5s13 5.3 13 12.5"
      fill="#0284C7"
      stroke="#0369A1"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

const TopRatedIcon = () => (
  <svg viewBox="0 0 64 64" className="w-16 h-16" fill="none" aria-hidden="true">
    <path
      d="M32 9l6.7 13.6 15 2.2-10.8 10.6 2.5 14.9L32 43.2 18.6 50.3l2.5-14.9L10.3 24.8l15-2.2L32 9z"
      fill="#F59E0B"
      stroke="#B45309"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path
      d="M32 16l4.2 8.7 9.6 1.4-6.9 6.8 1.6 9.5L32 37.9"
      fill="#FDE68A"
      fillOpacity="0.65"
    />
    <circle cx="53" cy="13" r="2.5" fill="#EA580C" />
    <circle cx="11" cy="49" r="2.2" fill="#F59E0B" />
  </svg>
);

const CuratedLoveIcon = () => (
  <svg viewBox="0 0 64 64" className="w-16 h-16" fill="none" aria-hidden="true">
    <path
      d="M32 53S11 40.5 11 25.8C11 18.1 17 12 24.2 12c4.1 0 7.8 2.1 7.8 5 0-2.9 3.7-5 7.8-5C47 12 53 18.1 53 25.8 53 40.5 32 53 32 53z"
      fill="#E11D48"
      stroke="#9F1239"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path
      d="M21 21.5c-2.2 1.5-3.4 3.9-3.2 6.6"
      stroke="#FECDD3"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <path
      d="M27.5 31l3 3 6.2-6.5"
      stroke="#FFFFFF"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const Support247Icon = () => (
  <svg viewBox="0 0 64 64" className="w-16 h-16" fill="none" aria-hidden="true">
    <path
      d="M14 34v-5a18 18 0 0 1 36 0v5"
      stroke="#4338CA"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <rect x="9" y="29" width="8.5" height="16" rx="4.25" fill="#6366F1" stroke="#4338CA" strokeWidth="2" />
    <rect x="46.5" y="29" width="8.5" height="16" rx="4.25" fill="#6366F1" stroke="#4338CA" strokeWidth="2" />
    <path
      d="M50 45v2.5a7 7 0 0 1-7 7h-7"
      stroke="#4338CA"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <circle cx="32" cy="54.5" r="3.2" fill="#10B981" />
    <path
      d="M32 21v10l6.5 3.8"
      stroke="#312E81"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const badges = [
  {
    icon: HappyTravelersIcon,
    title: "10K+",
    description: "Happy customers from 70+ countries all around.",
  },
  {
    icon: TopRatedIcon,
    title: "4.8/5",
    description: "Rated across Trip Advisor and Google.",
  },
  {
    icon: CuratedLoveIcon,
    title: "Curated with love",
    description: "Special curated Indian Itineraries for Indians.",
  },
  {
    icon: Support247Icon,
    title: "24/7 On-trip assistance",
    description: "We are always there to help you pre, post and on the trip.",
  },
];

const TrustBadges = () => {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-6 py-12 border-t border-border">
      {badges.map((badge, index) => (
        <div key={index} className="text-center">
          <div className="w-16 h-16 mx-auto mb-3 flex items-center justify-center">
            <badge.icon />
          </div>
          <h4 className="font-semibold text-foreground mb-1">{badge.title}</h4>
          <p className="text-sm text-muted-foreground">{badge.description}</p>
        </div>
      ))}
    </div>
  );
};

export default TrustBadges;
