import { defineRouting } from "next-intl/routing";

export const locales = ["en", "ar", "zh", "es", "fr"] as const;
export type Locale = (typeof locales)[number];

export const localeNames: Record<Locale, string> = {
  en: "English",
  ar: "العربية",
  zh: "中文",
  es: "Español",
  fr: "Français",
};

export const rtlLocales: Locale[] = ["ar"];

export const routing = defineRouting({
  locales,
  defaultLocale: "en",
  localePrefix: "as-needed",
});

/**
 * Country → language, from each country's real official/majority language —
 * used to pick a sensible default for a first-time visitor with no saved
 * preference yet. Overlaps (e.g. Arabic/French countries) resolve to the
 * first matching set below.
 */
const ARABIC_COUNTRIES = new Set([
  "DZ", "BH", "TD", "KM", "DJ", "EG", "IQ", "JO", "KW", "LB", "LY", "MR",
  "MA", "OM", "PS", "QA", "SA", "SO", "SD", "SY", "TN", "AE", "YE", "EH",
]);

const CHINESE_COUNTRIES = new Set(["CN", "TW", "HK", "MO", "SG"]);

const SPANISH_COUNTRIES = new Set([
  "ES", "MX", "AR", "CO", "PE", "VE", "CL", "EC", "GT", "CU", "BO", "DO",
  "HN", "PY", "SV", "NI", "CR", "PA", "UY", "PR", "GQ",
]);

const FRENCH_COUNTRIES = new Set([
  "FR", "BE", "CH", "CA", "LU", "MC", "HT", "SN", "CI", "ML", "BF", "NE",
  "TG", "BJ", "GN", "CD", "CG", "CM", "GA", "MG", "CF", "RW", "BI",
]);

export function localeForCountry(country: string | null | undefined): Locale | undefined {
  if (!country) return undefined;
  const c = country.toUpperCase();
  if (ARABIC_COUNTRIES.has(c)) return "ar";
  if (CHINESE_COUNTRIES.has(c)) return "zh";
  if (SPANISH_COUNTRIES.has(c)) return "es";
  if (FRENCH_COUNTRIES.has(c)) return "fr";
  return undefined;
}
