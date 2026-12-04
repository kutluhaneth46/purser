"use client";
import Link from "next/link";
import { PROGRAM_ID, REPO, explorer } from "@/lib/config";
import { Logo } from "./Logo";
import { useI18n } from "./I18n";

export function Header() {
  const { t } = useI18n();
  return (
    <header id="header">
      <Link href="/" className="logo" aria-label="Purser">
        <Logo size={27} />
        <strong>Purser</strong>
      </Link>
      <ul className="head-links">
        <li>
          <span className="tag-devnet">devnet</span>
        </li>
        <li>
          <a href={explorer("address", PROGRAM_ID)} target="_blank" rel="noreferrer">
            {t.footer.program} ↗
          </a>
        </li>
        <li>
          <a href={REPO} target="_blank" rel="noreferrer">
            {t.footer.source} ↗
          </a>
        </li>
      </ul>
    </header>
  );
}
