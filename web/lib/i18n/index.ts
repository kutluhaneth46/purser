import en, { type Dict as Base } from "./en";
import { OVER, type Ed } from "./ed";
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
export type Dict = Base & { ed: Ed };
const BASE: Record<Lang, Base> = { en, tr, ru, zh, ar, fr, es, az };
const merge = (b: Base, l: Lang): Dict => {
  const o = OVER[l];
  return {
    ...b,
    nav: { ...b.nav, ...o.nav },
    home: { ...b.home, ...o.home },
    receipts: { ...b.receipts, ...o.receipts },
    console: { ...b.console, ...o.console },
    ed: o.ed,
  };
};
export const DICTS = Object.fromEntries(LANGS.map((l) => [l, merge(BASE[l], l)])) as Record<Lang, Dict>;
