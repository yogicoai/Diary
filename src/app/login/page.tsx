import type { Metadata } from "next";
import LoginPage from "@/components/LoginPage";
import { pageTitle } from "@/lib/brand";

export const metadata: Metadata = { title: pageTitle("이름표 만들기") };

export default function Page() {
  return <LoginPage />;
}
