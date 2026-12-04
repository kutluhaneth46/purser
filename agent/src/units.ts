/** Fixed point helpers. USD values onchain use six decimals. */

export const USD_DECIMALS = 6;

/** Parses a decimal string such as "0.2158734580867" into integer units with `decimals` places, rounding half up. */
export function decimalToUnits(value: string | number, decimals: number): bigint {
  const s = typeof value === "number" ? numberToPlain(value) : value.trim();
  if (!/^\d+(\.\d+)?$/.test(s)) throw new Error(`not a plain decimal: ${s}`);
  const [int, frac = ""] = s.split(".");
  const padded = (frac + "0".repeat(decimals + 1)).slice(0, decimals + 1);
  let units = BigInt(int) * 10n ** BigInt(decimals) + BigInt(padded.slice(0, decimals) || "0");
  if (Number(padded[decimals]) >= 5) units += 1n;
  return units;
}

function numberToPlain(n: number): string {
  if (!Number.isFinite(n) || n < 0) throw new Error(`bad number ${n}`);
  return n.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 20 });
}

export function toMicroUsd(value: string | number): bigint {
  return decimalToUnits(value, USD_DECIMALS);
}

/** Formats integer units back into a decimal string. */
export function formatUnits(units: bigint, decimals: number, maxFraction = decimals): string {
  const neg = units < 0n;
  const abs = neg ? -units : units;
  const base = 10n ** BigInt(decimals);
  const int = abs / base;
  let frac = (abs % base).toString().padStart(decimals, "0").slice(0, maxFraction);
  frac = frac.replace(/0+$/, "");
  return `${neg ? "-" : ""}${int}${frac ? "." + frac : ""}`;
}

export function formatUsd(micro: bigint): string {
  return "$" + formatUnits(micro, USD_DECIMALS, 4);
}

/** USD value in micro USD of `amount` base units at `priceMicro` per whole token. Mirrors the program. */
export function usdValue(amount: bigint, priceMicro: bigint, decimals: number): bigint {
  return (amount * priceMicro) / 10n ** BigInt(decimals);
}

/** Base units of a token worth `usdMicro` at `priceMicro` per whole token. */
export function amountForUsd(usdMicro: bigint, priceMicro: bigint, decimals: number): bigint {
  if (priceMicro === 0n) throw new Error("price is zero");
  return (usdMicro * 10n ** BigInt(decimals)) / priceMicro;
}

export function deviationBps(reference: bigint, other: bigint): bigint {
  if (reference === 0n) throw new Error("reference is zero");
  const diff = reference > other ? reference - other : other - reference;
  return (diff * 10_000n) / reference;
}
