"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { DEMO_VAULT, explorer, short } from "@/lib/config";
import { units } from "@/lib/format";
import { DEFAULT_KEY, type Policy, type VaultBundle } from "@/lib/types";
import { useWallet } from "@/lib/wallet";
import { useI18n } from "@/components/I18n";
import { Addr, PolicyGrid, VaultSummary, tokenLabel } from "@/components/VaultParts";

interface Form {
  daily: string;
  perTx: string;
  gap: string;
  liq: string;
  ageDays: string;
  snap: string;
  fill: string;
  cum: string;
  mints: string;
}
const DEFAULT_FORM: Form = { daily: "200", perTx: "50", gap: "150", liq: "100000", ageDays: "7", snap: "120", fill: "300", cum: "600", mints: "" };

const toMicro = (usd: string) => {
  const [i, f = ""] = usd.trim().split(".");
  return (BigInt(i || "0") * 1_000_000n + BigInt((f + "000000").slice(0, 6))).toString();
};
const fromPolicy = (p: Policy): Form => ({
  daily: units(p.dailyCapUsd, 6, 6).replace(/,/g, ""),
  perTx: units(p.perTxCapUsd, 6, 6).replace(/,/g, ""),
  gap: String(p.maxPriceDeviationBps),
  liq: p.minLiquidityUsd,
  ageDays: String(Number(p.minPoolAgeSecs) / 86400),
  snap: p.maxSnapshotAgeSecs,
  fill: String(p.maxFillDriftBps),
  cum: String(p.maxCumulativeDriftBps),
  mints: p.allowedMints.join("\n"),
});
const toPolicy = (f: Form) => ({
  dailyCapUsd: toMicro(f.daily),
  perTxCapUsd: toMicro(f.perTx),
  maxPriceDeviationBps: Number(f.gap),
  minLiquidityUsd: String(Math.floor(Number(f.liq))),
  minPoolAgeSecs: String(Math.round(Number(f.ageDays) * 86400)),
  maxSnapshotAgeSecs: String(Math.floor(Number(f.snap))),
  maxFillDriftBps: Number(f.fill),
  maxCumulativeDriftBps: Number(f.cum),
  allowedMints: f.mints.split(/\s+/).filter(Boolean),
});

function PolicyForm({ value, onChange, disabled }: { value: Form; onChange: (f: Form) => void; disabled: boolean }) {
  const { t } = useI18n();
  const field = (k: keyof Form, label: string, suffix: string) => (
    <label className="fld">
      <span>{label}</span>
      <div className="in-wrap">
        <input inputMode="decimal" value={value[k]} disabled={disabled} onChange={(e) => onChange({ ...value, [k]: e.target.value })} />
        <em>{suffix}</em>
      </div>
    </label>
  );
  return (
    <div className="pform">
      {field("daily", t.policy.dailyCap, "USD")}
      {field("perTx", t.policy.perTxCap, "USD")}
      {field("gap", t.policy.maxGap, "bps")}
      {field("liq", t.policy.minLiquidity, "USD")}
      {field("ageDays", t.policy.minPoolAge, t.policy.days)}
      {field("snap", t.policy.maxSnapshotAge, t.policy.seconds)}
      {field("fill", t.policy.maxFillDrift, "bps")}
      {field("cum", t.policy.maxCumDrift, "bps")}
      <label className="fld wide">
        <span>{t.console.mintsHint}</span>
        <textarea className="mono" rows={3} value={value.mints} disabled={disabled} onChange={(e) => onChange({ ...value, mints: e.target.value })} spellCheck={false} />
      </label>
    </div>
  );
}

export function ConsoleView() {
  const { t } = useI18n();
  const w = useWallet();
  const [vaults, setVaults] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [bundle, setBundle] = useState<VaultBundle | null>(null);
  const [form, setForm] = useState<Form>(DEFAULT_FORM);
  const [createForm, setCreateForm] = useState<Form>(DEFAULT_FORM);
  const [agentKey, setAgentKey] = useState("");
  const [mint, setMint] = useState("");
  const [wd, setWd] = useState<{ mint: string; amount: string }>({ mint: "", amount: "" });
  const [status, setStatus] = useState<{ kind: "sign" | "confirm" | "done" | "failed"; sig?: string; detail?: string } | null>(null);

  const loadVault = useCallback(async (a: string, fresh = false) => {
    setSelected(a);
    // after a signed transaction, skip the edge cache so the new state shows at once
    const r = await fetch(fresh ? `/api/vault/${a}?fresh=${Date.now()}` : `/api/vault/${a}`, { cache: "no-store" });
    if (!r.ok) return setBundle(null);
    const b = (await r.json()) as VaultBundle;
    setBundle(b);
    setForm(fromPolicy(b.vault.policy));
    setAgentKey(b.vault.agent === DEFAULT_KEY ? "" : b.vault.agent);
    setWd({ mint: b.tokens[0]?.mint ?? "", amount: "" });
  }, []);

  const loadMine = useCallback(async (owner: string) => {
    const r = await fetch(`/api/vaults?owner=${owner}`, { cache: "no-store" });
    const j = r.ok ? await r.json() : { vaults: [] };
    const list: string[] = j.vaults.map((v: { address: string }) => v.address);
    setVaults(list);
    if (list[0]) loadVault(list[0]);
  }, [loadVault]);

  useEffect(() => {
    if (w.publicKey) loadMine(w.publicKey);
    else setVaults([]);
  }, [w.publicKey, loadMine]);

  const isOwner = !!(bundle && w.publicKey && bundle.vault.owner === w.publicKey);

  const run = async (body: Record<string, unknown>) => {
    if (!w.publicKey) return;
    setStatus({ kind: "sign" });
    try {
      const r = await fetch("/api/tx", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, owner: w.publicKey }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.detail ?? j.error);
      const sig = await w.signAndSend(j.tx, (s) => setStatus({ kind: s }));
      setStatus({ kind: "done", sig });
      if (body.kind === "initVault") await loadMine(w.publicKey);
      else await loadVault(j.vault, true);
    } catch (e) {
      setStatus({ kind: "failed", detail: e instanceof Error ? e.message.slice(0, 160) : "" });
    }
  };

  return (
    <div className="page">
      <section className="page-head">
        <p className="kicker">{t.nav.vault}</p>
        <header className="major">
          <h1>{t.console.title}</h1>
        </header>
        <p className="lead">{t.console.lead}</p>
        <p className="devnet-note">{t.console.devnet}</p>
      </section>

      <div className="panel wallet-bar">
        {w.publicKey ? (
          <>
            <span className="status-pill running">
              <span className="dot" /> {t.console.connected} · {w.walletName}
            </span>
            <Addr a={w.publicKey} n={6} />
            <button className="btn ghost" onClick={() => w.disconnect()}>
              {t.console.disconnect}
            </button>
          </>
        ) : (
          <>
            <b className="wb-title">{t.console.connect}</b>
            {w.ready && w.wallets.length === 0 ? <p className="dim small">{t.console.noWallet}</p> : null}
            <div className="wallet-list">
              {(w.wallets.length ? w.wallets.map((x) => ({ name: x.name, icon: x.icon, ok: true })) : [
                { name: "Phantom", icon: "", ok: false },
                { name: "Solflare", icon: "", ok: false },
                { name: "Backpack", icon: "", ok: false },
              ]).map((x) => (
                <button key={x.name} className="btn wallet" disabled={!x.ok} onClick={() => w.connect(x.name).catch(() => setStatus({ kind: "failed" }))}>
                  <span className="w-mono" aria-hidden="true">{x.name[0]}</span> {x.name}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {status ? (
        <p className={`tx-status ${status.kind}`}>
          {t.console.tx[status.kind]}{" "}
          {status.sig ? (
            <a href={explorer("tx", status.sig)} target="_blank" rel="noreferrer" className="mono">
              {short(status.sig, 6)} ↗
            </a>
          ) : null}
          {status.detail ? <span className="small dim"> {status.detail}</span> : null}
        </p>
      ) : null}

      <div className="console-grid">
        <aside className="panel">
          <h3 className="ph">{t.console.yourVaults}</h3>
          {w.publicKey && vaults.length === 0 ? <p className="dim small">{t.console.noVaults}</p> : null}
          <ul className="vault-list">
            {vaults.map((a) => (
              <li key={a}>
                <button className={`vchip ${selected === a ? "on" : ""}`} onClick={() => loadVault(a)}>
                  {short(a, 6)}
                </button>
              </li>
            ))}
          </ul>
          <p className="small dim">{t.console.demoHint}</p>
          <button className={`btn ghost ${selected === DEMO_VAULT ? "on" : ""}`} onClick={() => loadVault(DEMO_VAULT)}>
            {t.console.openDemo}
          </button>
        </aside>

        <div className="console-main">
          {bundle ? (
            <>
              <div className="vault-id">
                <span className="dim small">{t.console.pick}</span> <Addr a={bundle.vault.address} n={6} />{" "}
                <Link className="small" href={`/receipts?vault=${bundle.vault.address}`}>
                  {t.nav.receipts} →
                </Link>
              </div>
              {!isOwner ? <p className="info-box">{w.publicKey ? t.console.notOwner : t.console.connectToManage}</p> : null}
              <div className="two">
                <VaultSummary v={bundle.vault} />
                <PolicyGrid v={bundle.vault} />
              </div>

              <section className="panel act">
                <h3 className="ph">{t.console.killTitle}</h3>
                <p className="small dim">{t.console.killLead}</p>
                {bundle.vault.paused ? (
                  <button className="btn primary" disabled={!isOwner} onClick={() => run({ kind: "unpause", vault: bundle.vault.address })}>
                    ▶ {t.console.unpause}
                  </button>
                ) : (
                  <button className="btn danger" disabled={!isOwner} onClick={() => run({ kind: "pause", vault: bundle.vault.address })}>
                    ⏸ {t.console.pause}
                  </button>
                )}
              </section>

              <section className="panel act">
                <h3 className="ph">{t.console.agentTitle}</h3>
                <p className="small dim">{t.console.agentLead}</p>
                <div className="row">
                  <input className="mono grow" placeholder={t.console.agentKey} value={agentKey} disabled={!isOwner} onChange={(e) => setAgentKey(e.target.value.trim())} spellCheck={false} />
                  <button className="btn primary" disabled={!isOwner || !agentKey} onClick={() => run({ kind: "setAgent", vault: bundle.vault.address, agent: agentKey })}>
                    {t.console.setAgent}
                  </button>
                  <button className="btn danger" disabled={!isOwner || bundle.vault.agent === DEFAULT_KEY} onClick={() => run({ kind: "setAgent", vault: bundle.vault.address, agent: DEFAULT_KEY })}>
                    {t.console.revoke}
                  </button>
                </div>
              </section>

              <section className="panel act">
                <h3 className="ph">{t.console.policyTitle}</h3>
                <p className="small dim">{t.console.policyLead}</p>
                <PolicyForm value={form} onChange={setForm} disabled={!isOwner} />
                <button className="btn primary" disabled={!isOwner} onClick={() => run({ kind: "setPolicy", vault: bundle.vault.address, policy: toPolicy(form) })}>
                  ✍ {t.console.signPolicy}
                </button>
              </section>

              <section className="panel act">
                <h3 className="ph">{t.console.fundsTitle}</h3>
                <p className="small dim">{t.console.fundsLead}</p>
                {bundle.tokens.length === 0 ? <p className="dim small">{t.console.noTokens}</p> : null}
                <table className="tbl">
                  <tbody>
                    {bundle.tokens.map((x) => (
                      <tr key={x.account}>
                        <td>
                          <b>{tokenLabel(x.mint)}</b>
                        </td>
                        <td className="mono">{units(x.amount, x.decimals)}</td>
                        <td className="small">
                          {t.console.depositTo} <Addr a={x.account} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="row">
                  <select value={wd.mint} disabled={!isOwner || !bundle.tokens.length} onChange={(e) => setWd({ ...wd, mint: e.target.value })}>
                    {bundle.tokens.map((x) => (
                      <option key={x.mint} value={x.mint}>
                        {tokenLabel(x.mint)}
                      </option>
                    ))}
                  </select>
                  <input className="mono grow" inputMode="numeric" placeholder={t.console.withdrawAmount} value={wd.amount} disabled={!isOwner} onChange={(e) => setWd({ ...wd, amount: e.target.value.replace(/\D/g, "") })} />
                  <button className="btn primary" disabled={!isOwner || !wd.amount || !wd.mint} onClick={() => run({ kind: "withdraw", vault: bundle.vault.address, mint: wd.mint, amount: wd.amount })}>
                    {t.console.withdraw}
                  </button>
                </div>
                <div className="row">
                  <input className="mono grow" placeholder={t.console.mint} value={mint} disabled={!isOwner} onChange={(e) => setMint(e.target.value.trim())} spellCheck={false} />
                  <button className="btn ghost" disabled={!isOwner || !mint} onClick={() => run({ kind: "openTokenAccount", vault: bundle.vault.address, mint })}>
                    {t.console.openAccount}
                  </button>
                </div>
              </section>
            </>
          ) : null}

          <section className="panel act create">
            <h3 className="ph">{t.console.create}</h3>
            <p className="small dim">{t.console.createLead}</p>
            <PolicyForm value={createForm} onChange={setCreateForm} disabled={!w.publicKey} />
            <button className="btn primary" disabled={!w.publicKey} onClick={() => run({ kind: "initVault", vaultId: String(Date.now()), policy: toPolicy(createForm) })}>
              ✍ {t.console.createBtn}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
