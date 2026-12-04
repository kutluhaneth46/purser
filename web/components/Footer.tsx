"use client";
import { LINKS, PROGRAM_ID, REPO, explorer } from "@/lib/config";
import { GitHubIcon, GlobeIcon, TelegramIcon, XIcon } from "./Icons";
import { useI18n } from "./I18n";

export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="foot">
      <div className="foot-in">
        <div>
          <div className="dev">
            {t.footer.developed}{" "}
            <a href={LINKS.site} target="_blank" rel="noreferrer">
              KutluhanEth
            </a>
          </div>
          <p className="dim small">
            {t.footer.built}{" "}
            <a href={REPO} target="_blank" rel="noreferrer">
              {t.footer.source}
            </a>
            {" · "}
            <a href={explorer("address", PROGRAM_ID)} target="_blank" rel="noreferrer">
              {t.footer.program}
            </a>
          </p>
          <p className="credit small">
            {t.ed.template} ·{" "}
            <a href="https://html5up.net" target="_blank" rel="noreferrer">
              html5up.net
            </a>
          </p>
        </div>
        <div className="social">
          <a href={LINKS.x} target="_blank" rel="noreferrer" aria-label="KutluhanEth on X">
            <XIcon />
          </a>
          <a href={LINKS.telegram} target="_blank" rel="noreferrer" aria-label="KutluhanEth on Telegram">
            <TelegramIcon />
          </a>
          <a href={LINKS.github} target="_blank" rel="noreferrer" aria-label="KutluhanEth on GitHub">
            <GitHubIcon />
          </a>
          <a href={LINKS.site} target="_blank" rel="noreferrer" aria-label="kutluhaneth.com">
            <GlobeIcon />
          </a>
        </div>
      </div>
    </footer>
  );
}
