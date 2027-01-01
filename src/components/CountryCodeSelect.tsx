import { useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { COUNTRY_CODES, type CountryOption } from "@/lib/countryCodes";
import { cn } from "@/lib/utils";

interface CountryCodeSelectProps {
  value: CountryOption;
  onChange: (country: CountryOption) => void;
  triggerClassName?: string;
  formatTriggerLabel?: (country: CountryOption) => string;
}

export function CountryCodeSelect({
  value,
  onChange,
  triggerClassName,
  formatTriggerLabel,
}: CountryCodeSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filtered = COUNTRY_CODES.filter((c) =>
    `${c.name} ${c.code} ${c.dial}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setSearch("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex h-10 items-center gap-1.5 min-w-fit rounded-md border border-input bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent",
            triggerClassName
          )}
        >
          <span>{formatTriggerLabel ? formatTriggerLabel(value) : value.dial}</span>
          <ChevronDown className="h-4 w-4 text-gray-500 shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-56 p-0 rounded-xl shadow-xl border border-gray-200 bg-white z-[150] overflow-hidden"
        align="start"
        onOpenAutoFocus={(e) => {
          if (typeof window !== "undefined" && (window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768)) {
            e.preventDefault();
          }
        }}
      >
        <div>
          <div className="p-2 pb-1.5">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search country..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-gray-50 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          <div
            className="max-h-56 overflow-y-auto px-2 pb-2"
            onWheel={(e) => e.stopPropagation()}
          >
            {filtered.length > 0 ? (
              filtered.map((country) => (
                <button
                  key={country.code}
                  type="button"
                  onClick={() => {
                    onChange(country);
                    setOpen(false);
                    setSearch("");
                  }}
                  className={`w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-blue-50 hover:text-blue-700 transition-colors flex items-center justify-between ${
                    value.code === country.code
                      ? "bg-blue-50 font-semibold text-blue-700"
                      : "text-gray-900"
                  }`}
                >
                  <span>{country.name}</span>
                  <span className="text-gray-500">{country.dial}</span>
                </button>
              ))
            ) : (
              <div className="px-3 py-6 text-sm text-gray-500 text-center">
                No countries found
              </div>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
