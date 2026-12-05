"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DEMO_VAULT, DEMO_VIDEO } from "@/lib/config";
import type { VaultBundle } from "@/lib/types";
import { useI18n } from "@/components/I18n";
import { Attribution } from "@/components/Attribution";
import { Hoist, Pennant } from "@/components/Flags";
import { DecisionFlag, tokenLabel } from "@/components/VaultParts";
import { usd, when } from "@/lib/format";
import { HTML_LANG } from "@/lib/i18n";

export function HomeView() {
  const { t, lang } = useI18n();
  const [d, setD] = useState<VaultBundle | null>(null);
  useEffect(() => {
    fetch(`/api/vault/${DEMO_VAULT}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setD)
      .catch(() => setD(null));
  }, []);
  const v = d?.vault;
  const latest = d?.receipts.slice(0, 5) ?? [];
  return (
    <>
      <section id="banner">
        <div className="content">
          <header>
            <p className="kicker">{t.home.eyebrow}</p>
            <h1>
              {t.home.title} <span className="hl">{t.home.accent}</span>
            </h1>
          </header>
          <p className="lead">{t.home.lead}</p>
          <ul className="actions">
            <li>
              <Link className="button primary big" href="/receipts">
                {t.home.cta1}
              </Link>
            </li>
            <li>
              <Link className="button big" href="/vault">
                {t.home.cta2}
              </Link>
            </li>
            <li>
              <a className="button big" href={DEMO_VIDEO} target="_blank" rel="noreferrer">
                {t.ed.watchDemo}
              </a>
            </li>
          </ul>
        </div>
        <figure className="object">
          <Hoist />
          <figcaption>{t.ed.hoistCaption}</figcaption>
        </figure>
      </section>

      <section className="sect">
        <header className="major">
          <h2>{t.home.liveTitle}</h2>
        </header>
        <div className="tally">
          <div className="t-blue">
            <b>{v ? v.receiptCount : "…"}</b>
            <span>{t.home.stats.receipts}</span>
          </div>
          <div className="t-yes">
            <b>{v ? v.allowedCount : "…"}</b>
            <span>{t.home.stats.allowed}</span>
          </div>
          <div className="t-no">
            <b>{v ? v.deniedCount : "…"}</b>
            <span>{t.home.stats.denied}</span>
          </div>
          <div className={v?.paused ? "t-stop" : "t-yes"}>
            <b className="word">{v ? (v.paused ? t.home.paused : t.home.running) : "…"}</b>
            <span>{t.home.stats.status}</span>
          </div>
        </div>
        <div className="table-wrapper">
          <table className="log-table">
            <tbody>
              {latest.map((r) => (
                <tr key={r.address} className={r.decision === "allowed" ? "yes" : "no"}>
                  <td className="mono n">№ {r.index}</td>
                  <td className="f">
                    <DecisionFlag r={r} w={30} maxFill={v?.policy.maxFillDriftBps} />
                  </td>
                  <td className="dec">{(t.decision as Record<string, string>)[r.decision]}</td>
                  <td className="mono amt">
                    {usd(r.usdValue)} <small>{tokenLabel(r.mint)}</small>
                  </td>
                  <td className="when small">{when(r.observedAt, HTML_LANG[lang])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small dim">
          {t.home.liveNote}{" "}
          <Link href="/receipts">{t.home.cta1} →</Link>
        </p>
      </section>

      <section className="sect">
        <header className="major">
          <h2>{t.home.answersTitle}</h2>
        </header>
        <div className="features">
          {t.home.answers.map((a, i) => (
            <article key={a.t}>
              <span className="icon">
                <Pennant n={i + 1} w={64} />
              </span>
              <div className="content">
                <h3>{a.t}</h3>
                <p>{a.b}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="sect">
        <header className="major">
          <h2>{t.home.flowTitle}</h2>
        </header>
        <ol className="halyard">
          {t.home.flow.map((f, i) => (
            <li key={f} className={`k${i + 1}`}>
              <span className="knot">{i + 1}</span>
              <span className="lbl">{f}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="sect">
        <header className="major">
          <h2>{t.home.dataTitle}</h2>
        </header>
        <blockquote>{t.home.dataBody}</blockquote>
        <ul className="actions">
          <li>
            <Link className="button" href="/how">
              {t.home.dataCta}
            </Link>
          </li>
        </ul>
        <Attribution />
      </section>
    </>
  );
}
