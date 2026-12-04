"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DEMO_VAULT } from "@/lib/config";
import { LANGS, NATIVE, type Lang } from "@/lib/i18n";
import { useI18n } from "./I18n";
import { Flag, Pennant } from "./Flags";
import { Attribution } from "./Attribution";

export function Sidebar() {
  const { t, lang, setLang } = useI18n();
  const path = usePathname();
  const items = [
    { href: "/", label: t.ed.homeMenu },
    { href: "/receipts", label: t.nav.receipts },
    { href: "/vault", label: t.nav.vault },
    { href: "/how", label: t.nav.how },
  ];
  return (
    <aside id="sidebar">
      <div className="inner">
        <section className="alt lang-box">
          <label>
            <span className="sr">{t.nav.lang}</span>
            <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label={t.nav.lang}>
              {LANGS.map((l) => (
                <option key={l} value={l}>
                  {NATIVE[l]}
                </option>
              ))}
            </select>
          </label>
        </section>

        <nav id="menu" aria-label={t.ed.contents}>
          <header className="major">
            <h2>{t.ed.contents}</h2>
          </header>
          <ul>
            {items.map((i, n) => (
              <li key={i.href}>
                <Link href={i.href} className={path === i.href ? "on" : ""}>
                  <Pennant n={n + 1} w={30} />
                  <span>{i.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <section className="side-flags">
          <header className="major">
            <h2>{t.ed.flagsTitle}</h2>
          </header>
          <p>{t.ed.flagsLead}</p>
          <ul className="legend">
            <li>
              <Flag l="C" w={42} />
              <span>{t.ed.flagC}</span>
            </li>
            <li>
              <Flag l="N" w={42} />
              <span>{t.ed.flagN}</span>
            </li>
            <li>
              <Flag l="L" w={42} />
              <span>{t.ed.flagL}</span>
            </li>
          </ul>
        </section>

        <section className="side-demo">
          <header className="major">
            <h2>{t.ed.demoBox}</h2>
          </header>
          <p>{t.ed.demoBoxBody}</p>
          <p className="mono small break">{DEMO_VAULT}</p>
          <Attribution />
        </section>
      </div>
    </aside>
  );
}
