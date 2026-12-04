"use client";
import { PROGRAM_ID, REPO, explorer } from "@/lib/config";
import { useI18n } from "@/components/I18n";
import { Attribution } from "@/components/Attribution";
import { Pennant } from "@/components/Flags";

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
    <div className="page">
      <section className="page-head">
        <p className="kicker">{t.nav.how}</p>
        <header className="major">
          <h1>{t.how.title}</h1>
        </header>
        <p className="lead">{t.how.lead}</p>
      </section>

      <section className="sect">
        <div className="features">
          {t.how.steps.map((s, i) => (
            <article key={s.t}>
              <span className="icon">
                <Pennant n={i + 1} w={64} />
              </span>
              <div className="content">
                <h3>{s.t}</h3>
                <p>{s.b}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="sect">
        <header className="major">
          <h2>{t.how.cgTitle}</h2>
        </header>
        <p>{t.how.cgLead}</p>
        <div className="table-wrapper">
          <table className="alt ep-table">
            <tbody>
              {t.how.endpoints.map((e, i) => (
                <tr key={PATHS[i]}>
                  <td>
                    <b>{e.e}</b>
                    <code>{PATHS[i]}</code>
                  </td>
                  <td>{e.b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <blockquote>{t.how.poolNote}</blockquote>
        <Attribution />
      </section>

      <section className="sect split">
        <div>
          <header className="major">
            <h2>{t.how.solTitle}</h2>
          </header>
          <ul className="ticks">
            {t.how.sol.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <a className="mono addr break" href={explorer("address", PROGRAM_ID)} target="_blank" rel="noreferrer">
            {PROGRAM_ID}
          </a>
        </div>
        <div className="box honest">
          <h3>{t.how.honestTitle}</h3>
          <p>{t.how.honest}</p>
          <a className="button" href={REPO} target="_blank" rel="noreferrer">
            {t.how.repo} ↗
          </a>
        </div>
      </section>
    </div>
  );
}
