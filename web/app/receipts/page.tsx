import type { Metadata } from "next";
import { Suspense } from "react";
import { ReceiptsView } from "./view";

export const metadata: Metadata = { title: "Live receipts · Purser" };

export default function Page() {
  return (
    <Suspense>
      <ReceiptsView />
    </Suspense>
  );
}
