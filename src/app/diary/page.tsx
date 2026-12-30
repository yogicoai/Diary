import type { Metadata } from "next";
import DiaryShelf from "@/components/DiaryShelf";
import { pageTitle } from "@/lib/brand";

export const metadata: Metadata = { title: pageTitle("내 일기장") };

export default function DiaryPage() {
  return <DiaryShelf />;
}
