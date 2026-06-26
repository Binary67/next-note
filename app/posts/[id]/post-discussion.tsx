"use client";

import type {
  PostCommentMessage,
  PostCommentThread,
} from "@/lib/generated-post-types";
import { useState, type FormEvent } from "react";

type PostDiscussionProps = {
  postId: string;
  initialThreads: PostCommentThread[];
};

export default function PostDiscussion({
  postId,
  initialThreads,
}: PostDiscussionProps) {
  const [threads, setThreads] = useState(initialThreads);
  const [body, setBody] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmedBody = body.trim();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!trimmedBody || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/posts/${encodeURIComponent(postId)}/comments`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ body: trimmedBody }),
        },
      );
      const payload = (await response.json()) as {
        thread?: PostCommentThread;
        error?: string;
      };

      if (!response.ok || !payload.thread) {
        throw new Error(payload.error ?? "Unable to add comment.");
      }

      replaceThread(payload.thread);
      setBody("");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to add comment.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function replaceThread(thread: PostCommentThread): void {
    setThreads((current) =>
      sortThreadsByActivity([
        thread,
        ...current.filter((item) => item.id !== thread.id),
      ]),
    );
  }

  return (
    <section
      id="discussion"
      className="mt-10 scroll-mt-24 border-t border-[var(--app-line-soft)] pt-8"
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--app-text)]">
            Discussion
          </h2>
          <p className="mt-1 text-sm leading-6 text-[var(--app-muted)]">
            {formatThreadCount(threads.length)}
          </p>
        </div>
      </div>

      <form
        className="mt-5 rounded-[22px] bg-[var(--app-bg)] p-3 ring-1 ring-[var(--app-line-soft)]"
        onSubmit={handleSubmit}
      >
        <label className="sr-only" htmlFor="post-comment">
          Start a discussion thread
        </label>
        <textarea
          id="post-comment"
          className="min-h-28 w-full resize-none rounded-[18px] border border-transparent bg-white px-4 py-3 text-base leading-7 text-[var(--app-text)] outline-none transition placeholder:text-[var(--app-muted)] focus:border-[var(--app-blue)] focus:ring-4 focus:ring-[rgba(0,113,227,0.12)] disabled:opacity-70"
          maxLength={1200}
          placeholder="Start a new thread"
          value={body}
          disabled={isSubmitting}
          onChange={(event) => setBody(event.target.value)}
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <p
            className="min-h-5 text-sm text-[var(--app-muted)]"
            role={error ? "alert" : "status"}
          >
            {error ?? (isSubmitting ? "Replying" : "")}
          </p>
          <button
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-[var(--app-blue)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--app-blue-hover)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.16)] disabled:cursor-not-allowed disabled:opacity-50"
            type="submit"
            disabled={!trimmedBody || isSubmitting}
          >
            {isSubmitting ? "Posting" : "Start thread"}
          </button>
        </div>
      </form>

      <div className="mt-6 border-t border-[var(--app-line-soft)]">
        {threads.length === 0 ? (
          <p className="py-6 text-sm leading-6 text-[var(--app-muted)]">
            No threads yet.
          </p>
        ) : (
          threads.map((thread) => (
            <DiscussionThread
              key={thread.id}
              postId={postId}
              thread={thread}
              onThreadUpdate={replaceThread}
            />
          ))
        )}
      </div>
    </section>
  );
}

function DiscussionThread({
  postId,
  thread,
  onThreadUpdate,
}: {
  postId: string;
  thread: PostCommentThread;
  onThreadUpdate: (thread: PostCommentThread) => void;
}) {
  const [body, setBody] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rootMessage = thread.messages[0];
  const replies = thread.messages.slice(1);
  const trimmedBody = body.trim();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!trimmedBody || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(thread.id)}/messages`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ body: trimmedBody }),
        },
      );
      const payload = (await response.json()) as {
        thread?: PostCommentThread;
        error?: string;
      };

      if (!response.ok || !payload.thread) {
        throw new Error(payload.error ?? "Unable to add reply.");
      }

      onThreadUpdate(payload.thread);
      setBody("");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to add reply.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!rootMessage) {
    return null;
  }

  return (
    <article className="border-b border-[var(--app-line-soft)] py-6">
      <DiscussionMessage message={rootMessage} variant="root" />

      <div className="ml-4 mt-4 border-l-2 border-[var(--app-line-soft)] pl-4 sm:ml-12">
        {replies.length > 0 ? (
          <div className="space-y-4">
            {replies.map((message) => (
              <DiscussionMessage
                key={message.id}
                message={message}
                variant="reply"
              />
            ))}
          </div>
        ) : null}

        <form className="mt-4 flex gap-3" onSubmit={handleSubmit}>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--app-bg)] text-xs font-bold text-[var(--app-muted-strong)] ring-1 ring-[var(--app-line-soft)]">
            You
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <label
                className="text-sm font-semibold"
                htmlFor={`thread-reply-${thread.id}`}
              >
                You
              </label>
              <span
                className="min-h-4 text-xs text-[var(--app-muted)]"
                role={error ? "alert" : "status"}
              >
                {error ?? (isSubmitting ? "Replying" : "")}
              </span>
            </div>
            <textarea
              id={`thread-reply-${thread.id}`}
              className="mt-2 min-h-20 w-full resize-none rounded-[16px] border border-[var(--app-line-soft)] bg-white px-3 py-2 text-sm leading-6 text-[var(--app-text)] outline-none transition placeholder:text-[var(--app-muted)] focus:border-[var(--app-blue)] focus:ring-4 focus:ring-[rgba(0,113,227,0.12)] disabled:opacity-70"
              maxLength={1200}
              placeholder="Reply in this thread"
              value={body}
              disabled={isSubmitting}
              onChange={(event) => setBody(event.target.value)}
            />
            <div className="mt-2 flex justify-end">
              <button
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-[var(--app-line)] bg-white px-4 text-sm font-semibold text-[var(--app-text)] transition hover:border-[var(--app-blue)] hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)] disabled:cursor-not-allowed disabled:opacity-50"
                type="submit"
                disabled={!trimmedBody || isSubmitting}
              >
                {isSubmitting ? "Posting" : "Reply"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </article>
  );
}

function DiscussionMessage({
  message,
  variant,
}: {
  message: PostCommentMessage;
  variant: "root" | "reply";
}) {
  const isAssistant = message.role === "assistant";
  const label = isAssistant
    ? variant === "reply"
      ? "Reply from Next Dispatch"
      : "Next Dispatch"
    : variant === "reply"
      ? "You replied"
      : "You";

  return (
    <div className="flex gap-3">
      <span
        className={`flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
          isAssistant
            ? "bg-[var(--app-blue-soft)] text-[var(--app-blue)]"
            : "bg-[var(--app-bg)] text-[var(--app-muted-strong)] ring-1 ring-[var(--app-line-soft)]"
        }`}
      >
        {isAssistant ? "ND" : "You"}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">{label}</span>
          <time
            className="text-xs text-[var(--app-muted)]"
            dateTime={message.createdAt}
          >
            {formatMessageTime(message.createdAt)}
          </time>
        </div>
        <div
          className={`mt-2 space-y-3 rounded-[18px] px-4 py-3 text-sm leading-6 ${
            isAssistant
              ? "bg-[var(--app-bg)] text-[var(--app-text)]"
              : "bg-[var(--app-blue-soft)] text-[var(--app-muted-strong)]"
          } ${variant === "root" ? "sm:text-base sm:leading-7" : ""}`}
        >
          {splitParagraphs(message.body).map((paragraph, index) => (
            <p key={`${message.id}-${index}`}>{paragraph}</p>
          ))}
        </div>
        {isAssistant && message.citations && message.citations.length > 0 ? (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--app-muted)]">
            <span className="font-semibold uppercase tracking-[0.08em]">
              Sources
            </span>
            {message.citations.map((citation) => (
              <a
                key={citation.url}
                className="max-w-full truncate rounded-full bg-[var(--app-bg)] px-2.5 py-1 font-medium text-[var(--app-blue)] transition hover:bg-[var(--app-blue-soft)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.12)]"
                href={citation.url}
                rel="noreferrer"
                target="_blank"
              >
                {citation.title}
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function splitParagraphs(value: string): string[] {
  return value
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

function sortThreadsByActivity(
  threads: PostCommentThread[],
): PostCommentThread[] {
  return [...threads].sort((a, b) =>
    getThreadActivityAt(b).localeCompare(getThreadActivityAt(a)),
  );
}

function getThreadActivityAt(thread: PostCommentThread): string {
  const lastMessage = thread.messages[thread.messages.length - 1];

  return lastMessage?.createdAt ?? thread.createdAt;
}

function formatThreadCount(count: number): string {
  if (count === 0) {
    return "No threads";
  }

  if (count === 1) {
    return "1 thread";
  }

  return `${count} threads`;
}

function formatMessageTime(value: string): string {
  const createdAt = new Date(value).getTime();
  const diff = Date.now() - createdAt;
  const minutes = Math.max(0, Math.floor(diff / 60000));

  if (minutes < 1) {
    return "now";
  }

  if (minutes < 60) {
    return `${minutes}m ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours}h ago`;
  }

  return `${Math.floor(hours / 24)}d ago`;
}
