import type { Metadata } from "next";
import OopsPage from "@/components/OopsPage";
import { pageTitle } from "@/lib/brand";

// 없는 주소 → 일기장 한 쪽 모양 404 (기본 영어 화면 대신)
export const metadata: Metadata = { title: pageTitle("없는 쪽이에요") };

export default function NotFound() {
  return <OopsPage kind="missing" />;
}
