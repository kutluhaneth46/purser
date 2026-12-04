"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";
import { useI18n } from "./I18n";
import { LANGS, NATIVE, type Lang } from "@/lib/i18n";

export function Header() {
  const { t, lang, setLang } = useI18n();
  const path = usePathname();
  const items = [
    { href: "/receipts", label: t.nav.receipts },
    { href: "/vault", label: t.nav.vault },
    { href: "/how", label: t.nav.how },
  ];
  return (
    <header className="top">
      <div className="wrap top-in">
        <Link href="/" className="brand" aria-label="Purser">
          <Logo />
          <span>Purser</span>
          <em className="chip-devnet">devnet</em>
        </Link>
        <nav className="nav">
          {items.map((i) => (
            <Link key={i.href} href={i.href} className={path === i.href ? "on" : ""}>
              {i.label}
            </Link>
          ))}
        </nav>
        <label className="lang">
          <span className="sr">{t.nav.lang}</span>
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label={t.nav.lang}>
            {LANGS.map((l) => (
              <option key={l} value={l}>
                {NATIVE[l]}
              </option>
            ))}
          </select>
        </label>
      </div>
    </header>
  );
}
