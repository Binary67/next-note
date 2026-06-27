import { isAdminEnabled } from "@/lib/admin-auth";
import { notFound, redirect } from "next/navigation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function AdminPage() {
  if (!isAdminEnabled()) {
    notFound();
  }

  redirect("/admin/queue");
}
