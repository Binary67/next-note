import type { PublicGeneratedPostIndexItem as GeneratedPostIndexItem } from "@/lib/generated-post-types";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatCount, formatRelativeTime } from "./formatting";
import {
  BookmarkIcon,
  CommentIcon,
  HeartIcon,
  MoreIcon,
  RepeatIcon,
} from "./icons";
import type { FeedInteractionKey, InteractionState } from "./types";

export function PostCard({
  post,
  isAboveFold,
  interactions,
  onToggle,
  onComment,
  onMore,
}: {
  post: GeneratedPostIndexItem;
  isAboveFold: boolean;
  interactions: InteractionState;
  onToggle: (postId: string, key: FeedInteractionKey) => void;
  onComment: () => void;
  onMore: () => void;
}) {
  const likes = interactions.liked ? 1 : 0;
  const reposts = interactions.reposted ? 1 : 0;

  return (
    <article className="feed-enter border-b border-[var(--app-line-soft)] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar initials="ND" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold leading-5">Next Dispatch</span>
              <span className="text-sm text-[var(--app-muted)]">
                {formatRelativeTime(post.createdAt)}
              </span>
            </div>
            <div className="mt-1 truncate text-sm text-[var(--app-muted)]">
              {post.sourceLabel} source
            </div>
          </div>
        </div>
        <button
          className="flex size-9 shrink-0 items-center justify-center rounded-full text-[var(--app-muted)] transition hover:bg-[var(--app-bg)] hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)]"
          type="button"
          aria-label={`Open options for ${post.title}`}
          onClick={onMore}
        >
          <MoreIcon className="size-5" />
        </button>
      </div>

      <Link
        className="group block rounded-[24px] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.14)]"
        href={`/posts/${post.id}`}
      >
        <div className="relative aspect-[4/3] overflow-hidden rounded-[22px] bg-[var(--app-bg)] shadow-[0_0_0_1px_var(--app-line-soft)]">
          <Image
            src={post.imagePath}
            alt={post.imageAlt}
            fill
            sizes="(min-width: 1024px) 656px, calc(100vw - 32px)"
            className="object-cover transition duration-700 group-hover:scale-[1.015]"
            loading={isAboveFold ? "eager" : "lazy"}
          />
        </div>

        <h2 className="mt-5 text-[1.45rem] font-semibold leading-8 tracking-[0] text-[var(--app-text)] sm:text-[1.55rem]">
          {post.title}
        </h2>
        <p className="mt-2 max-w-[38rem] text-[1rem] leading-7 text-[var(--app-muted)] sm:text-[1.05rem]">
          {post.description}
        </p>
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {post.topics.map((topic) => (
          <span
            key={topic}
            className="rounded-full bg-[var(--app-bg)] px-3 py-1 text-sm font-medium text-[var(--app-muted-strong)]"
          >
            {topic}
          </span>
        ))}
        {post.tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex max-w-[14rem] truncate rounded-full bg-white px-3 py-1 text-sm font-medium text-[var(--app-muted)] ring-1 ring-[var(--app-line-soft)]"
          >
            {tag}
          </span>
        ))}
        <SourceLink href={post.primaryUrl}>{post.primaryLabel}</SourceLink>
        {post.secondaryUrl ? (
          <SourceLink href={post.secondaryUrl}>
            {post.secondaryLabel ?? "Reference"}
          </SourceLink>
        ) : null}
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-[var(--app-line-soft)] pt-3 text-[var(--app-muted)]">
        <ActionButton
          label="Like"
          active={Boolean(interactions.liked)}
          count={likes ? formatCount(likes) : undefined}
          onClick={() => onToggle(post.id, "liked")}
        >
          <HeartIcon className="size-5" filled={Boolean(interactions.liked)} />
        </ActionButton>
        <ActionButton label="Comment" onClick={onComment}>
          <CommentIcon className="size-5" />
        </ActionButton>
        <ActionButton
          label="Repost"
          active={Boolean(interactions.reposted)}
          count={reposts ? formatCount(reposts) : undefined}
          onClick={() => onToggle(post.id, "reposted")}
        >
          <RepeatIcon className="size-5" />
        </ActionButton>
        <ActionButton
          label="Bookmark"
          active={Boolean(interactions.bookmarked)}
          onClick={() => onToggle(post.id, "bookmarked")}
        >
          <BookmarkIcon
            className="size-5"
            filled={Boolean(interactions.bookmarked)}
          />
        </ActionButton>
      </div>
    </article>
  );
}

function SourceLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      className="rounded-full bg-[var(--app-bg)] px-3 py-1 text-sm font-medium text-[var(--app-blue)] transition hover:bg-[var(--app-blue-soft)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)]"
      href={href}
      rel="noreferrer"
      target="_blank"
    >
      {children}
    </a>
  );
}

function Avatar({ initials }: { initials: string }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--app-blue-soft)] text-sm font-semibold text-[var(--app-blue)] ring-1 ring-[rgba(0,113,227,0.12)] sm:size-11">
      {initials}
    </span>
  );
}

function ActionButton({
  children,
  label,
  count,
  active = false,
  onClick,
}: {
  children: ReactNode;
  label: string;
  count?: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`inline-flex h-9 min-w-0 items-center justify-center gap-2 rounded-full px-2 text-sm font-medium transition focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)] ${
        active
          ? "text-[var(--app-blue)]"
          : "hover:bg-[var(--app-bg)] hover:text-[var(--app-blue)]"
      }`}
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
    >
      {children}
      {count ? <span>{count}</span> : null}
    </button>
  );
}
