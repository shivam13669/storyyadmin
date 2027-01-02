import {
  AsYouType,
  getCountries,
  getCountryCallingCode,
  getExampleNumber,
  parsePhoneNumberFromString,
  validatePhoneNumberLength,
  type CountryCode,
} from "libphonenumber-js/max";
import examples from "libphonenumber-js/examples.mobile.json";

export interface CountryOption {
  code: string;
  name: string;
  dial: string;
}

const regionNames =
  typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function"
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

const getCountryName = (code: CountryCode): string => {
  try {
    return regionNames?.of(code) || code;
  } catch {
    return code;
  }
};

const allCountries: CountryOption[] = getCountries().map((code) => ({
  code,
  name: getCountryName(code),
  dial: `+${getCountryCallingCode(code)}`,
}));

const india = allCountries.find((c) => c.code === "IN");
const others = allCountries
  .filter((c) => c.code !== "IN")
  .sort((a, b) => a.name.localeCompare(b.name));

// Keep India first as the default country, followed by all libphonenumber-js countries A-Z
export const COUNTRY_CODES: CountryOption[] = india ? [india, ...others] : others;

const DIAL_BY_CODE: Record<string, string> = Object.fromEntries(
  COUNTRY_CODES.map((c) => [c.code.toUpperCase(), c.dial.replace(/^\+/, "")])
);

// Preserve legacy UK alias alongside ISO GB
if (!DIAL_BY_CODE.UK && DIAL_BY_CODE.GB) {
  DIAL_BY_CODE.UK = DIAL_BY_CODE.GB;
}

export const getNumericCountryCode = (code?: string | null): string => {
  if (!code) return "91";
  const normalized = code.replace(/^\+/, "").toUpperCase();
  return DIAL_BY_CODE[normalized] || normalized;
};

const digitRangeCache: Record<string, { min: number; max: number }> = {};

export const getCountryDigitRange = (
  countryCode: string
): { min: number; max: number } => {
  const cc = (countryCode === "UK" ? "GB" : countryCode).toUpperCase() as CountryCode;
  if (digitRangeCache[cc]) return digitRangeCache[cc];

  try {
    const example = getExampleNumber(cc, examples);
    const exampleLen = example?.nationalNumber?.length;

    if (exampleLen) {
      const result = { min: exampleLen, max: exampleLen };
      digitRangeCache[cc] = result;
      return result;
    }

    let min: number | null = null;
    let max: number | null = null;
    for (let len = 4; len <= 17; len++) {
      if (validatePhoneNumberLength("9".repeat(len), cc) === undefined) {
        if (min === null) min = len;
        max = len;
      }
    }

    const result =
      min !== null && max !== null ? { min, max } : { min: 7, max: 15 };

    digitRangeCache[cc] = result;
    return result;
  } catch {
    return { min: 7, max: 15 };
  }
};

export const getCountryMaxDigits = (countryCode: string): number =>
  getCountryDigitRange(countryCode).max;

export const formatPhoneAsYouType = (
  rawInput: string,
  countryCode: string,
  prevFormatted?: string
): string => {
  const cc = (countryCode === "UK" ? "GB" : countryCode).toUpperCase() as CountryCode;
  let digits = rawInput.replace(/\D/g, "");

  // Allow deleting past auto-inserted formatting characters (e.g., ")", "-", " ")
  if (
    prevFormatted !== undefined &&
    rawInput.length < prevFormatted.length &&
    digits === prevFormatted.replace(/\D/g, "") &&
    digits.length > 0
  ) {
    digits = digits.slice(0, -1);
  } else if (
    prevFormatted === undefined &&
    rawInput.includes("(") &&
    !rawInput.includes(")") &&
    digits.length > 0
  ) {
    // Fallback when caller omits prevFormatted: user backspaced the closing ")" off e.g. "(201)"
    digits = digits.slice(0, -1);
  }

  const maxDigits = getCountryMaxDigits(cc);
  const truncated = digits.slice(0, maxDigits);
  if (!truncated) return "";
  if (cc === "IN") return truncated;

  try {
    return new AsYouType(cc).input(truncated);
  } catch {
    return truncated;
  }
};

export const getPhoneValidationError = (
  value: string,
  countryCode: string,
  countryName?: string
): string => {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  const { min } = getCountryDigitRange(countryCode);
  if (digits.length >= min && !isValidPhoneForCountry(digits, countryCode)) {
    return `Please enter a valid mobile number for ${countryName || countryCode}`;
  }
  return "";
};

export const isValidPhoneForCountry = (
  mobile: string,
  countryCode: string
): boolean => {
  const digits = mobile.replace(/\D/g, "");
  if (!digits) return false;
  const cc = (countryCode === "UK" ? "GB" : countryCode).toUpperCase() as CountryCode;
  try {
    const phoneNumber = parsePhoneNumberFromString(digits, cc);
    if (!phoneNumber || !phoneNumber.isValid()) return false;
    const type = phoneNumber.getType();
    return type === "MOBILE" || type === "FIXED_LINE_OR_MOBILE";
  } catch {
    return false;
  }
};
