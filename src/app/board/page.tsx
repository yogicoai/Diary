import type { Metadata } from "next";
import BoardPage from "@/components/BoardPage";
import { pageTitle } from "@/lib/brand";

export const metadata: Metadata = { title: pageTitle("교실 뒤 게시판") };

export default function Page() {
  return <BoardPage />;
}
