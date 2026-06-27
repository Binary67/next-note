"use client";

import type {
  AdminQueueSnapshot,
  AdminQueueStatusTone,
} from "@/lib/admin-queue";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";

type MetricProps = {
  label: string;
  value: string;
  detail?: string;
  tone?: AdminQueueStatusTone;
};

export function QueueDashboard({
  snapshot,
}: {
  snapshot: AdminQueueSnapshot;
}) {
  const router = useRouter();
  const nowMs = useLiveNow(snapshot.generatedAt);
  const nextPublishMs = toTime(snapshot.nextPublishAt);
  const queueFill = Math.min(
    100,
    Math.round((snapshot.queuedCount / Math.max(snapshot.readyBufferTarget, 1)) * 100),
  );

  async function signOut() {
    await fetch("/api/admin/session", { method: "DELETE" });
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)]">
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 border-r border-[var(--app-line-soft)] bg-white/72 px-4 py-6 lg:flex lg:flex-col">
          <div className="px-2">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--app-muted)]">
              Admin
            </p>
            <h1 className="mt-2 text-xl font-semibold tracking-tight">
              Next Dispatch
            </h1>
          </div>

          <nav className="mt-8" aria-label="Admin navigation">
            <a
              className="flex h-10 items-center rounded-lg bg-[var(--app-text)] px-3 text-sm font-semibold text-white"
              href="/admin/queue"
            >
              Queue
            </a>
          </nav>

          <button
            className="mt-auto h-10 rounded-lg border border-[var(--app-line)] bg-white px-3 text-sm font-semibold text-[var(--app-muted-strong)] transition hover:border-[var(--app-muted)] hover:text-[var(--app-text)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)]"
            type="button"
            onClick={signOut}
          >
            Sign out
          </button>
        </aside>

        <section className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 border-b border-[var(--app-line-soft)] bg-[rgba(245,245,247,0.86)] px-4 py-4 backdrop-blur-xl lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--app-muted)] lg:hidden">
                  Admin
                </p>
                <h2 className="text-2xl font-semibold tracking-tight">
                  Queue
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <StatusPill
                  label={snapshot.status.label}
                  tone={snapshot.status.tone}
                />
                <button
                  className="h-10 rounded-lg border border-[var(--app-line)] bg-white px-3 text-sm font-semibold text-[var(--app-muted-strong)] transition hover:border-[var(--app-muted)] hover:text-[var(--app-text)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)]"
                  type="button"
                  onClick={() => router.refresh()}
                >
                  Refresh
                </button>
                <button
                  className="h-10 rounded-lg border border-[var(--app-line)] bg-white px-3 text-sm font-semibold text-[var(--app-muted-strong)] transition hover:border-[var(--app-muted)] hover:text-[var(--app-text)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)] lg:hidden"
                  type="button"
                  onClick={signOut}
                >
                  Sign out
                </button>
              </div>
            </div>
          </header>

          <div className="mx-auto w-full max-w-[1180px] px-4 py-6 lg:px-8 lg:py-8">
            <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <Metric
                label="Queue status"
                value={snapshot.status.label}
                detail={snapshot.status.detail}
                tone={snapshot.status.tone}
              />
              <Metric
                label="Next publish"
                value={formatDateTime(snapshot.nextPublishAt)}
                detail={`Batch size ${snapshot.publishBatchSize}`}
              />
              <Metric
                label="Time remaining"
                value={formatCountdown(nextPublishMs, nowMs)}
                detail={`${snapshot.publishIntervalMinutes} min interval`}
              />
              <Metric
                label="Queued posts"
                value={`${snapshot.queuedCount}`}
                detail={`${queueFill}% of ready buffer`}
              />
            </section>

            <section className="mt-6 grid gap-6 2xl:grid-cols-[minmax(0,1fr)_300px]">
              <div className="overflow-hidden rounded-lg border border-[var(--app-line-soft)] bg-white">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--app-line-soft)] px-5 py-4">
                  <div>
                    <h3 className="text-base font-semibold">Queue</h3>
                    <p className="mt-1 text-sm leading-5 text-[var(--app-muted)]">
                      Posts are listed in publish order.
                    </p>
                  </div>
                  <p className="text-sm text-[var(--app-muted)]">
                    Updated {formatDateTime(snapshot.generatedAt)}
                  </p>
                </div>

                {snapshot.queue.length > 0 ? (
                  <div>
                    <div className="hidden grid-cols-[112px_minmax(0,2fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_minmax(0,0.65fr)_minmax(0,0.9fr)] gap-5 border-b border-[var(--app-line-soft)] px-5 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-[var(--app-muted)] lg:grid">
                      <div>Status</div>
                      <div>Post</div>
                      <div>Source</div>
                      <div>Scheduled</div>
                      <div>ETA</div>
                      <div>Queued</div>
                    </div>

                    {snapshot.queue.map((post) => {
                      const scheduledMs = toTime(post.scheduledPublishAt);
                      const isDue = scheduledMs !== null && scheduledMs <= nowMs;

                      return (
                        <article
                          key={post.id}
                          className="grid gap-4 border-b border-[var(--app-line-soft)] px-5 py-4 text-sm last:border-0 lg:grid-cols-[112px_minmax(0,2fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_minmax(0,0.65fr)_minmax(0,0.9fr)] lg:gap-5"
                        >
                          <div className="min-w-0">
                            <StatusPill
                              label={isDue ? "Ready" : "Scheduled"}
                              tone={isDue ? "success" : "neutral"}
                            />
                          </div>

                          <div className="min-w-0">
                            <p className="font-semibold leading-5">
                              {post.title}
                            </p>
                            <p className="mt-1 line-clamp-2 text-sm leading-5 text-[var(--app-muted)]">
                              {post.sourceTitle}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {post.topics.map((topic) => (
                                <span
                                  key={topic}
                                  className="rounded-md bg-[var(--app-bg)] px-2 py-1 text-xs font-semibold text-[var(--app-muted-strong)]"
                                >
                                  {topic}
                                </span>
                              ))}
                              {post.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-md bg-white px-2 py-1 text-xs font-medium text-[var(--app-muted)] ring-1 ring-[var(--app-line-soft)]"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          </div>

                          <QueueField label="Source">
                            <a
                              className="break-words font-semibold text-[var(--app-blue)] hover:underline"
                              href={post.primaryUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {post.sourceLabel}
                            </a>
                          </QueueField>
                          <QueueField label="Scheduled">
                            {formatDateTime(post.scheduledPublishAt)}
                          </QueueField>
                          <QueueField label="ETA" strong>
                            {formatCountdown(scheduledMs, nowMs)}
                          </QueueField>
                          <QueueField label="Queued">
                            {formatDateTime(post.queuedAt)}
                          </QueueField>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="px-5 py-16 text-center">
                    <p className="text-base font-semibold">No queued posts</p>
                    <p className="mt-2 text-sm text-[var(--app-muted)]">
                      The dashboard will show publish timing after posts enter the queue.
                    </p>
                  </div>
                )}
              </div>

              <aside className="space-y-4">
                <div className="rounded-lg border border-[var(--app-line-soft)] bg-white p-5">
                  <h3 className="text-base font-semibold">Publishing</h3>
                  <dl className="mt-4 space-y-3 text-sm">
                    <DetailRow
                      label="Last published"
                      value={formatOptionalDateTime(snapshot.lastPublishedAt)}
                    />
                    <DetailRow
                      label="Published posts"
                      value={`${snapshot.publishedCount}`}
                    />
                    <DetailRow
                      label="Ready buffer"
                      value={`${snapshot.queuedCount}/${snapshot.readyBufferTarget}`}
                    />
                    <DetailRow
                      label="Last generation"
                      value={formatOptionalDateTime(snapshot.lastGenerationRunAt)}
                    />
                  </dl>
                </div>

                {snapshot.lastError ? (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-5 text-red-900">
                    <h3 className="text-base font-semibold">Last error</h3>
                    <p className="mt-2 text-sm leading-6">{snapshot.lastError}</p>
                  </div>
                ) : null}
              </aside>
            </section>
          </div>
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value, detail, tone = "neutral" }: MetricProps) {
  return (
    <div className="rounded-lg border border-[var(--app-line-soft)] bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-[var(--app-muted)]">{label}</p>
        <span className={`mt-1 size-2 rounded-full ${toneClass(tone).dot}`} />
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight">{value}</p>
      {detail ? (
        <p className="mt-2 min-h-10 text-sm leading-5 text-[var(--app-muted)]">
          {detail}
        </p>
      ) : null}
    </div>
  );
}

function StatusPill({
  label,
  tone,
}: {
  label: string;
  tone: AdminQueueStatusTone;
}) {
  const classes = toneClass(tone);

  return (
    <span
      className={`inline-flex h-7 items-center rounded-md px-2.5 text-xs font-semibold ${classes.badge}`}
    >
      {label}
    </span>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-[var(--app-muted)]">{label}</dt>
      <dd className="max-w-[160px] text-right font-semibold text-[var(--app-muted-strong)]">
        {value}
      </dd>
    </div>
  );
}

function QueueField({
  children,
  label,
  strong = false,
}: {
  children: ReactNode;
  label: string;
  strong?: boolean;
}) {
  return (
    <div
      className={`min-w-0 leading-5 ${
        strong ? "font-medium" : "text-[var(--app-muted-strong)]"
      }`}
    >
      <p className="mb-1 text-xs font-semibold uppercase tracking-[0.1em] text-[var(--app-muted)] lg:hidden">
        {label}
      </p>
      {children}
    </div>
  );
}

function useLiveNow(initialIso: string): number {
  const initialTime = useMemo(() => toTime(initialIso) ?? 0, [initialIso]);
  const [nowMs, setNowMs] = useState(initialTime);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  return nowMs;
}

function formatDateTime(value: string | null): string {
  const time = toTime(value);

  if (time === null) {
    return "Not scheduled";
  }

  const date = new Date(time);
  const hours = date.getHours();
  const hour = hours % 12 || 12;
  const minute = date.getMinutes().toString().padStart(2, "0");
  const period = hours >= 12 ? "PM" : "AM";

  return `${monthName(date)} ${date.getDate()}, ${hour}:${minute} ${period}`;
}

function formatOptionalDateTime(value: string | null): string {
  const time = toTime(value);

  if (time === null) {
    return "None";
  }

  return formatDateTime(value);
}

function formatCountdown(targetMs: number | null, nowMs: number): string {
  if (targetMs === null) {
    return "Not scheduled";
  }

  const remainingSeconds = Math.max(0, Math.floor((targetMs - nowMs) / 1000));

  if (remainingSeconds === 0) {
    return "Due now";
  }

  const days = Math.floor(remainingSeconds / 86400);
  const hours = Math.floor((remainingSeconds % 86400) / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;

  if (days > 0) {
    return `${days}d ${hours}h`;
  }

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  return `${minutes}m ${seconds}s`;
}

function toTime(value: string | null): number | null {
  if (!value) {
    return null;
  }

  const time = new Date(value).getTime();

  return Number.isFinite(time) ? time : null;
}

function monthName(date: Date): string {
  return [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ][date.getMonth()];
}

function toneClass(tone: AdminQueueStatusTone): {
  badge: string;
  dot: string;
} {
  if (tone === "success") {
    return {
      badge: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
      dot: "bg-emerald-500",
    };
  }

  if (tone === "warning") {
    return {
      badge: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
      dot: "bg-amber-500",
    };
  }

  if (tone === "danger") {
    return {
      badge: "bg-red-50 text-red-700 ring-1 ring-red-200",
      dot: "bg-red-500",
    };
  }

  return {
    badge: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
    dot: "bg-slate-400",
  };
}
