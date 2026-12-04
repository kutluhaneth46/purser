"use client";
import { PROGRAM_ID, REPO, explorer } from "@/lib/config";
import { useI18n } from "@/components/I18n";
import { Attribution } from "@/components/Attribution";

const PATHS = [
  "/onchain/simple/networks/solana/token_price/{addresses}",
  "/simple/price",
  "/onchain/networks/solana/tokens/{address}/pools",
  "/onchain/networks/solana/tokens/{address}/info",
  "/onchain/networks/solana/new_pools",
];

export function HowView() {
  const { t } = useI18n();
  return (
    <div className="wrap page">
      <section className="page-head">
        <span className="eyebrow">{t.nav.how}</span>
        <h1>{t.how.title}</h1>
        <p className="lead">{t.how.lead}</p>
      </section>
      <ol className="steps">
        {t.how.steps.map((s, i) => (
          <li key={s.t} className="step">
            <span className="s-no">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h3>{s.t}</h3>
              <p>{s.b}</p>
            </div>
          </li>
        ))}
      </ol>

      <section className="block">
        <h2 className="sec">{t.how.cgTitle}</h2>
        <p className="lead small-lead">{t.how.cgLead}</p>
        <div className="endpoints">
          {t.how.endpoints.map((e, i) => (
            <div key={PATHS[i]} className="ep">
              <h3>{e.e}</h3>
              <code>{PATHS[i]}</code>
              <p>{e.b}</p>
            </div>
          ))}
        </div>
        <p className="note">{t.how.poolNote}</p>
        <Attribution />
      </section>

      <section className="block two">
        <div className="panel">
          <h2 className="sec">{t.how.solTitle}</h2>
          <ul className="ticks">
            {t.how.sol.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <a className="mono addr" href={explorer("address", PROGRAM_ID)} target="_blank" rel="noreferrer">
            {PROGRAM_ID}
          </a>
        </div>
        <div className="panel honest">
          <h2 className="sec">{t.how.honestTitle}</h2>
          <p>{t.how.honest}</p>
          <a className="btn ghost" href={REPO} target="_blank" rel="noreferrer">
            {t.how.repo} ↗
          </a>
        </div>
      </section>
    </div>
  );
}
