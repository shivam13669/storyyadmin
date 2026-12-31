import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CATALOG_PATH = path.join(__dirname, '..', 'data', 'packageCatalog.json');
const DEFAULT_INTERNATIONAL_MARKUP_PERCENT = 50;
const DEFAULT_GST_PERCENT = 5;
const MARKUP_SETTING_KEY = 'international_markup_percent';

// Live in-memory overrides loaded from DB at startup and refreshed on admin update (0 ms DB overhead per request)
let internationalMarkupPercent = DEFAULT_INTERNATIONAL_MARKUP_PERCENT;
const priceOverrideMap = new Map();       // slug (lower) -> basePrice
const oldPriceOverrideMap = new Map();    // slug (lower) -> oldPrice (strikethrough cut price)
const packageMarkupMap = new Map();       // slug (lower) -> markupPercent
const gstPercentOverrideMap = new Map();  // slug (lower) -> gstPercent (0 hides "+ X% GST")
const bikePriceOverrideMap = new Map();   // slug (lower) -> { [bikeId]: { solo?, 'dual-sharing'?, 'seat-in-backup'? } }
const destinationMarkupMap = new Map();   // destinationName (lower) -> markupPercent

const LANGUAGE_REGION_MAP = {
  hi: 'IN',
  'en-IN': 'IN',
  mr: 'IN',
  ta: 'IN',
  te: 'IN',
  kn: 'IN',
  ml: 'IN',
  gu: 'IN',
  bn: 'IN',
  pa: 'IN',
  'en-US': 'US',
  en: 'US',
  'en-GB': 'GB',
  'en-AU': 'AU',
  fr: 'FR',
  de: 'DE',
  es: 'ES',
  ja: 'JP',
  zh: 'CN',
};

// Load trusted package pricing catalog once at startup into O(1) lookup Maps (0 ms DB overhead)
const catalogBySlug = new Map();
const catalogByName = new Map();

function loadCatalog() {
  try {
    const raw = fs.readFileSync(CATALOG_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    for (const pkg of parsed.packages || []) {
      const bikeMap = new Map();
      for (const bike of pkg.bikes || []) {
        if (bike.id) {
          bikeMap.set(String(bike.id).toLowerCase(), bike);
        }
      }
      const entry = {
        ...pkg,
        bikeMap,
      };
      if (pkg.slug) {
        catalogBySlug.set(String(pkg.slug).toLowerCase(), entry);
      }
      if (pkg.name) {
        catalogByName.set(String(pkg.name).trim().toLowerCase(), entry);
      }
    }
  } catch (error) {
    console.error('[PRICING] Failed to load packageCatalog.json:', error.message);
  }
}

loadCatalog();

/**
 * Detect user's region/country purely from server-side headers.
 * Manual ?region= override is ONLY allowed outside production.
 */
export function detectRegionFromRequest(req) {
  if (process.env.NODE_ENV !== 'production') {
    const queryRegion = req.query?.region;
    if (queryRegion && typeof queryRegion === 'string' && /^[a-z]{2}$/i.test(queryRegion.trim())) {
      return queryRegion.trim().toUpperCase();
    }
  }

  // Priority 1: Vercel Edge Network header
  const vercelCountry = req.headers?.['x-vercel-ip-country'];
  if (vercelCountry && typeof vercelCountry === 'string' && /^[a-z]{2}$/i.test(vercelCountry.trim())) {
    return vercelCountry.trim().toUpperCase();
  }

  // Priority 2: Cloudflare header
  const cloudflareCountry = req.headers?.['cf-ipcountry'];
  if (cloudflareCountry && typeof cloudflareCountry === 'string' && /^[a-z]{2}$/i.test(cloudflareCountry.trim())) {
    return cloudflareCountry.trim().toUpperCase();
  }

  // Priority 3: Accept-Language header in production
  if (process.env.NODE_ENV === 'production') {
    const acceptLanguage = String(req.headers?.['accept-language'] || '');
    const primaryLanguage = acceptLanguage.split(',')[0].trim().split(';')[0];
    if (LANGUAGE_REGION_MAP[primaryLanguage]) {
      return LANGUAGE_REGION_MAP[primaryLanguage];
    }
  }

  return null;
}

/**
 * Load admin-configured price overrides and international markup % from DB into memory.
 */
export async function refreshPricingCache(db) {
  if (!db) return;
  try {
    if (typeof db.getPackagePriceOverrides === 'function') {
      const overrides = await db.getPackagePriceOverrides();
      priceOverrideMap.clear();
      oldPriceOverrideMap.clear();
      packageMarkupMap.clear();
      gstPercentOverrideMap.clear();
      bikePriceOverrideMap.clear();
      for (const row of overrides) {
        if (!row.slug) continue;
        const key = String(row.slug).toLowerCase();
        if (row.basePrice !== null && row.basePrice !== undefined && Number.isFinite(row.basePrice) && row.basePrice >= 0) {
          priceOverrideMap.set(key, Math.round(row.basePrice));
        }
        if (row.oldPrice !== null && row.oldPrice !== undefined && Number.isFinite(row.oldPrice) && row.oldPrice >= 0) {
          oldPriceOverrideMap.set(key, Math.round(row.oldPrice));
        }
        if (row.markupPercent !== null && row.markupPercent !== undefined && Number.isFinite(row.markupPercent) && row.markupPercent >= 0 && row.markupPercent <= 500) {
          packageMarkupMap.set(key, row.markupPercent);
        }
        if (row.gstPercent !== null && row.gstPercent !== undefined && Number.isFinite(row.gstPercent) && row.gstPercent >= 0 && row.gstPercent <= 100) {
          gstPercentOverrideMap.set(key, row.gstPercent);
        }
        if (row.bikePrices && typeof row.bikePrices === 'object') {
          bikePriceOverrideMap.set(key, row.bikePrices);
        }
      }
    }
    if (typeof db.getDestinationMarkupOverrides === 'function') {
      const destOverrides = await db.getDestinationMarkupOverrides();
      destinationMarkupMap.clear();
      for (const row of destOverrides) {
        if (row.destinationName && Number.isFinite(row.markupPercent) && row.markupPercent >= 0 && row.markupPercent <= 500) {
          destinationMarkupMap.set(String(row.destinationName).trim().toLowerCase(), row.markupPercent);
        }
      }
    }
    if (typeof db.getPricingSettings === 'function') {
      const settings = await db.getPricingSettings();
      const rawMarkup = settings?.[MARKUP_SETTING_KEY];
      if (rawMarkup !== undefined) {
        const parsed = Number(rawMarkup);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 500) {
          internationalMarkupPercent = parsed;
        }
      }
    }
  } catch (error) {
    console.warn('[PRICING] Could not refresh pricing cache from DB:', error.message);
  }
}

export function getInternationalMarkupPercent() {
  return internationalMarkupPercent;
}

export function getMarkupSettingKey() {
  return MARKUP_SETTING_KEY;
}

export function packageExistsInCatalog(slug) {
  return Boolean(slug && catalogBySlug.has(String(slug).toLowerCase()));
}

export function getEffectiveMarkup(packageSlug, destinationName) {
  const slugLower = packageSlug ? String(packageSlug).toLowerCase() : null;
  if (slugLower && packageMarkupMap.has(slugLower)) {
    return { percent: packageMarkupMap.get(slugLower), source: 'package' };
  }

  let resolvedDest = destinationName ? String(destinationName).trim().toLowerCase() : null;
  if (!resolvedDest && slugLower && catalogBySlug.has(slugLower)) {
    resolvedDest = String(catalogBySlug.get(slugLower).destinationName || '').trim().toLowerCase();
  }
  if (resolvedDest && destinationMarkupMap.has(resolvedDest)) {
    return { percent: destinationMarkupMap.get(resolvedDest), source: 'destination' };
  }

  return { percent: internationalMarkupPercent, source: 'global' };
}

export function destinationExistsInCatalog(destinationName) {
  if (!destinationName) return false;
  const target = String(destinationName).trim().toLowerCase();
  for (const pkg of catalogBySlug.values()) {
    if (String(pkg.destinationName || '').trim().toLowerCase() === target) {
      return true;
    }
  }
  return false;
}

export function getPublicPricingSnapshot() {
  const overrides = {};
  for (const [slug, price] of priceOverrideMap.entries()) {
    overrides[slug] = price;
  }
  const oldPriceOverrides = {};
  for (const [slug, price] of oldPriceOverrideMap.entries()) {
    oldPriceOverrides[slug] = price;
  }
  const packageMarkups = {};
  for (const [slug, pct] of packageMarkupMap.entries()) {
    packageMarkups[slug] = pct;
  }
  const destinationMarkups = {};
  for (const [dest, pct] of destinationMarkupMap.entries()) {
    destinationMarkups[dest] = pct;
  }
  const bikePriceOverrides = {};
  for (const [slug, map] of bikePriceOverrideMap.entries()) {
    bikePriceOverrides[slug] = map;
  }
  const gstOverrides = {};
  for (const [slug, pct] of gstPercentOverrideMap.entries()) {
    gstOverrides[slug] = pct;
  }
  return {
    internationalMarkupPercent,
    markupMultiplier: 1 + internationalMarkupPercent / 100,
    defaultGstPercent: DEFAULT_GST_PERCENT,
    overrides,
    oldPriceOverrides,
    packageMarkups,
    destinationMarkups,
    gstOverrides,
    bikePriceOverrides,
  };
}

export function getAdminPricingSnapshot() {
  const packages = [];
  const destCounts = new Map();

  for (const pkg of catalogBySlug.values()) {
    const slugLower = String(pkg.slug).toLowerCase();
    const destName = pkg.destinationName;
    const destLower = String(destName || '').trim().toLowerCase();

    destCounts.set(destName, (destCounts.get(destName) || 0) + 1);

    const isPriceOverridden = priceOverrideMap.has(slugLower);
    const defaultBasePrice = Number(pkg.basePrice) || 0;
    const effectiveBasePrice = isPriceOverridden ? priceOverrideMap.get(slugLower) : defaultBasePrice;

    const isOldPriceOverridden = oldPriceOverrideMap.has(slugLower);
    const defaultOldPrice = pkg.oldPrice !== null && pkg.oldPrice !== undefined ? Number(pkg.oldPrice) : null;
    const effectiveOldPrice = isOldPriceOverridden ? oldPriceOverrideMap.get(slugLower) : defaultOldPrice;

    const markupPercent = packageMarkupMap.has(slugLower) ? packageMarkupMap.get(slugLower) : null;
    const effectiveMarkup = getEffectiveMarkup(pkg.slug, destName);

    const isGstOverridden = gstPercentOverrideMap.has(slugLower);
    const gstPercent = isGstOverridden ? gstPercentOverrideMap.get(slugLower) : null;
    const effectiveGstPercent = isGstOverridden ? gstPercent : DEFAULT_GST_PERCENT;

    const bikeOverrides = bikePriceOverrideMap.get(slugLower) || null;
    const bikes = (pkg.bikes || []).map((bike) => {
      const overrideForBike = bikeOverrides?.[bike.id] || null;
      const defaultSeating = bike.seatingPrices || {};
      const effectiveSeating = {
        solo: typeof overrideForBike?.solo === 'number' ? overrideForBike.solo : (defaultSeating.solo ?? null),
        'dual-sharing': typeof overrideForBike?.['dual-sharing'] === 'number' ? overrideForBike['dual-sharing'] : (defaultSeating['dual-sharing'] ?? null),
        'seat-in-backup': typeof overrideForBike?.['seat-in-backup'] === 'number' ? overrideForBike['seat-in-backup'] : (defaultSeating['seat-in-backup'] ?? null),
      };
      return {
        id: bike.id,
        name: bike.name,
        priceMultiplier: bike.priceMultiplier ?? 1,
        defaultSeatingPrices: defaultSeating,
        overrideSeatingPrices: overrideForBike,
        effectiveSeatingPrices: effectiveSeating,
      };
    });

    const isBikesOverridden = Boolean(bikeOverrides && Object.keys(bikeOverrides).length > 0);

    packages.push({
      slug: pkg.slug,
      name: pkg.name,
      destinationName: destName,
      defaultBasePrice,
      effectiveBasePrice,
      defaultOldPrice,
      effectiveOldPrice,
      isOldPriceOverridden,
      defaultGstPercent: DEFAULT_GST_PERCENT,
      gstPercent,
      effectiveGstPercent,
      isGstOverridden,
      isOverridden: isPriceOverridden || isOldPriceOverridden || markupPercent !== null || isGstOverridden || isBikesOverridden,
      isPriceOverridden,
      isBikesOverridden,
      markupPercent,
      effectiveMarkupPercent: effectiveMarkup.percent,
      markupSource: effectiveMarkup.source,
      destinationMarkupPercent: destinationMarkupMap.has(destLower)
        ? destinationMarkupMap.get(destLower)
        : null,
      bikes,
    });
  }

  const destinations = Array.from(destCounts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, packageCount]) => {
      const lower = name.trim().toLowerCase();
      return {
        name,
        packageCount,
        markupPercent: destinationMarkupMap.has(lower) ? destinationMarkupMap.get(lower) : null,
      };
    });

  return {
    internationalMarkupPercent,
    markupMultiplier: 1 + internationalMarkupPercent / 100,
    destinations,
    packages,
  };
}

/**
 * Returns regional markup multiplier:
 * - India ('IN'): 1.0x (no markup)
 * - International / unknown: package markup -> destination markup -> global markup
 */
export function getMarkupMultiplier(region, packageSlug = null, destinationName = null) {
  if (String(region || '').toUpperCase() === 'IN') {
    return 1;
  }
  const { percent } = getEffectiveMarkup(packageSlug, destinationName);
  return 1 + percent / 100;
}

function calculateCouponDiscount(coupon, amount) {
  if (!coupon || amount <= 0) return 0;
  const discountValue = Number(coupon.discount) || 0;
  if (discountValue <= 0) return 0;

  if (coupon.discountType === 'percentage') {
    return Math.round((amount * Math.min(discountValue, 100)) / 100);
  }
  return Math.min(Math.round(discountValue), amount);
}

/**
 * Calculate verified booking price entirely on the backend using the trusted catalog,
 * server-detected region markup, and real DB coupon row.
 * Returns null if the package is not found in the catalog (e.g., custom admin bookings).
 */
export function calculateVerifiedBookingPrice({
  packageSlug,
  tripName,
  bikeId,
  seatingPreference = 'solo',
  travelerCount = 1,
  region = null,
  coupon = null,
}) {
  const pkg =
    (packageSlug && catalogBySlug.get(String(packageSlug).toLowerCase())) ||
    (tripName && catalogByName.get(String(tripName).trim().toLowerCase())) ||
    null;

  if (!pkg) {
    return null;
  }

  const safeTravelerCount = Math.max(1, Math.min(50, Math.floor(Number(travelerCount) || 1)));
  const safeSeating =
    seatingPreference === 'dual-sharing' || seatingPreference === 'seat-in-backup'
      ? seatingPreference
      : 'solo';

  const slugLower = String(pkg.slug).toLowerCase();
  const basePrice = priceOverrideMap.has(slugLower)
    ? priceOverrideMap.get(slugLower)
    : Number(pkg.basePrice) || 0;
  let bikePrice = basePrice;

  if (bikeId) {
    const selectedBike = pkg.bikeMap.get(String(bikeId).toLowerCase());
    const bikeOverrideMap = bikePriceOverrideMap.get(slugLower);
    const overrideForBike = bikeOverrideMap?.[bikeId] || bikeOverrideMap?.[String(bikeId).toLowerCase()];

    if (overrideForBike && typeof overrideForBike[safeSeating] === 'number' && overrideForBike[safeSeating] > 0) {
      bikePrice = overrideForBike[safeSeating];
    } else if (selectedBike) {
      if (priceOverrideMap.has(slugLower) && typeof selectedBike.priceMultiplier === 'number') {
        bikePrice = basePrice * selectedBike.priceMultiplier;
      } else if (selectedBike.seatingPrices && typeof selectedBike.seatingPrices[safeSeating] === 'number') {
        bikePrice = selectedBike.seatingPrices[safeSeating];
      } else if (typeof selectedBike.priceMultiplier === 'number') {
        bikePrice = basePrice * selectedBike.priceMultiplier;
      }
    }
  }

  const baseTotal = Math.round(bikePrice * safeTravelerCount);
  const markupMultiplier = getMarkupMultiplier(region, pkg.slug, pkg.destinationName);
  const adjustedSubtotal = Math.round(baseTotal * markupMultiplier);
  const discountAmount = calculateCouponDiscount(coupon, adjustedSubtotal);
  const finalPrice = Math.max(0, adjustedSubtotal - discountAmount);

  return {
    currency: 'INR',
    region: region || null,
    packageSlug: pkg.slug,
    packageName: pkg.name,
    bikeId: bikeId ? String(bikeId) : null,
    seatingPreference: safeSeating,
    travelerCount: safeTravelerCount,
    basePrice,
    bikePrice: Math.round(bikePrice),
    baseTotal,
    markupMultiplier,
    markupAmount: adjustedSubtotal - baseTotal,
    subtotalBeforeCoupon: adjustedSubtotal,
    couponCode: coupon ? coupon.code : null,
    discountAmount,
    finalPrice,
  };
}
