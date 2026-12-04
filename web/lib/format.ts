export function units(raw: string | bigint, decimals: number, maxFrac = 4): string {
  const v = BigInt(raw);
  const base = 10n ** BigInt(decimals);
  const int = v / base;
  let frac = (v % base).toString().padStart(decimals, "0").slice(0, maxFrac).replace(/0+$/, "");
  return `${int.toLocaleString("en-US")}${frac ? "." + frac : ""}`;
}
export const usd = (micro: string | bigint, maxFrac = 2) => "$" + units(micro, 6, maxFrac);
export const usdWhole = (v: string | bigint) => "$" + BigInt(v).toLocaleString("en-US");
export const bps = (v: string | number) => `${v} bps`;

export function duration(secs: number, u: { days: string; hours: string; minutes: string }): string {
  if (secs >= 86400) return `${Math.floor(secs / 86400)} ${u.days}`;
  if (secs >= 3600) return `${Math.floor(secs / 3600)} ${u.hours}`;
  return `${Math.max(1, Math.floor(secs / 60))} ${u.minutes}`;
}

export function when(unix: string | number, locale: string): string {
  const n = Number(unix);
  if (!n) return "";
  return new Date(n * 1000).toLocaleString(locale, { dateStyle: "medium", timeStyle: "medium" });
}
