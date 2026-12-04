"use client";
import { COINGECKO_API } from "@/lib/config";
import { useI18n } from "./I18n";

export function Attribution() {
  const { t } = useI18n();
  return (
    <p className="attr">
      {t.attribution}{" "}
      <a href={COINGECKO_API} target="_blank" rel="noreferrer">
        <img src="/coingecko.svg" alt="" width={16} height={16} /> CoinGecko
      </a>
    </p>
  );
}
