import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import AdminMediaLibrary from "@/components/admin/AdminMediaLibrary";

export const dynamic = "force-dynamic";

export default async function AdminMediaPage({ searchParams }) {
  const admin = await requireUser(["admin"]);
  if (!admin) redirect("/login?next=/admin/media");

  const params = await searchParams;
  const userId = String(params?.user || "").trim();
  const usage = params?.usage === "used" || params?.usage === "unused" ? params.usage : "";

  return <AdminMediaLibrary initialUserId={userId} initialUsage={usage} />;
}
