"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

export function AdminLogin() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submitToken(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;

        setError(payload?.error ?? "Unable to open admin.");
        return;
      }

      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)]">
      <section className="mx-auto flex min-h-screen w-full max-w-[440px] flex-col justify-center px-6 py-12">
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--app-muted)]">
            Admin
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">
            Queue dashboard
          </h1>
          <p className="mt-3 text-sm leading-6 text-[var(--app-muted)]">
            Enter the admin token to view queue status and publish timing.
          </p>
        </div>

        <form
          className="rounded-lg border border-[var(--app-line-soft)] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
          onSubmit={submitToken}
        >
          <label
            className="block text-sm font-semibold text-[var(--app-muted-strong)]"
            htmlFor="admin-token"
          >
            Admin token
          </label>
          <input
            id="admin-token"
            className="mt-3 h-11 w-full rounded-lg border border-[var(--app-line)] bg-white px-3 text-base outline-none transition focus:border-[var(--app-blue)] focus:ring-4 focus:ring-[rgba(0,113,227,0.12)]"
            type="password"
            value={token}
            autoComplete="current-password"
            onChange={(event) => setToken(event.target.value)}
          />

          {error ? (
            <p className="mt-3 text-sm font-medium text-red-600">{error}</p>
          ) : null}

          <button
            className="mt-5 flex h-11 w-full items-center justify-center rounded-lg bg-[var(--app-text)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--app-muted-strong)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,0,0,0.14)] disabled:opacity-55"
            type="submit"
            disabled={isSubmitting || token.trim().length === 0}
          >
            {isSubmitting ? "Checking..." : "Open dashboard"}
          </button>
        </form>
      </section>
    </main>
  );
}
