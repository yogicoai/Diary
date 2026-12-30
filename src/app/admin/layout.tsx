import type { Metadata } from "next";
import AdminShell from "@/components/admin/AdminShell";
import { pageTitle } from "@/lib/brand";
import "./admin.css";

export const metadata: Metadata = { title: pageTitle("교무실"), robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
