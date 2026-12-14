"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function MediaRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace(`/settings/media${window.location.search || ""}`);
  }, [router]);
  return null;
}
