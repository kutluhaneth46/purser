"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DEMO_VAULT } from "@/lib/config";
import type { VaultBundle } from "@/lib/types";
import { useI18n } from "@/components/I18n";
import { Attribution } from "@/components/Attribution";
import { Addr, PolicyGrid, ReceiptCard, VaultSummary } from "@/components/VaultParts";

type Filter = "all" | "allowed" | "denied";

export function ReceiptsView() {
  const { t } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const initial = params.get("vault") || DEMO_VAULT;
  const [input, setInput] = useState(initial);
  const [address, setAddress] = useState(initial);
  const [data, setData] = useState<VaultBundle | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");

  const load = useCallback(async (a: string) => {
    setLoading(true);
    setErr(null);
    setData(null);
    try {
      const r = await fetch(`/api/vault/${encodeURIComponent(a)}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) setErr(j.error ?? "rpc");
      else setData(j);
    } catch {
      setErr("rpc");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(address);
  }, [address, load]);

  const submit = (a: string) => {
    const v = a.trim();
    setInput(v);
    setAddress(v);
    router.replace(v === DEMO_VAULT ? "/receipts" : `/receipts?vault=${v}`);
  };

  const shown = useMemo(
    () => (data?.receipts ?? []).filter((r) => filter === "all" || (filter === "allowed" ? r.decision === "allowed" : r.decision !== "allowed")),
    [data, filter],
  );
  const errText = err === "not_found" ? t.receipts.notFound : err === "bad_address" ? t.receipts.badAddress : t.receipts.rpcError;

  return (
    <div className="wrap page">
      <section className="page-head">
        <span className="eyebrow">{t.nav.receipts}</span>
        <h1>{t.receipts.title}</h1>
        <p className="lead">{t.receipts.lead}</p>
        <form
          className="addr-form"
          onSubmit={(e) => {
            e.preventDefault();
            submit(input);
          }}
        >
          <label className="sr" htmlFor="vault-addr">
            {t.receipts.vaultLabel}
          </label>
          <input id="vault-addr" className="mono" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t.receipts.vaultLabel} spellCheck={false} />
          <button className="btn primary" type="submit">
            {t.receipts.load}
          </button>
          {address !== DEMO_VAULT ? (
            <button className="btn ghost" type="button" onClick={() => submit(DEMO_VAULT)}>
              {t.receipts.demo}
            </button>
          ) : null}
        </form>
      </section>

      {loading ? <p className="loading">{t.receipts.loading}</p> : null}
      {err ? <p className="error-box">{errText}</p> : null}

      {data ? (
        <>
          <div className="vault-top">
            <div className="vault-id">
              <span className="dim small">{t.receipts.summary}</span> <Addr a={data.vault.address} n={6} />
            </div>
            <VaultSummary v={data.vault} />
            <PolicyGrid v={data.vault} />
          </div>
          <div className="filters" role="tablist">
            {(["all", "allowed", "denied"] as Filter[]).map((f) => (
              <button key={f} role="tab" aria-selected={filter === f} className={`fchip ${filter === f ? "on" : ""} ${f}`} onClick={() => setFilter(f)}>
                {f === "all" ? t.receipts.all : f === "allowed" ? t.receipts.onlyAllowed : t.receipts.onlyDenied}{" "}
                <b>{f === "all" ? data.vault.receiptCount : f === "allowed" ? data.vault.allowedCount : data.vault.deniedCount}</b>
              </button>
            ))}
          </div>
          <Attribution />
          {shown.length === 0 ? <p className="dim">{t.receipts.empty}</p> : null}
          <div className="tickets">
            {shown.map((r) => (
              <ReceiptCard key={r.address} r={r} maxFill={data.vault.policy.maxFillDriftBps} />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
