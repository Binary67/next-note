"use client";

import {
  generatedPostTopics,
  type GeneratedPostTopic,
  type PublicGeneratedPostIndexItem as GeneratedPostIndexItem,
} from "@/lib/generated-post-types";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatCount, formatRelativeTime } from "./formatting";
import {
  BookmarkIcon,
  CommentIcon,
  HeartIcon,
  HomeIcon,
  MenuIcon,
  MoreIcon,
  RepeatIcon,
  SearchIcon,
  SparkIcon,
  UserIcon,
} from "./icons";
import { topicInterestLevels } from "./types";
import type {
  FeedTab,
  HomeFeedTab,
  InteractionState,
  PrimaryNavItem,
  TopicInterestLevel,
  TopicInterestPreferences,
} from "./types";

const homeTabs: HomeFeedTab[] = ["For You", "Latest"];

type NavIcon = (props: { className?: string }) => ReactNode;

const navItems: { label: PrimaryNavItem; icon: NavIcon }[] = [
  { label: "Home", icon: HomeIcon },
  { label: "Explore", icon: SearchIcon },
  { label: "Interests", icon: SparkIcon },
  { label: "Saved", icon: BookmarkIcon },
  { label: "Profile", icon: UserIcon },
];

const topicInterestLabels: Record<TopicInterestLevel, string> = {
  off: "Off",
  low: "Low",
  medium: "Medium",
  high: "High",
};

export function MobileHeader({
  onMenu,
  onProfile,
}: {
  onMenu: () => void;
  onProfile: () => void;
}) {
  return (
    <header className="app-glass sticky top-0 z-40 flex h-[68px] items-center justify-between border-b border-[var(--app-line-soft)] px-5 lg:hidden">
      <button
        className="flex size-11 items-center justify-center rounded-full text-[var(--app-text)] transition hover:bg-white focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.14)]"
        type="button"
        aria-label="Open menu"
        onClick={onMenu}
      >
        <MenuIcon className="size-6" />
      </button>
      <h1 className="text-[1.28rem] font-semibold text-[var(--app-blue)]">
        Next Dispatch
      </h1>
      <button
        className="flex size-11 items-center justify-center rounded-full focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.14)]"
        type="button"
        aria-label="Open profile"
        onClick={onProfile}
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-[var(--app-text)] text-sm font-semibold text-white ring-1 ring-black/5">
          F
        </span>
      </button>
    </header>
  );
}

export function FeedTabs({
  activeTab,
  onChange,
}: {
  activeTab: HomeFeedTab;
  onChange: (tab: HomeFeedTab) => void;
}) {
  return (
    <div className="app-glass sticky top-[68px] z-30 border-b border-[var(--app-line-soft)] px-4 py-3 lg:top-0 lg:px-8">
      <div className="grid h-10 grid-cols-2 rounded-full bg-[var(--app-bg)] p-1 ring-1 ring-[var(--app-line-soft)]">
        {homeTabs.map((tab) => (
          <button
            key={tab}
            className={`rounded-full text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-inset focus:ring-[rgba(0,113,227,0.12)] ${
              activeTab === tab
                ? "bg-white text-[var(--app-text)] shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                : "text-[var(--app-muted)] hover:text-[var(--app-text)]"
            }`}
            type="button"
            aria-pressed={activeTab === tab}
            onClick={() => onChange(tab)}
          >
            {tab}
          </button>
        ))}
      </div>
    </div>
  );
}

export function FeedViewHeader({
  title,
}: {
  title: Exclude<FeedTab, HomeFeedTab>;
}) {
  return (
    <div className="app-glass sticky top-[68px] z-30 border-b border-[var(--app-line-soft)] px-4 py-3 lg:top-0 lg:px-8">
      <div className="flex h-10 items-center">
        <h2 className="text-xl font-semibold tracking-[0] text-[var(--app-text)]">
          {title}
        </h2>
      </div>
    </div>
  );
}

export function InterestsPanel({
  preferences,
  onChangePreference,
}: {
  preferences: TopicInterestPreferences;
  onChangePreference: (
    topic: GeneratedPostTopic,
    level: TopicInterestLevel,
  ) => void;
}) {
  const activeCount = generatedPostTopics.filter(
    (topic) => readTopicInterestLevel(preferences, topic) !== "off",
  ).length;

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <section className="border-b border-[var(--app-line-soft)] pb-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-[0]">Interests</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-[var(--app-muted)]">
              Choose how strongly each topic should shape For You, Latest, and Explore.
            </p>
          </div>
          <span className="rounded-full bg-[var(--app-blue-soft)] px-2.5 py-1 text-sm font-semibold text-[var(--app-blue)]">
            {activeCount}
          </span>
        </div>
      </section>

      <div className="divide-y divide-[var(--app-line-soft)]">
        {generatedPostTopics.map((topic) => (
          <InterestRow
            key={topic}
            topic={topic}
            level={readTopicInterestLevel(preferences, topic)}
            onChange={onChangePreference}
          />
        ))}
      </div>
    </div>
  );
}

function InterestRow({
  topic,
  level,
  onChange,
}: {
  topic: GeneratedPostTopic;
  level: TopicInterestLevel;
  onChange: (topic: GeneratedPostTopic, level: TopicInterestLevel) => void;
}) {
  const levelIndex = topicInterestLevels.indexOf(level);

  return (
    <section className="grid gap-4 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(15rem,18rem)] sm:items-center">
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <h3 className="text-base font-semibold">{topic}</h3>
          <span className="rounded-full bg-[var(--app-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--app-muted-strong)]">
            {topicInterestLabels[level]}
          </span>
        </div>
        <p className="mt-1 text-sm leading-5 text-[var(--app-muted)]">
          {readTopicInterestDescription(level)}
        </p>
      </div>

      <div className="min-w-0">
        <input
          className="w-full accent-[var(--app-blue)]"
          type="range"
          min={0}
          max={topicInterestLevels.length - 1}
          step={1}
          value={levelIndex}
          aria-label={`${topic} interest strength`}
          onChange={(event) => {
            const nextLevel =
              topicInterestLevels[Number(event.currentTarget.value)] ?? "off";

            onChange(topic, nextLevel);
          }}
        />
        <div className="relative mt-1 h-4 text-[0.7rem] font-medium text-[var(--app-muted)]">
          {topicInterestLevels.map((interestLevel, index) => {
            const isFirst = index === 0;
            const isLast = index === topicInterestLevels.length - 1;
            const position =
              (index / (topicInterestLevels.length - 1)) * 100;

            return (
              <span
                key={interestLevel}
                className={`absolute top-0 whitespace-nowrap ${
                  isFirst
                    ? "left-0 text-left"
                    : isLast
                      ? "right-0 text-right"
                      : "-translate-x-1/2 text-center"
                }`}
                style={isFirst || isLast ? undefined : { left: `${position}%` }}
              >
                {topicInterestLabels[interestLevel]}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function readTopicInterestLevel(
  preferences: TopicInterestPreferences,
  topic: GeneratedPostTopic,
): TopicInterestLevel {
  return preferences[topic] ?? "off";
}

function readTopicInterestDescription(level: TopicInterestLevel): string {
  if (level === "high") {
    return "Show this topic often when it is available.";
  }

  if (level === "medium") {
    return "Keep this topic in regular rotation.";
  }

  if (level === "low") {
    return "Include this topic occasionally.";
  }

  return "Do not use this topic as a preference signal.";
}

export function DesktopSidebar({
  activeItem,
  onSelect,
}: {
  activeItem: PrimaryNavItem;
  onSelect: (item: PrimaryNavItem) => void;
}) {
  return (
    <aside className="sticky top-0 hidden h-screen w-[236px] shrink-0 flex-col justify-between py-7 pr-5 lg:flex xl:w-[252px]">
      <div>
        <div className="mb-8 px-3 text-[1.45rem] font-semibold text-[var(--app-blue)]">
          Next Dispatch
        </div>
        <nav className="space-y-1.5" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeItem === item.label;

            return (
              <button
                key={item.label}
                className={`flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-left text-[0.95rem] font-medium transition focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.14)] ${
                  isActive
                    ? "bg-white text-[var(--app-text)] shadow-[0_1px_3px_rgba(0,0,0,0.06)]"
                    : "text-[var(--app-muted-strong)] hover:bg-white/70 hover:text-[var(--app-text)]"
                }`}
                type="button"
                onClick={() => onSelect(item.label)}
              >
                <Icon
                  className={`size-5 ${
                    isActive
                      ? "text-[var(--app-blue)]"
                      : "text-[var(--app-muted)]"
                  }`}
                />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      <button
        className="flex items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-white/70 focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.14)]"
        type="button"
        onClick={() => onSelect("Profile")}
      >
        <span className="flex size-11 items-center justify-center rounded-full bg-[var(--app-text)] text-sm font-semibold text-white">
          F
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">Frank</span>
          <span className="block truncate text-sm text-[var(--app-muted)]">
            @creator
          </span>
        </span>
      </button>
    </aside>
  );
}

export function RightRail({
  postCount,
  onSelect,
}: {
  postCount: number;
  onSelect: (message: string) => void;
}) {
  return (
    <aside className="sticky top-0 hidden h-screen w-[320px] shrink-0 overflow-y-auto py-7 pl-5 xl:block">
      <div className="app-glass overflow-hidden rounded-[22px] border border-white/70 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <section className="p-5">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold">Feed status</h2>
              <p className="mt-1 text-sm leading-5 text-[var(--app-muted)]">
                Published posts available in the current local feed.
              </p>
            </div>
            <span className="rounded-full bg-[var(--app-blue-soft)] px-2.5 py-1 text-sm font-semibold text-[var(--app-blue)]">
              {postCount}
            </span>
          </div>
        </section>

        <section className="border-t border-[var(--app-line-soft)] p-5">
          <h2 className="text-base font-semibold">Reading mode</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--app-muted)]">
            For You follows your interests. Latest stays chronological. Explore widens the topic range.
          </p>
        </section>

        <section className="border-t border-[var(--app-line-soft)] p-5">
          <h2 className="text-base font-semibold">Sources</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--app-muted)]">
            Each post keeps references to the original article and discussion.
          </p>
          <button
            className="mt-4 flex h-10 w-full items-center justify-center rounded-full border border-[var(--app-line)] bg-white/55 text-sm font-semibold transition hover:border-[var(--app-blue)] hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)]"
            type="button"
            onClick={() => onSelect("Source references appear on each post.")}
          >
            Learn more
          </button>
        </section>
      </div>
    </aside>
  );
}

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
  onToggle: (postId: string, key: keyof InteractionState) => void;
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

export function EmptyFeed({
  activeTab,
  isLoading,
}: {
  activeTab: FeedTab;
  isLoading: boolean;
}) {
  const title = isLoading
    ? "Loading posts"
    : activeTab === "Saved"
      ? "No saved posts"
      : activeTab === "Explore"
        ? "No nearby posts"
      : "No posts yet";

  return (
    <div className="px-6 py-20 text-center">
      <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-full bg-[var(--app-blue-soft)] text-[var(--app-blue)] ring-1 ring-[rgba(0,113,227,0.12)]">
        <SparkIcon className="size-6" />
      </div>
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[var(--app-muted)]">
        {activeTab === "Saved"
          ? "Bookmarked posts will stay in this local view."
          : activeTab === "Explore"
            ? "Nearby discovery posts will appear after new posts are generated."
          : "New Next Dispatch posts will appear here when they are published."}
      </p>
    </div>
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

export function BottomNav({
  activeItem,
  onSelect,
}: {
  activeItem: PrimaryNavItem;
  onSelect: (item: PrimaryNavItem) => void;
}) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--app-line-soft)] bg-[var(--app-surface)] px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-2 shadow-[0_-8px_24px_rgba(0,0,0,0.04)] lg:hidden"
      aria-label="Mobile navigation"
    >
      <div className="mx-auto grid max-w-[520px] grid-cols-5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeItem === item.label;

          return (
            <button
              key={item.label}
              className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl text-[0.7rem] font-medium transition hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)] ${
                isActive
                  ? "text-[var(--app-blue)]"
                  : "text-[var(--app-muted)]"
              }`}
              type="button"
              onClick={() => onSelect(item.label)}
            >
              <span
                className={
                  isActive
                    ? "flex h-7 min-w-10 items-center justify-center rounded-full bg-[var(--app-blue-soft)]"
                    : "flex h-7 min-w-10 items-center justify-center"
                }
              >
                <Icon className="size-5" />
              </span>
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function ActionSheet({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] z-50 flex justify-center px-4 sm:bottom-8">
      <div
        className="app-glass pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-[20px] border border-white/70 px-4 py-3 shadow-[0_18px_48px_rgba(0,0,0,0.16)]"
        role="status"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--app-blue-soft)] text-[var(--app-blue)]">
          <SparkIcon className="size-4" />
        </span>
        <p className="min-w-0 flex-1 text-sm font-medium leading-5">
          {message}
        </p>
        <button
          className="flex h-8 shrink-0 items-center justify-center rounded-full px-3 text-sm font-semibold text-[var(--app-blue)] transition hover:bg-[var(--app-blue-soft)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.14)]"
          type="button"
          onClick={onClose}
        >
          Done
        </button>
      </div>
    </div>
  );
}
