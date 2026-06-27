import {
  readGeneratedPost,
  readPostCommentThreads,
} from "@/lib/generated-post-store";
import type { GeneratedPost } from "@/lib/generated-post-types";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import PostDiscussion from "./post-discussion";

type PostPageProps = {
  params: Promise<{ id: string }>;
};

export default async function PostPage({ params }: PostPageProps) {
  const { id } = await params;
  const post = await readGeneratedPost(id);

  if (!post) {
    notFound();
  }

  const commentThreads = await readPostCommentThreads(id);
  const paragraphs = post.generated.body
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  const [leadParagraph, ...bodyParagraphs] = paragraphs;

  return (
    <main className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)]">
      <header className="app-glass sticky top-0 z-40 border-b border-[var(--app-line-soft)]">
        <div className="mx-auto grid h-16 w-full max-w-[1180px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-6 lg:px-5">
          <Link
            className="flex h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-[var(--app-text)] transition hover:bg-white focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.14)]"
            href="/"
            aria-label="Back to feed"
          >
            <BackIcon className="size-5" />
            <span className="hidden sm:inline">Feed</span>
          </Link>
          <Link
            className="min-w-0 text-center focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)]"
            href="/"
            aria-label="Open Next Dispatch feed"
          >
            <span className="block truncate text-base font-semibold text-[var(--app-blue)]">
              Next Dispatch
            </span>
            <span className="hidden truncate text-xs text-[var(--app-muted)] sm:block">
              {post.source.sourceLabel} source · {formatDate(post.meta.createdAt)}
            </span>
          </Link>
          <div className="flex justify-end">
            <a
              className="hidden h-10 items-center rounded-full px-3 text-sm font-semibold text-[var(--app-muted-strong)] transition hover:bg-white hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)] sm:flex"
              href="#discussion"
            >
              Discussion
            </a>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1180px] gap-6 px-0 pb-16 sm:px-6 sm:pt-6 lg:grid-cols-[minmax(0,760px)_320px] lg:px-5">
        <article className="feed-enter min-w-0 overflow-hidden bg-[var(--app-surface)] shadow-[0_0_0_1px_var(--app-line-soft)] sm:rounded-[28px]">
          <div className="relative aspect-[4/3] overflow-hidden bg-[var(--app-bg)] sm:aspect-[16/10]">
            <Image
              src={post.generated.imagePath}
              alt={post.generated.imageAlt}
              fill
              sizes="(min-width: 1024px) 760px, (min-width: 640px) calc(100vw - 48px), 100vw"
              className="object-cover"
              preload
            />
          </div>

          <div className="px-4 pb-12 pt-6 sm:px-8 sm:pb-14">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--app-muted)]">
              <span>Next Dispatch</span>
              <span aria-hidden="true">·</span>
              <span>{post.source.sourceLabel} source</span>
              <span aria-hidden="true">·</span>
              <time dateTime={post.meta.createdAt}>
                {formatDate(post.meta.createdAt)}
              </time>
              {post.generated.topics.map((topic) => (
                <span
                  key={topic}
                  className="rounded-full bg-[var(--app-bg)] px-3 py-1 text-sm font-semibold text-[var(--app-muted-strong)]"
                >
                  {topic}
                </span>
              ))}
            </div>

            <h1 className="mt-5 text-[2rem] font-bold leading-tight tracking-[0] sm:text-[2.45rem]">
              {post.generated.title}
            </h1>
            <p className="mt-4 max-w-[42rem] text-lg leading-8 text-[var(--app-muted)]">
              {post.generated.description}
            </p>

            {leadParagraph ? (
              <div className="mt-8 border-t border-[var(--app-line-soft)] pt-8">
                <p className="text-[1.18rem] leading-9 text-[var(--app-text)]">
                  {leadParagraph}
                </p>
                {bodyParagraphs.length > 0 ? (
                  <div className="mt-6 space-y-5 text-[1.05rem] leading-8 text-[var(--app-text)]">
                    {bodyParagraphs.map((paragraph, index) => (
                      <p key={`${paragraph}-${index}`}>{paragraph}</p>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            <PostDiscussion
              key={post.id}
              postId={post.id}
              initialThreads={commentThreads}
            />

            <section
              id="sources"
              className="mt-10 scroll-mt-24 border-t border-[var(--app-line-soft)] pt-8"
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Sources</h2>
                  <p className="mt-1 text-sm leading-6 text-[var(--app-muted)]">
                    References for the original item and related discussion.
                  </p>
                </div>
                <Link
                  className="flex h-10 items-center gap-2 rounded-full border border-[var(--app-line)] px-4 text-sm font-semibold transition hover:border-[var(--app-blue)] hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)]"
                  href="/"
                >
                  <BackIcon className="size-4" />
                  Feed
                </Link>
              </div>
              <div className="mt-5 grid min-w-0 gap-3 sm:grid-cols-2">
                <SourceCard
                  href={post.source.primaryUrl}
                  label={post.source.primaryLabel}
                  detail={post.source.sourceTitle}
                />
                {post.source.secondaryUrl ? (
                  <SourceCard
                    href={post.source.secondaryUrl}
                    label={post.source.secondaryLabel ?? "Reference"}
                    detail={post.source.sourceBy}
                  />
                ) : null}
              </div>
            </section>
          </div>
        </article>

        <PostRail post={post} />
      </div>
    </main>
  );
}

function PostRail({ post }: { post: GeneratedPost }) {
  return (
    <aside className="feed-enter hidden lg:block">
      <div className="sticky top-24 space-y-4">
        <section className="app-glass overflow-hidden rounded-[22px] border border-white/70 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="p-5">
            <Link
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--app-blue)] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(0,113,227,0.18)] transition hover:bg-[var(--app-blue-hover)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.16)]"
              href="/"
            >
              <BackIcon className="size-4" />
              Back to feed
            </Link>

            <div className="mt-5 border-t border-[var(--app-line-soft)] pt-5">
              <h2 className="text-base font-semibold">Source</h2>
              <p className="mt-2 text-sm font-medium leading-6 text-[var(--app-text)]">
                {post.source.sourceTitle}
              </p>
              <dl className="mt-4 space-y-3 text-sm">
                <SourceFact label="Provider">
                  {post.source.sourceLabel}
                </SourceFact>
                <SourceFact label="Published">
                  {formatDate(post.source.publishedAt)}
                </SourceFact>
                {post.source.sourceBy ? (
                  <SourceFact label="By">{post.source.sourceBy}</SourceFact>
                ) : null}
              </dl>
            </div>
          </div>

          {post.source.score || post.source.comments ? (
            <div className="grid grid-cols-2 border-t border-[var(--app-line-soft)]">
              {post.source.score ? (
                <SourceStat label="Score" value={formatCount(post.source.score)} />
              ) : null}
              {post.source.comments ? (
                <SourceStat
                  label="Comments"
                  value={formatCount(post.source.comments)}
                />
              ) : null}
            </div>
          ) : null}

          <div className="border-t border-[var(--app-line-soft)] p-5">
            <h2 className="text-base font-semibold">References</h2>
            <div className="mt-4 grid gap-2">
              <RailLink href={post.source.primaryUrl}>
                {post.source.primaryLabel}
              </RailLink>
              {post.source.secondaryUrl ? (
                <RailLink href={post.source.secondaryUrl}>
                  {post.source.secondaryLabel ?? "Reference"}
                </RailLink>
              ) : null}
            </div>
          </div>

          <div className="border-t border-[var(--app-line-soft)] p-5">
            <h2 className="text-base font-semibold">Topics</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {post.generated.topics.map((topic) => (
                <span
                  key={topic}
                  className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-[var(--app-muted-strong)] ring-1 ring-[var(--app-line-soft)]"
                >
                  {topic}
                </span>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--app-line-soft)] p-5">
            <h2 className="text-base font-semibold">Tags</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {post.generated.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-white px-3 py-1.5 text-sm font-medium text-[var(--app-muted)] ring-1 ring-[var(--app-line-soft)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </section>
      </div>
    </aside>
  );
}

function SourceCard({
  href,
  label,
  detail,
}: {
  href: string;
  label: string;
  detail: string;
}) {
  return (
    <a
      className="group min-w-0 overflow-hidden rounded-[18px] border border-[var(--app-line-soft)] bg-[var(--app-bg)] p-4 transition hover:border-[var(--app-blue)] hover:bg-white focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)]"
      href={href}
      rel="noreferrer"
      target="_blank"
    >
      <span className="flex items-center justify-between gap-3 text-sm font-bold text-[var(--app-text)] group-hover:text-[var(--app-blue)]">
        {label}
        <ExternalIcon className="size-4 shrink-0" />
      </span>
      <span className="mt-2 block truncate text-sm text-[var(--app-muted)]">
        {detail}
      </span>
    </a>
  );
}

function SourceFact({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[86px_minmax(0,1fr)] gap-3">
      <dt className="text-[var(--app-muted)]">{label}</dt>
      <dd className="min-w-0 truncate font-medium text-[var(--app-muted-strong)]">
        {children}
      </dd>
    </div>
  );
}

function SourceStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-r border-[var(--app-line-soft)] p-5 last:border-r-0">
      <div className="text-2xl font-semibold tracking-[0]">{value}</div>
      <div className="mt-1 text-sm text-[var(--app-muted)]">{label}</div>
    </div>
  );
}

function RailLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      className="flex h-10 items-center justify-between gap-3 rounded-full border border-[var(--app-line)] bg-white/55 px-4 text-sm font-semibold transition hover:border-[var(--app-blue)] hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)]"
      href={href}
      rel="noreferrer"
      target="_blank"
    >
      <span className="min-w-0 truncate">{children}</span>
      <ExternalIcon className="size-4 shrink-0" />
    </a>
  );
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(count >= 10000 ? 0 : 1)}k`;
  }

  return String(count);
}

function BackIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="m15 18-6-6 6-6"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.2"
      />
    </svg>
  );
}

function ExternalIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M7 17 17 7M9 7h8v8"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}
