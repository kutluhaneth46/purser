import en, { type Dict } from "./en";
import tr from "./tr";
import ru from "./ru";
import zh from "./zh";
import ar from "./ar";
import fr from "./fr";
import es from "./es";
import az from "./az";

export const LANGS = ["en", "tr", "ru", "zh", "ar", "fr", "es", "az"] as const;
export type Lang = (typeof LANGS)[number];
export const NATIVE: Record<Lang, string> = {
  en: "English",
  tr: "Türkçe",
  ru: "Русский",
  zh: "中文",
  ar: "العربية",
  fr: "Français",
  es: "Español",
  az: "Azərbaycanca",
};
export const HTML_LANG: Record<Lang, string> = { en: "en", tr: "tr", ru: "ru", zh: "zh-CN", ar: "ar", fr: "fr", es: "es", az: "az" };
export const DICTS: Record<Lang, Dict> = { en, tr, ru, zh, ar, fr, es, az };
export type { Dict };
