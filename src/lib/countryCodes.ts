import rawCountryCodes from "@/data/countrycodes.json";

export interface CountryOption {
  code: string;
  name: string;
  dial: string;
}

interface RawCountryCode {
  name: string;
  dial_code: string;
  code: string;
}

export const COUNTRY_CODES: CountryOption[] = (rawCountryCodes as RawCountryCode[]).map((item) => ({
  code: item.code,
  name: item.name,
  dial: item.dial_code,
}));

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
