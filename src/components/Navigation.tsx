import { useState, useRef, useEffect } from "react";
import { Menu, X, LogOut, ChevronDown, LayoutDashboard, HelpCircle } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "./ui/button";
import { CurrencyPicker } from "./CurrencyPicker";
import { LoginModal } from "./LoginModal";
import { useCurrency } from "@/context/CurrencyContext";
import { useAuth } from "@/context/AuthContext";
import logoImg from "@/assets/photopng.png";

const topBarLinks = [
  { name: "About Us", to: "/about" },
  { name: "Blogs", to: "/blog" },
  { name: "Careers", to: "/careers" },
  { name: "Contact Us", to: "/contact" },
];

const destinationDropdownItems = [
  { name: "All Destinations", to: "/destinations" },
  { name: "Ladakh", to: "/destinations/ladakh" },
  { name: "Zanskar", to: "/destinations/zanskar" },
  { name: "Tawang", to: "/destinations/tawang" },
  { name: "Bhutan", to: "/destinations/bhutan" },
  { name: "Nepal", to: "/destinations/nepal" },
  { name: "Meghalaya", to: "/destinations/meghalaya" },
];

const experiencesDropdownItems = [
  { name: "Our Services", to: "/services" },
  { name: "Testimonials", to: "/testimonials" },
  { name: "Careers", to: "/careers" },
];

const getFirstName = (fullName: string): string => {
  return fullName.trim().split(/\s+/)[0] || fullName;
};

const navLinkClass = (active: boolean) =>
  `relative py-1.5 text-[13px] font-semibold transition-colors ${
    active ? "text-[#2755b0]" : "text-[#111827] hover:text-[#2755b0]"
  }`;

const lightControlClass = "border-[#e2e8f0] bg-white text-[#111827] hover:bg-slate-50";

const Navigation = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<"destinations" | "experiences" | null>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const navDropdownRef = useRef<HTMLDivElement>(null);
  const { currency, setCurrencyWithRegion } = useCurrency();
  const { user, logout, isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
      if (navDropdownRef.current && !navDropdownRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const isActive = (path: string) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

  return (
    <header className="fixed inset-x-0 top-0 z-50 font-sans text-[#111827]">
      <div className="bg-[#2755b0] text-[13px] font-semibold text-white">
        <div className="mx-auto flex h-[42px] w-full max-w-[1400px] items-center justify-end gap-[26px] px-5">
          <Link to="/destinations" className="whitespace-nowrap no-underline text-white hover:text-white/85">
            Special Expedition Offers – Explore Now
          </Link>
          {topBarLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="hidden md:inline-flex whitespace-nowrap no-underline text-white hover:text-white/85"
            >
              {item.name}
            </Link>
          ))}
        </div>
      </div>

      <nav className="px-3 sm:px-5">
        <div className="mx-auto flex h-16 w-full max-w-[1400px] items-center justify-between gap-3 rounded-full border border-[#eef2f6] bg-white pl-4 pr-3 sm:pl-6 shadow-[0_10px_30px_#0000001f,0_1px_3px_#0000000f]">
          {/* Logo */}
          <Link to="/" onClick={() => setIsOpen(false)} className="flex shrink-0 items-center gap-2.5 no-underline group">
            <img
              src={logoImg}
              alt="Stories by Foot logo"
              className="h-9 w-auto sm:h-10 flex-shrink-0 object-contain"
            />
            <span className="font-serif text-xl sm:text-[22px] font-medium tracking-tight text-[#111827] whitespace-nowrap">
              Stories by <span className="text-[#F29938]">Foot</span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div ref={navDropdownRef} className="hidden lg:flex items-center gap-5 whitespace-nowrap">
            <Link to="/" className={navLinkClass(isActive("/"))}>
              Home
              <span
                className={`absolute bottom-0 left-0 h-[1.5px] bg-[#2755b0] transition-all duration-300 ${
                  isActive("/") ? "w-full" : "w-0"
                }`}
              />
            </Link>

            {/* Destinations Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenDropdown("destinations")}
              onMouseLeave={() => setOpenDropdown(null)}
            >
              <Link
                to="/destinations"
                className={`flex items-center gap-1.5 ${navLinkClass(isActive("/destinations"))}`}
              >
                Destinations
                <ChevronDown className="h-3.5 w-3.5 opacity-80" />
              </Link>
              {openDropdown === "destinations" && (
                <div className="absolute left-0 top-full pt-2 w-48 z-[100]">
                  <div className="bg-white border border-[#eef2f6] rounded-xl shadow-2xl py-2">
                    {destinationDropdownItems.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setOpenDropdown(null)}
                        className="block px-4 py-2 text-sm text-[#111827] hover:text-[#2755b0] hover:bg-slate-50 transition-colors"
                      >
                        {item.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Experiences Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenDropdown("experiences")}
              onMouseLeave={() => setOpenDropdown(null)}
            >
              <Link
                to="/services"
                className={`flex items-center gap-1.5 ${navLinkClass(
                  isActive("/services") || isActive("/testimonials")
                )}`}
              >
                Experiences
                <ChevronDown className="h-3.5 w-3.5 opacity-80" />
              </Link>
              {openDropdown === "experiences" && (
                <div className="absolute left-0 top-full pt-2 w-48 z-[100]">
                  <div className="bg-white border border-[#eef2f6] rounded-xl shadow-2xl py-2">
                    {experiencesDropdownItems.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setOpenDropdown(null)}
                        className="block px-4 py-2 text-sm text-[#111827] hover:text-[#2755b0] hover:bg-slate-50 transition-colors"
                      >
                        {item.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Link to="/blog" className={navLinkClass(isActive("/blog"))}>
              Blog
            </Link>

            <Link to="/about" className={navLinkClass(isActive("/about"))}>
              About
            </Link>

            <Link to="/contact" className={navLinkClass(isActive("/contact"))}>
              Contact
            </Link>
          </div>

          {/* Currency + Auth */}
          <div className="hidden lg:flex shrink-0 items-center gap-3">
            <CurrencyPicker value={currency} onChange={setCurrencyWithRegion} className={lightControlClass} />

            {isAuthenticated && user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center gap-2 whitespace-nowrap text-[#111827] hover:text-[#2755b0] text-[13px] font-semibold transition-colors px-3 py-2 rounded-lg hover:bg-slate-100"
                >
                  Hi, {getFirstName(user.fullName)}
                  <ChevronDown className={`h-4 w-4 transition-transform ${isUserMenuOpen ? "rotate-180" : ""}`} />
                </button>

                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white border border-[#eef2f6] rounded-xl shadow-2xl py-2 z-[100]">
                    <Link
                      to={isAdmin ? "/admin/dashboard" : "/dashboard"}
                      className="flex items-center gap-2 px-4 py-2 text-sm text-[#111827] hover:text-[#2755b0] hover:bg-slate-50 transition-colors"
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      {isAdmin ? "Admin Dashboard" : "Dashboard"}
                    </Link>
                    <Link
                      to="/support"
                      className="flex items-center gap-2 px-4 py-2 text-sm text-[#111827] hover:text-[#2755b0] hover:bg-slate-50 transition-colors"
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <HelpCircle className="h-4 w-4" />
                      Support & FAQ
                    </Link>
                    <hr className="border-slate-200 my-2" />
                    <button
                      onClick={() => {
                        logout();
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-4 py-2 text-sm text-red-500 hover:text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2"
                    >
                      <LogOut className="h-4 w-4" />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={() => setIsLoginModalOpen(true)}
                className="text-[13px] font-semibold text-[#111827] hover:text-[#2755b0] transition-colors"
              >
                Login
              </button>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="lg:hidden">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsOpen(!isOpen)}
              className="text-[#111827] hover:bg-slate-100"
              aria-label="Toggle menu"
            >
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </Button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isOpen && (
          <div className="lg:hidden pt-2 pb-4">
            <div className="px-3 pt-2 pb-4 space-y-1 bg-white border border-[#eef2f6] rounded-2xl mt-1 shadow-2xl">
              {[
                { name: "Home", to: "/" },
                { name: "Destinations", to: "/destinations" },
                { name: "Experiences & Services", to: "/services" },
                { name: "Testimonials", to: "/testimonials" },
                { name: "Blog", to: "/blog" },
                { name: "About", to: "/about" },
                { name: "Contact", to: "/contact" },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="block px-3 py-2 text-sm font-medium text-[#111827] hover:text-[#2755b0] hover:bg-slate-50 rounded-lg transition-colors"
                  onClick={() => setIsOpen(false)}
                >
                  {item.name}
                </Link>
              ))}

              <div className="px-3 pt-3 space-y-2.5 border-t border-slate-200 mt-2">
                <div className="flex items-center gap-2">
                  <CurrencyPicker value={currency} onChange={setCurrencyWithRegion} className={`flex-1 ${lightControlClass}`} />
                  {!isAuthenticated && user === null && (
                    <button
                      onClick={() => {
                        setIsLoginModalOpen(true);
                        setIsOpen(false);
                      }}
                      className="flex-none px-4 py-2 rounded-md bg-[#2755b0] text-white text-sm font-medium hover:bg-[#1f4594] transition-colors"
                    >
                      Login
                    </button>
                  )}
                </div>

                {isAuthenticated && user && (
                  <div className="space-y-1 pt-1">
                    <Link
                      to={isAdmin ? "/admin/dashboard" : "/dashboard"}
                      className="flex items-center gap-2 px-3 py-2 text-[#111827] hover:text-[#2755b0] hover:bg-slate-50 rounded-lg transition-colors text-sm"
                      onClick={() => setIsOpen(false)}
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      {isAdmin ? "Admin Dashboard" : "Dashboard"}
                    </Link>
                    <Link
                      to="/support"
                      className="flex items-center gap-2 px-3 py-2 text-[#111827] hover:text-[#2755b0] hover:bg-slate-50 rounded-lg transition-colors text-sm"
                      onClick={() => setIsOpen(false)}
                    >
                      <HelpCircle className="h-4 w-4" />
                      Support & FAQ
                    </Link>
                    <button
                      onClick={() => {
                        logout();
                        setIsOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-red-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors text-sm flex items-center gap-2"
                    >
                      <LogOut className="h-4 w-4" />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </nav>

      <LoginModal isOpen={isLoginModalOpen} onClose={() => setIsLoginModalOpen(false)} />
    </header>
  );
};

export default Navigation;
