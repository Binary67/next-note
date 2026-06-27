import { AdminLogin } from "@/app/admin/queue/admin-login";
import { QueueDashboard } from "@/app/admin/queue/queue-dashboard";
import { hasAdminSession, isAdminEnabled } from "@/lib/admin-auth";
import { readAdminQueueSnapshot } from "@/lib/admin-queue";
import { notFound } from "next/navigation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function AdminQueuePage() {
  if (!isAdminEnabled()) {
    notFound();
  }

  if (!(await hasAdminSession())) {
    return <AdminLogin />;
  }

  return <QueueDashboard snapshot={await readAdminQueueSnapshot()} />;
}
