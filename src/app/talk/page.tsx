import type { Metadata } from "next";
import TalkPage from "@/components/TalkPage";
import { pageTitle } from "@/lib/brand";

export const metadata: Metadata = { title: pageTitle("선생님과 상담하기") };

export default function Page() {
  return <TalkPage />;
}
