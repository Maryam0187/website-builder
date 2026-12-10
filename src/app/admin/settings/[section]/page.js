"use client";

import { useParams } from "next/navigation";
import AdminSettingsPage from "../page";

export default function AdminSettingsSectionPage() {
  const params = useParams();
  const section = typeof params?.section === "string" ? params.section : "pricing";
  return <AdminSettingsPage section={section} />;
}
