import {
  readGeneratedPost,
  readPostCommentThreads,
} from "@/lib/generated-post-store";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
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

  return (
    <main className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)]">
      <article className="mx-auto min-h-screen w-full max-w-[760px] border-x border-[var(--app-line)] bg-[var(--app-surface)]">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-[var(--app-line)] bg-[rgba(255,255,255,0.94)] px-4 backdrop-blur-xl">
          <Link
            className="flex size-10 items-center justify-center rounded-full text-[var(--app-text)] transition hover:bg-[var(--app-bg)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.12)]"
            href="/"
            aria-label="Back to feed"
          >
            <BackIcon className="size-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold">Post</h1>
            <p className="truncate text-sm text-[var(--app-muted)]">
              {formatDate(post.meta.createdAt)}
            </p>
          </div>
        </header>

        <div className="px-4 pb-16 pt-5 sm:px-6">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[18px] border border-[var(--app-line)] bg-[var(--app-bg)]">
            <Image
              src={post.generated.imagePath}
              alt={post.generated.imageAlt}
              fill
              sizes="(min-width: 768px) 712px, calc(100vw - 32px)"
              className="object-cover"
              priority
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--app-muted)]">
            <span>Next Dispatch</span>
            <span>·</span>
            <span>{post.source.sourceLabel} source</span>
            {post.generated.topics.map((topic) => (
              <span
                key={topic}
                className="rounded-full bg-[var(--app-bg)] px-3 py-1 text-sm font-semibold text-[var(--app-muted-strong)]"
              >
                {topic}
              </span>
            ))}
          </div>

          <h2 className="mt-4 text-3xl font-bold leading-tight tracking-[0] sm:text-4xl">
            {post.generated.title}
          </h2>
          <p className="mt-4 text-lg leading-8 text-[var(--app-muted)]">
            {post.generated.description}
          </p>

          <div className="mt-8 space-y-5 border-t border-[var(--app-line)] pt-8 text-[1.05rem] leading-8">
            {paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>

          <PostDiscussion
            key={post.id}
            postId={post.id}
            initialThreads={commentThreads}
          />

          <section className="mt-10 border-t border-[var(--app-line)] pt-6">
            <h3 className="text-sm font-bold uppercase tracking-[0.08em] text-[var(--app-muted)]">
              Sources
            </h3>
            <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
              <a
                className="min-w-0 overflow-hidden rounded-[18px] border border-[var(--app-line)] p-4 transition hover:border-[var(--app-blue)] hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.12)]"
                href={post.source.primaryUrl}
                rel="noreferrer"
                target="_blank"
              >
                <span className="block text-sm font-bold">
                  {post.source.primaryLabel}
                </span>
                <span className="mt-1 block truncate text-sm text-[var(--app-muted)]">
                  {post.source.sourceTitle}
                </span>
              </a>
              {post.source.secondaryUrl ? (
                <a
                  className="min-w-0 overflow-hidden rounded-[18px] border border-[var(--app-line)] p-4 transition hover:border-[var(--app-blue)] hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.12)]"
                  href={post.source.secondaryUrl}
                  rel="noreferrer"
                  target="_blank"
                >
                  <span className="block text-sm font-bold">
                    {post.source.secondaryLabel ?? "Reference"}
                  </span>
                  <span className="mt-1 block truncate text-sm text-[var(--app-muted)]">
                    {post.source.type === "hackernews"
                      ? `Submitted by ${post.source.sourceBy}`
                      : post.source.sourceBy}
                  </span>
                </a>
              ) : null}
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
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
