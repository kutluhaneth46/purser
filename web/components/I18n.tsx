"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { DICTS, HTML_LANG, LANGS, type Dict, type Lang } from "@/lib/i18n";

const Ctx = createContext<{ lang: Lang; t: Dict; setLang: (l: Lang) => void }>({ lang: "en", t: DICTS.en, setLang: () => {} });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    const url = new URL(window.location.href).searchParams.get("lang");
    const saved = (url ?? localStorage.getItem("purser.lang") ?? navigator.language.slice(0, 2)) as Lang;
    if (LANGS.includes(saved)) setLangState(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = HTML_LANG[lang];
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);
  const setLang = (l: Lang) => {
    localStorage.setItem("purser.lang", l);
    setLangState(l);
  };
  return <Ctx.Provider value={{ lang, t: DICTS[lang], setLang }}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
