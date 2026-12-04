"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DEMO_VAULT } from "@/lib/config";
import type { VaultBundle } from "@/lib/types";
import { useI18n } from "@/components/I18n";
import { Attribution } from "@/components/Attribution";
import { tokenLabel } from "@/components/VaultParts";
import { usd } from "@/lib/format";

const ICONS = ["🏦", "🔑", "🤖", "🛑", "⚓"];
const COLORS = ["mint", "gold", "sky", "coral", "violet"];

export function HomeView() {
  const { t } = useI18n();
  const [d, setD] = useState<VaultBundle | null>(null);
  useEffect(() => {
    fetch(`/api/vault/${DEMO_VAULT}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setD)
      .catch(() => setD(null));
  }, []);
  const v = d?.vault;
  const latest = d?.receipts.slice(0, 4) ?? [];
  return (
    <>
      <section className="hero wrap">
        <div className="hero-copy">
          <span className="eyebrow">{t.home.eyebrow}</span>
          <h1>
            {t.home.title} <span className="grad">{t.home.accent}</span>
          </h1>
          <p className="lead">{t.home.lead}</p>
          <div className="ctas">
            <Link className="btn primary big" href="/receipts">
              {t.home.cta1}
            </Link>
            <Link className="btn ghost big" href="/vault">
              {t.home.cta2}
            </Link>
          </div>
        </div>
        <aside className="hero-live">
          <div className="live-head">
            <span className="pulse" /> {t.home.liveTitle}
          </div>
          <div className="stat-row">
            <div className="stat">
              <b>{v ? v.receiptCount : "…"}</b>
              <span>{t.home.stats.receipts}</span>
            </div>
            <div className="stat ok">
              <b>{v ? v.allowedCount : "…"}</b>
              <span>{t.home.stats.allowed}</span>
            </div>
            <div className="stat no">
              <b>{v ? v.deniedCount : "…"}</b>
              <span>{t.home.stats.denied}</span>
            </div>
            <div className={`stat ${v?.paused ? "no" : "ok"}`}>
              <b>{v ? (v.paused ? t.home.paused : t.home.running) : "…"}</b>
              <span>{t.home.stats.status}</span>
            </div>
          </div>
          <ul className="mini-receipts">
            {latest.map((r) => (
              <li key={r.address} className={r.decision === "allowed" ? "allow" : "deny"}>
                <span className="mono">#{r.index}</span>
                <span className="mr-dec">{(t.decision as Record<string, string>)[r.decision]}</span>
                <span className="mono dim">
                  {usd(r.usdValue)} {tokenLabel(r.mint)}
                </span>
              </li>
            ))}
          </ul>
          <p className="small dim">{t.home.liveNote}</p>
        </aside>
      </section>

      <section className="wrap block">
        <h2 className="sec">{t.home.answersTitle}</h2>
        <div className="answers">
          {t.home.answers.map((a, i) => (
            <div key={a.t} className={`answer c-${COLORS[i]}`}>
              <span className="a-icon" aria-hidden="true">
                {ICONS[i]}
              </span>
              <h3>{a.t}</h3>
              <p>{a.b}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="wrap block">
        <h2 className="sec">{t.home.flowTitle}</h2>
        <ol className="flow">
          {t.home.flow.map((f, i) => (
            <li key={f}>
              <span className="f-no">{i + 1}</span>
              <span>{f}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap block">
        <div className="data-band">
          <div>
            <h2>{t.home.dataTitle}</h2>
            <p>{t.home.dataBody}</p>
            <Link className="btn ghost" href="/how">
              {t.home.dataCta}
            </Link>
          </div>
          <Attribution />
        </div>
      </section>
    </>
  );
}
