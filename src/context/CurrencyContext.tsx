import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CURRENCIES, formatNumberAsCurrency, getCurrencyByCode, type Currency } from "@/lib/currency";
import { getRegionPricing, type RegionPricing } from "@/lib/pricing";
import { detectUserRegion, saveRegionPreference, getRegionFromCurrency } from "@/lib/region";

const STORAGE_KEY = "sb_currency";
const CACHE_KEY = "sb_currency_rates_cache";
const CACHE_EXPIRY_MS = 1000 * 60 * 60; // 1 hour

type RatesMap = Record<string, number>;

interface CachedRates {
  rates: RatesMap;
  timestamp: number;
  apiSource: string;
}

type CurrencyContextValue = {
  currency: string;
  setCurrency: (code: string) => void;
  /** Set currency and infer + save region from currency selection */
  setCurrencyWithRegion: (code: string) => void;
  region: string;
  regionPricing: RegionPricing;
  detectedRegion: string;
  isIndianUser: boolean;
  internationalMarkupMultiplier: number;
  packagePriceOverrides: Record<string, number>;
  oldPriceOverrides: Record<string, number>;
  bikePriceOverrides: Record<string, Record<string, { solo?: number; "dual-sharing"?: number; "seat-in-backup"?: number }>>;
  packageMarkups: Record<string, number>;
  destinationMarkups: Record<string, number>;
  gstOverrides: Record<string, number>;
  getMarkupMultiplierForPackage: (packageSlug?: string, destinationName?: string) => number;
  getEffectivePackagePrice: (packageSlug: string | undefined, fallbackPrice: number) => number;
  getEffectiveOldPrice: (packageSlug: string | undefined, fallbackOldPrice: number) => number;
  getEffectiveGstPercent: (packageSlug?: string | null) => number;
  getPerPersonGstLabel: (packageSlug?: string | null) => string;
  getEffectiveBikePrice: (
    packageSlug: string | undefined,
    bikeId: string | undefined,
    seatingPreference: "solo" | "dual-sharing" | "seat-in-backup",
    fallbackPrice: number
  ) => number;
  formatPackagePrice: (
    packageSlug: string | undefined,
    fallbackPrice: number,
    destinationName?: string,
    opts?: { maximumFractionDigits?: number; fromCurrency?: string; useBaseOverride?: boolean }
  ) => string;
  refreshPricing: (force?: boolean) => Promise<void>;
  convertPrice: (basePrice: number, fromCurrency?: string) => number;
  formatPrice: (basePrice: number, opts?: { maximumFractionDigits?: number; fromCurrency?: string }) => string;
  rates: RatesMap;
  isLoading: boolean;
  lastUpdated?: string;
  cacheStatus?: string;
};

const CurrencyContext = createContext<CurrencyContextValue | undefined>(undefined);

// Emergency fallback rates (as safety net)
const EMERGENCY_RATES: RatesMap = {
  INR: 1,
  USD: 83.5,
  EUR: 90.2,
  GBP: 104.5,
  AED: 22.75,
  SGD: 62.0,
  AUD: 54.0,
  CAD: 61.5,
  JPY: 0.57,
  CNY: 11.5,
  CHF: 93.0,
  HKD: 10.75,
  NZD: 50.5,
  SEK: 7.9,
  NOK: 7.9,
  DKK: 12.1,
  ZAR: 4.6,
  THB: 2.37,
  MYR: 18.0,
  IDR: 0.0053,
  LKR: 0.31,
  BHD: 221.5,
  QAR: 22.9,
  OMR: 216.5,
  KWD: 271.0,
  SAR: 22.2,
  BRL: 17.0,
  MXN: 17.2,
  EGP: 3.2,
  PKR: 0.36,
  BDT: 0.79,
};

function getCachedRates(): CachedRates | null {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) return null;
    const parsed = JSON.parse(cached) as CachedRates;
    const age = Date.now() - parsed.timestamp;
    if (age > CACHE_EXPIRY_MS) {
      console.log("[CACHE] Cache expired, fetching fresh rates");
      return null;
    }
    const ageSeconds = Math.round(age / 1000);
    console.log(`[CACHE] Using cached rates from ${parsed.apiSource} (${ageSeconds} sec old)`);
    return parsed;
  } catch {
    return null;
  }
}

function setCachedRates(rates: RatesMap, apiSource: string): void {
  try {
    const cache: CachedRates = {
      rates,
      timestamp: Date.now(),
      apiSource,
    };
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    console.log(`[CACHE] Saved fresh rates from ${apiSource}`);
  } catch {
    console.log("[CACHE] Failed to save rates to localStorage");
  }
}

async function fetchExchangeRates(baseCurrency: string, signal?: AbortSignal): Promise<{
  rates: RatesMap;
  date?: string;
  apiSource: string;
}> {
  // Check cache first
  const cached = getCachedRates();
  if (cached) {
    return { rates: cached.rates, apiSource: cached.apiSource };
  }

  // Primary API: open.er-api.com (CORS-friendly, no API key required)
  try {
    const res = await fetch(`https://open.er-api.com/v6/latest/${baseCurrency}`, { signal });
    if (res.ok) {
      const data = await res.json();
      if (data && data.rates && Object.keys(data.rates).length > 0) {
        const rates = data.rates as RatesMap;
        // Include base currency with rate 1
        rates[baseCurrency] = 1;
        setCachedRates(rates, "open.er-api.com");
        return { rates, apiSource: "open.er-api.com" };
      }
    }
  } catch (error) {
    console.log("[API] ✗ open.er-api.com failed:", error instanceof Error ? error.message : String(error));
  }

  // Final fallback: emergency rates
  const emergencyWithBase = { ...EMERGENCY_RATES };
  emergencyWithBase[baseCurrency] = 1;
  return { rates: emergencyWithBase, apiSource: "emergency-fallback" };
}

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  // Start with empty string - don't show any currency until region is detected
  // This prevents showing wrong prices to international users
  const [currency, setCurrencyState] = useState<string>("");
  const [detectedRegion, setDetectedRegion] = useState<string>("");
  const [isRegionLoaded, setIsRegionLoaded] = useState(false);

  // Detect region on mount, then set currency based on region
  useEffect(() => {
    detectUserRegion().then((detected) => {
      setDetectedRegion(detected);
      setIsRegionLoaded(true);

      // Get the saved currency preference (if any)
      let savedCurrency = "";
      try {
        savedCurrency = localStorage.getItem(STORAGE_KEY) || "";
      } catch {
        // localStorage not available
      }

      // Priority:
      // 1. If user explicitly saved a currency preference AND region hasn't changed, use it
      // 2. Otherwise, use region's base currency (this handles IP changes - e.g., traveling)

      // Use saved currency only if we have the same detected region
      // This way: India user traveling to USA will see USD, not cached INR
      const savedRegion = localStorage.getItem("sb_region");
      const useLocalStorageCurrency = savedCurrency && savedRegion === detected;

      if (useLocalStorageCurrency) {
        setCurrencyState(savedCurrency);
        console.log(`[CURRENCY INIT] Using saved currency: ${savedCurrency} (region still: ${detected})`);
      } else {
        // Use region's base currency - this is most reliable
        const regionPricing = getRegionPricing(detected);
        setCurrencyState(regionPricing.baseCurrency);
        console.log(`[CURRENCY INIT] Using region default: ${regionPricing.baseCurrency} (detected: ${detected})`);
      }
    });
  }, []);

  const [internationalMarkupMultiplier, setInternationalMarkupMultiplier] = useState(1.5);
  const [packagePriceOverrides, setPackagePriceOverrides] = useState<Record<string, number>>({});
  const [oldPriceOverrides, setOldPriceOverrides] = useState<Record<string, number>>({});
  const [bikePriceOverrides, setBikePriceOverrides] = useState<
    Record<string, Record<string, { solo?: number; "dual-sharing"?: number; "seat-in-backup"?: number }>>
  >({});
  const [packageMarkups, setPackageMarkups] = useState<Record<string, number>>({});
  const [destinationMarkups, setDestinationMarkups] = useState<Record<string, number>>({});
  const [gstOverrides, setGstOverrides] = useState<Record<string, number>>({});
  const [defaultGstPercent, setDefaultGstPercent] = useState<number>(5);

  const lastPricingFetchRef = useRef(0);

  const applyPricingPayload = useCallback((pricing: any) => {
    if (!pricing || typeof pricing !== "object") return;
    if (typeof pricing.markupMultiplier === "number" && pricing.markupMultiplier >= 1) {
      setInternationalMarkupMultiplier(pricing.markupMultiplier);
    }
    if (typeof pricing.defaultGstPercent === "number" && pricing.defaultGstPercent >= 0) {
      setDefaultGstPercent(pricing.defaultGstPercent);
    }
    if (pricing.overrides && typeof pricing.overrides === "object") {
      setPackagePriceOverrides(pricing.overrides);
    }
    if (pricing.oldPriceOverrides && typeof pricing.oldPriceOverrides === "object") {
      setOldPriceOverrides(pricing.oldPriceOverrides);
    }
    if (pricing.bikePriceOverrides && typeof pricing.bikePriceOverrides === "object") {
      setBikePriceOverrides(pricing.bikePriceOverrides);
    }
    if (pricing.packageMarkups && typeof pricing.packageMarkups === "object") {
      setPackageMarkups(pricing.packageMarkups);
    }
    if (pricing.destinationMarkups && typeof pricing.destinationMarkups === "object") {
      setDestinationMarkups(pricing.destinationMarkups);
    }
    if (pricing.gstOverrides && typeof pricing.gstOverrides === "object") {
      setGstOverrides(pricing.gstOverrides);
    }
  }, []);

  // Load admin-configured international markup & package/destination/bike overrides from in-memory API
  const refreshPricing = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && now - lastPricingFetchRef.current < 30_000) {
      return;
    }
    lastPricingFetchRef.current = now;

    try {
      const res = await fetch("/api/pricing", { cache: "no-store" });
      if (!res.ok) return;
      const pricing = await res.json();
      applyPricingPayload(pricing);
    } catch {
      // Keep current cached pricing state on transient network failure
    }
  }, [applyPricingPayload]);

  useEffect(() => {
    void refreshPricing(true);

    // Subscribe to real-time SSE updates so open tabs reflect pricing changes instantly without refresh
    let eventSource: EventSource | null = null;
    if (typeof window !== "undefined" && typeof EventSource !== "undefined") {
      try {
        eventSource = new EventSource("/api/pricing/stream");
        eventSource.addEventListener("pricing-updated", (event) => {
          try {
            const payload = JSON.parse((event as MessageEvent).data);
            applyPricingPayload(payload);
          } catch {
            // Ignore malformed SSE payload
          }
        });
      } catch {
        eventSource = null;
      }
    }

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshPricing(false);
      }
    };
    const handleFocus = () => {
      void refreshPricing(false);
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleFocus);
    return () => {
      eventSource?.close();
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleFocus);
    };
  }, [refreshPricing, applyPricingPayload]);

  const isIndianUser = detectedRegion === "IN";

  const getMarkupMultiplierForPackage = useCallback(
    (packageSlug?: string, destinationName?: string) => {
      if (isIndianUser) return 1;
      const slugLower = packageSlug ? packageSlug.toLowerCase() : "";
      if (slugLower && typeof packageMarkups[slugLower] === "number") {
        return 1 + packageMarkups[slugLower] / 100;
      }
      const destLower = destinationName ? destinationName.trim().toLowerCase() : "";
      if (destLower && typeof destinationMarkups[destLower] === "number") {
        return 1 + destinationMarkups[destLower] / 100;
      }
      return internationalMarkupMultiplier;
    },
    [isIndianUser, packageMarkups, destinationMarkups, internationalMarkupMultiplier]
  );
  const regionPricing = useMemo(() => getRegionPricing(detectedRegion), [detectedRegion]);

  // Always use INR as base currency for exchange rate fetching
  const { data, isLoading } = useQuery({
    queryKey: ["fx-rates", "INR"],
    queryFn: ({ signal }) => fetchExchangeRates("INR", signal),
    staleTime: 1000 * 60 * 60, // 1 hour
    refetchInterval: 1000 * 60 * 5, // refresh every 5 minutes
    refetchOnWindowFocus: false,
    enabled: isRegionLoaded, // Only fetch after region is detected
  });

  const rates: RatesMap = useMemo(() => {
    const map: RatesMap = { INR: 1 };
    if (data?.rates) {
      for (const [code, rate] of Object.entries(data.rates)) {
        if (typeof rate === "number" && rate > 0) {
          map[code] = rate;
        }
      }
    }
    const ratesLog = Object.entries(map)
      .slice(0, 5)
      .map(([code, rate]) => `${code}=${rate}`)
      .join(" ");
    console.log(
      `[RATES MAP] Built from ${data?.apiSource || "unknown"} (base: INR) | ${ratesLog}${Object.keys(map).length > 5 ? " ..." : ""}`
    );
    return map;
  }, [data]);

  const setCurrency = useCallback((code: string) => {
    const exists = CURRENCIES.some((c) => c.code === code);
    if (exists) {
      setCurrencyState(code);
      try {
        localStorage.setItem(STORAGE_KEY, code);
      } catch {
        // localStorage not available (privacy mode, etc)
      }
    }
  }, []);

  const setCurrencyWithRegion = useCallback((code: string) => {
    const exists = CURRENCIES.some((c) => c.code === code);
    if (exists) {
      setCurrencyState(code);
      try {
        localStorage.setItem(STORAGE_KEY, code);

        // Infer region from currency and save it
        const inferredRegion = getRegionFromCurrency(code);
        if (inferredRegion) {
          saveRegionPreference(inferredRegion);
          // Update the detected region state immediately so UI reflects the change
          setDetectedRegion(inferredRegion);
          console.log(`[CURRENCY] Selected ${code}, inferred region: ${inferredRegion}`);
        } else {
          console.log(`[CURRENCY] Selected ${code}, but region inference failed`);
        }
      } catch (err) {
        console.log("[CURRENCY] Error saving currency/region preference:", err);
      }
    }
  }, []);

  const getEffectivePackagePrice = useCallback(
    (packageSlug: string | undefined, fallbackPrice: number) => {
      if (packageSlug) {
        const override = packagePriceOverrides[packageSlug.toLowerCase()];
        if (typeof override === "number" && Number.isFinite(override) && override >= 0) {
          return override;
        }
      }
      return fallbackPrice;
    },
    [packagePriceOverrides]
  );

  const getEffectiveOldPrice = useCallback(
    (packageSlug: string | undefined, fallbackOldPrice: number) => {
      if (packageSlug) {
        const key = packageSlug.toLowerCase();
        if (Object.prototype.hasOwnProperty.call(oldPriceOverrides, key)) {
          const override = oldPriceOverrides[key];
          if (typeof override === "number" && Number.isFinite(override) && override >= 0) {
            return override; // 0 explicitly hides the cut price
          }
        }
      }
      return fallbackOldPrice;
    },
    [oldPriceOverrides]
  );

  const getEffectiveGstPercent = useCallback(
    (packageSlug?: string | null) => {
      if (packageSlug) {
        const key = packageSlug.toLowerCase();
        if (Object.prototype.hasOwnProperty.call(gstOverrides, key)) {
          const override = gstOverrides[key];
          if (typeof override === "number" && Number.isFinite(override) && override >= 0) {
            return override; // 0 explicitly hides "+ X% GST"
          }
        }
      }
      return defaultGstPercent;
    },
    [gstOverrides, defaultGstPercent]
  );

  const getPerPersonGstLabel = useCallback(
    (packageSlug?: string | null) => {
      const gst = getEffectiveGstPercent(packageSlug);
      return gst > 0 ? `per person + ${gst}% GST` : "per person";
    },
    [getEffectiveGstPercent]
  );

  const getEffectiveBikePrice = useCallback(
    (
      packageSlug: string | undefined,
      bikeId: string | undefined,
      seatingPreference: "solo" | "dual-sharing" | "seat-in-backup",
      fallbackPrice: number
    ) => {
      if (packageSlug && bikeId) {
        const pkgBikes = bikePriceOverrides[packageSlug.toLowerCase()];
        const bikeOverride = pkgBikes?.[bikeId] || pkgBikes?.[bikeId.toLowerCase()];
        const val = bikeOverride?.[seatingPreference];
        if (typeof val === "number" && Number.isFinite(val) && val > 0) {
          return val;
        }
      }
      return fallbackPrice;
    },
    [bikePriceOverrides]
  );

  const formatPackagePrice = useCallback(
    (
      packageSlug: string | undefined,
      fallbackPrice: number,
      destinationName?: string,
      opts?: { maximumFractionDigits?: number; fromCurrency?: string; useBaseOverride?: boolean }
    ) => {
      const effectiveBase =
        opts?.useBaseOverride === false
          ? fallbackPrice
          : getEffectivePackagePrice(packageSlug, fallbackPrice);
      const markupMultiplier = getMarkupMultiplierForPackage(packageSlug, destinationName);
      const adjustedBasePrice = effectiveBase * markupMultiplier;
      const sourceCurrency = opts?.fromCurrency || "INR";
      const sourceRate = rates[sourceCurrency] ?? 1;
      const targetRate = rates[currency] ?? 1;
      const converted = (adjustedBasePrice / sourceRate) * targetRate;
      return formatNumberAsCurrency(converted, currency, opts?.maximumFractionDigits ?? 0);
    },
    [getEffectivePackagePrice, getMarkupMultiplierForPackage, rates, currency]
  );

  const convertPrice = useCallback(
    (basePrice: number, fromCurrency?: string) => {
      if (!Number.isFinite(basePrice)) return 0;

      // Apply live admin-configured markup for non-Indian / unknown regions (default 1.5x = +50%)
      const shouldApplyMarkup = !isIndianUser;
      const adjustedBasePrice = shouldApplyMarkup ? basePrice * internationalMarkupMultiplier : basePrice;

      // Always use INR as the source currency
      const sourceCurrency = fromCurrency || "INR";
      const sourceRate = rates[sourceCurrency] ?? 1;
      const targetRate = rates[currency] ?? 1;

      const converted = (adjustedBasePrice / sourceRate) * targetRate;
      console.log(
        `[CONVERSION] ${adjustedBasePrice} ${sourceCurrency} (rate: ${sourceRate}) → ${currency} (rate: ${targetRate}) = ${converted} [markup: ${shouldApplyMarkup ? `${internationalMarkupMultiplier}x` : "none"}] [region: ${detectedRegion}]`
      );
      return converted;
    },
    [currency, rates, isIndianUser, detectedRegion, internationalMarkupMultiplier]
  );

  const formatPrice = useCallback(
    (basePrice: number, opts?: { maximumFractionDigits?: number; fromCurrency?: string }) => {
      const value = convertPrice(basePrice, opts?.fromCurrency);
      return formatNumberAsCurrency(value, currency, opts?.maximumFractionDigits ?? 0);
    },
    [convertPrice, currency]
  );

  const value: CurrencyContextValue = {
    currency,
    setCurrency,
    setCurrencyWithRegion,
    region: detectedRegion,
    regionPricing,
    detectedRegion,
    isIndianUser,
    internationalMarkupMultiplier,
    packagePriceOverrides,
    oldPriceOverrides,
    bikePriceOverrides,
    packageMarkups,
    destinationMarkups,
    gstOverrides,
    getMarkupMultiplierForPackage,
    getEffectivePackagePrice,
    getEffectiveOldPrice,
    getEffectiveGstPercent,
    getPerPersonGstLabel,
    getEffectiveBikePrice,
    formatPackagePrice,
    refreshPricing,
    convertPrice,
    formatPrice,
    rates,
    isLoading: isLoading || !isRegionLoaded,
    lastUpdated: data?.date,
    cacheStatus: data?.apiSource,
  };

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error("useCurrency must be used within CurrencyProvider");
  return ctx;
}

/**
 * Parse a price string to a number
 * Handles formats like "₹38,500", "$129", etc.
 */
export function parsePrice(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const numeric = value.replace(/[^0-9.]/g, "");
  if (!numeric) return undefined;
  const parsed = Number(numeric);
  return Number.isNaN(parsed) ? undefined : parsed;
}

/**
 * Alias for backwards compatibility
 */
export function parseINRStringToNumber(value: string): number | undefined {
  return parsePrice(value);
}