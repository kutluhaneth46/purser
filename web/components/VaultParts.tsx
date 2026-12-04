"use client";
import { useState } from "react";
import { DEMO_MINTS, explorer, short } from "@/lib/config";
import { bps, duration, units, usd, usdWhole, when } from "@/lib/format";
import { DEFAULT_KEY, type Receipt, type Vault } from "@/lib/types";
import { HTML_LANG } from "@/lib/i18n";
import { useI18n } from "./I18n";

export const Addr = ({ a, n = 4 }: { a: string; n?: number }) => (
  <a className="mono addr" href={explorer("address", a)} target="_blank" rel="noreferrer" title={a}>
    {short(a, n)}
  </a>
);

export function tokenLabel(mint: string) {
  return DEMO_MINTS[mint]?.symbol ?? short(mint, 4);
}
const decimalsOf = (mint: string) => DEMO_MINTS[mint]?.decimals ?? 6;

export function VaultSummary({ v }: { v: Vault }) {
  const { t } = useI18n();
  const reason = t.vaultView.pauseReason[v.pauseReason];
  return (
    <div className="panel summary">
      <div className={`status-pill ${v.paused ? "paused" : "running"}`}>
        <span className="dot" /> {v.paused ? t.vaultView.paused : t.vaultView.running}
        {v.paused && reason ? <em>{reason}</em> : null}
      </div>
      <dl className="kv">
        <dt>{t.vaultView.owner}</dt>
        <dd>
          <Addr a={v.owner} />
        </dd>
        <dt>{t.vaultView.agent}</dt>
        <dd>{v.agent === DEFAULT_KEY ? <span className="dim">{t.vaultView.noAgent}</span> : <Addr a={v.agent} />}</dd>
        <dt>{t.vaultView.version}</dt>
        <dd className="mono">v{v.policyVersion}</dd>
        <dt>{t.vaultView.hash}</dt>
        <dd className="mono" title={v.policyHash}>
          {v.policyHash.slice(0, 16)}…
        </dd>
        <dt>{t.vaultView.spentToday}</dt>
        <dd className="mono">{usd(v.spentTodayUsd)}</dd>
        <dt>{t.vaultView.totalSpent}</dt>
        <dd className="mono">{usd(v.totalSpentUsd)}</dd>
        <dt>{t.vaultView.drift}</dt>
        <dd className="mono">{bps(v.cumulativeDriftBps)}</dd>
      </dl>
      {v.fillPending ? <p className="warn small">{t.vaultView.fillPending}</p> : null}
    </div>
  );
}

export function PolicyGrid({ v }: { v: Vault }) {
  const { t } = useI18n();
  const p = v.policy;
  const items: [string, string][] = [
    [t.policy.dailyCap, usd(p.dailyCapUsd, 0)],
    [t.policy.perTxCap, usd(p.perTxCapUsd, 0)],
    [t.policy.maxGap, bps(p.maxPriceDeviationBps)],
    [t.policy.minLiquidity, usdWhole(p.minLiquidityUsd)],
    [t.policy.minPoolAge, duration(Number(p.minPoolAgeSecs), t.units)],
    [t.policy.maxSnapshotAge, `${p.maxSnapshotAgeSecs} ${t.policy.seconds}`],
    [t.policy.maxFillDrift, bps(p.maxFillDriftBps)],
    [t.policy.maxCumDrift, bps(p.maxCumulativeDriftBps)],
  ];
  return (
    <div className="panel">
      <h3 className="ph">{t.receipts.policy}</h3>
      <div className="policy-grid">
        {items.map(([k, val]) => (
          <div key={k} className="pcell">
            <span>{k}</span>
            <b className="mono">{val}</b>
          </div>
        ))}
      </div>
      <div className="mints">
        <span className="dim small">{t.policy.allowedMints}</span>
        {p.allowedMints.map((m) => (
          <a key={m} className="mint-chip" href={explorer("address", m)} target="_blank" rel="noreferrer" title={m}>
            {tokenLabel(m)}
          </a>
        ))}
      </div>
    </div>
  );
}

interface EvidenceFile {
  hash: string;
  purpose: string;
  responses: { endpoint: string; status: number; requestId: string | null; dataId: string | null; fetchedAt: number; body: string }[];
}

async function sha256Hex(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}

function Evidence({ hash, title }: { hash: string; title: string }) {
  const { t, lang } = useI18n();
  const [state, setState] = useState<"idle" | "checking" | "ok" | "bad" | "missing">("idle");
  const [file, setFile] = useState<EvidenceFile | null>(null);
  const check = async () => {
    setState("checking");
    try {
      const r = await fetch(`/evidence/${hash}.json`);
      if (!r.ok) return setState("missing");
      const f = (await r.json()) as EvidenceFile;
      const canonical = JSON.stringify(f.responses.map((x) => [x.endpoint, x.status, x.requestId, x.dataId, x.fetchedAt, x.body]));
      setFile(f);
      setState((await sha256Hex(canonical)) === hash ? "ok" : "bad");
    } catch {
      setState("missing");
    }
  };
  return (
    <div className="evidence">
      <div className="ev-head">
        <span className="small dim">
          {title} · <span className="mono">{hash.slice(0, 12)}…</span>
        </span>
        {state === "idle" ? (
          <button className="btn tiny" onClick={check}>
            {t.evidence.check}
          </button>
        ) : null}
      </div>
      {state === "checking" ? <p className="small dim">{t.evidence.checking}</p> : null}
      {state === "ok" ? <p className="ok-line">✓ {t.evidence.verified}</p> : null}
      {state === "bad" ? <p className="bad-line">✕ {t.evidence.mismatch}</p> : null}
      {state === "missing" ? <p className="small dim">{t.evidence.missing}</p> : null}
      {file ? (
        <ul className="calls">
          {file.responses.map((x) => (
            <li key={x.requestId ?? x.endpoint}>
              <code>{x.endpoint.split("?")[0]}</code>
              <span className="small dim">
                {t.evidence.requestId} <span className="mono">{x.requestId ?? "n/a"}</span> · {t.evidence.fetched} {when(x.fetchedAt, HTML_LANG[lang])}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function ReceiptCard({ r, maxFill }: { r: Receipt; maxFill: number }) {
  const { t, lang } = useI18n();
  const allowed = r.decision === "allowed";
  const dec = decimalsOf(r.mint);
  const label = (t.decision as Record<string, string>)[r.decision] ?? r.decision;
  const reason = (t.reason as Record<string, string>)[r.decision] ?? "";
  const poolAge = Number(r.observedAt) - Number(r.poolCreatedAt);
  const zero = /^0+$/;
  return (
    <article className={`ticket ${allowed ? "allow" : "deny"}`}>
      <header className="t-head">
        <span className="t-no mono">#{r.index}</span>
        <span className="t-dec">{label}</span>
        <a className="t-link small" href={explorer("address", r.address)} target="_blank" rel="noreferrer">
          {t.receipts.viewOnExplorer} ↗
        </a>
      </header>
      <p className="t-reason">{reason}</p>
      <div className="t-amount">
        <b className="mono">
          {units(r.amount, dec)} {tokenLabel(r.mint)}
        </b>
        <span className="mono dim">≈ {usd(r.usdValue, 4)}</span>
      </div>
      <dl className="t-grid">
        <dt>{t.field.price}</dt>
        <dd className="mono">{usd(r.priceUsd, 6)}</dd>
        <dt>{t.field.quote}</dt>
        <dd className="mono">{usd(r.quotePriceUsd, 6)}</dd>
        <dt>{t.field.gap}</dt>
        <dd className="mono">{bps(r.deviationBps)}</dd>
        <dt>{t.field.liquidity}</dt>
        <dd className="mono">{usdWhole(r.liquidityUsd)}</dd>
        <dt>{t.field.poolAge}</dt>
        <dd className="mono">{poolAge > 0 ? duration(poolAge, t.units) : "n/a"}</dd>
        <dt>{t.field.policy}</dt>
        <dd className="mono">v{r.policyVersion}</dd>
        <dt>{t.field.observed}</dt>
        <dd>{when(r.observedAt, HTML_LANG[lang])}</dd>
        <dt>{t.field.destination}</dt>
        <dd>
          <Addr a={r.destination} />
        </dd>
      </dl>
      {r.fillStatus !== "notTracked" ? (
        <div className={`fill ${Number(r.fillDriftBps) > maxFill ? "hot" : ""}`}>
          <b>{t.field.fill}</b> <span>{t.fill[r.fillStatus]}</span>
          {r.fillStatus === "recorded" ? (
            <span className="mono">
              {" "}
              · {t.field.received} {units(r.fillReceived, 6)} · {t.field.fillValue} {usd(r.fillOutUsd, 4)} · {t.field.fillDrift} {bps(r.fillDriftBps)}
            </span>
          ) : null}
        </div>
      ) : null}
      <Evidence hash={r.sourceHash} title={t.evidence.title} />
      {r.fillStatus === "recorded" && !zero.test(r.fillSourceHash) ? <Evidence hash={r.fillSourceHash} title={t.evidence.fillEvidence} /> : null}
    </article>
  );
}
