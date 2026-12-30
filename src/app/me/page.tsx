import type { Metadata } from "next";
import MePage from "@/components/MePage";
import { pageTitle } from "@/lib/brand";

export const metadata: Metadata = { title: pageTitle("나") };

export default function Page() {
  return <MePage />;
}
