import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { RecordedResponse } from "../src/coingecko.ts";
import { hashEvidence } from "../src/coingecko.ts";
import { parseReferencePool, parseSimplePrice, parseTokenPrice, parseTokenRisk, riskFlags } from "../src/market.ts";
import { amountForUsd, decimalToUnits, deviationBps, formatUnits, formatUsd, toMicroUsd, usdValue } from "../src/units.ts";
import { quote } from "../src/venue.ts";

const fixture = (name: string, endpoint = `/fixture/${name}`): RecordedResponse => ({
  endpoint,
  status: 200,
  requestId: "req-1",
  dataId: null,
  fetchedAt: 1_765_000_000,
  body: readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"),
});
const raw = (body: unknown): RecordedResponse => ({ ...fixture("info.json"), body: JSON.stringify(body) });

const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const JUP = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";

test("decimal strings become fixed point units with half up rounding", () => {
  assert.equal(decimalToUnits("0.2158734580867", 6), 215873n);
  assert.equal(decimalToUnits("0.0000005", 6), 1n);
  assert.equal(decimalToUnits("12", 6), 12_000_000n);
  assert.equal(toMicroUsd(0.99987), 999870n);
  assert.throws(() => decimalToUnits("1e-7", 6));
  assert.throws(() => decimalToUnits("-1", 6));
});

test("formatting round trips", () => {
  assert.equal(formatUnits(12_345_000n, 6), "12.345");
  assert.equal(formatUnits(-5n, 6), "-0.000005");
  assert.equal(formatUsd(11_973_900n), "$11.9739");
});

test("usd value and amount for usd mirror each other", () => {
  const price = 215_873n; // 0.215873 USD per JUP
  const amount = amountForUsd(10_000_000n, price, 6);
  const back = usdValue(amount, price, 6);
  assert.ok(back <= 10_000_000n && 10_000_000n - back <= 1n);
  assert.throws(() => amountForUsd(1n, 0n, 6), /price is zero/);
});

test("deviation in basis points is symmetric around the reference", () => {
  assert.equal(deviationBps(1_000_000n, 1_030_000n), 300n);
  assert.equal(deviationBps(1_000_000n, 970_000n), 300n);
  assert.throws(() => deviationBps(0n, 1n));
});

test("onchain token price parses for each address", () => {
  const r = fixture("token_price.json");
  assert.equal(parseTokenPrice(r, USDC), 999877n);
  assert.equal(parseTokenPrice(r, JUP), 215873n);
  assert.throws(() => parseTokenPrice(r, "missing"));
});

test("aggregated simple price parses by coin id", () => {
  const r = raw({ "usd-coin": { usd: 0.99982, last_updated_at: 1 } });
  assert.equal(parseSimplePrice(r, "usd-coin"), 999820n);
  assert.throws(() => parseSimplePrice(r, "jupiter-exchange-solana"));
});

test("reference pool is the most traded pool from a real response", () => {
  const p = parseReferencePool(fixture("pools.json"));
  assert.equal(p.poolAddress, "C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg");
  assert.equal(p.liquidityUsd, 1_447_931n);
  assert.equal(p.createdAt, Math.floor(Date.parse("2024-03-19T03:11:43Z") / 1000));
});

test("a fake pool with a huge reserve but little trading is not the reference", () => {
  const pool = (address: string, reserve: string, vol: string, created: string) => ({
    attributes: { address, name: address, reserve_in_usd: reserve, volume_usd: { h24: vol }, pool_created_at: created },
  });
  const r = raw({
    data: [
      pool("fake", "8000000000", "120", "2026-12-01T00:00:00Z"),
      pool("real", "15000000", "9000000", "2023-01-01T00:00:00Z"),
    ],
  });
  assert.equal(parseReferencePool(r).poolAddress, "real");
  assert.throws(() => parseReferencePool(raw({ data: [] })));
});

test("token risk parses and flags only matter when buying", () => {
  const risk = parseTokenRisk(fixture("info.json"));
  assert.equal(risk.mintAuthority, "no");
  assert.equal(risk.freezeAuthority, "no");
  assert.equal(risk.top10Pct, 64.6541);
  assert.deepEqual(riskFlags(risk, 85), []);
  assert.equal(riskFlags(risk, 50).length, 1);

  const issuer = { ...risk, mintAuthority: "yes", freezeAuthority: "yes" };
  assert.equal(riskFlags(issuer, 85, true).length, 2);
  assert.deepEqual(riskFlags(issuer, 85, false), []);
  assert.deepEqual(riskFlags({ ...risk, isHoneypot: "yes" }, 85, false), ["flagged as honeypot"]);
});

test("evidence hash is deterministic and changes with any byte of the body", () => {
  const a = { purpose: "x", responses: [fixture("token_price.json")] };
  const b = { purpose: "another label", responses: [fixture("token_price.json")] };
  assert.equal(hashEvidence(a).toString("hex"), hashEvidence(b).toString("hex"));
  const tampered = { purpose: "x", responses: [{ ...a.responses[0], body: a.responses[0].body.replace("0.99", "0.98") }] };
  assert.notEqual(hashEvidence(a).toString("hex"), hashEvidence(tampered).toString("hex"));
  assert.equal(hashEvidence(a).length, 32);
});

test("simulated venue quotes follow their mode", () => {
  const usdc = 1_000_000n;
  const jup = 200_000n;
  const fair = quote("fair", 10_000_000n, 6, usdc, 6, jup);
  assert.equal(fair.outQuoted, 49_850_000n);
  assert.equal(fair.outDelivered, fair.outQuoted);
  assert.equal(deviationBps(usdc, fair.impliedInPriceUsd), 30n);

  const wide = quote("wide", 10_000_000n, 6, usdc, 6, jup);
  assert.equal(deviationBps(usdc, wide.impliedInPriceUsd), 400n);

  const short = quote("short", 10_000_000n, 6, usdc, 6, jup);
  assert.equal(short.outDelivered, (short.outQuoted * 9_200n) / 10_000n);
});
