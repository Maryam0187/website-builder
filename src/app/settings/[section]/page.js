"use client";

import { useParams } from "next/navigation";
import ProfilePage from "../../profile/page";

export default function SettingsSectionPage() {
  const params = useParams();
  const section = typeof params?.section === "string" ? params.section : "account";
  return <ProfilePage section={section} />;
}
