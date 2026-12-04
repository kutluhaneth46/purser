import type { Metadata } from "next";
import { HowView } from "./view";

export const metadata: Metadata = { title: "How it works · Purser" };

export default function Page() {
  return <HowView />;
}
