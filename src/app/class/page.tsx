import type { Metadata } from "next";
import { ClassList } from "@/components/ClassPages";
import { pageTitle } from "@/lib/brand";

export const metadata: Metadata = { title: pageTitle("우리 반") };

export default function Page() {
  return <ClassList />;
}
