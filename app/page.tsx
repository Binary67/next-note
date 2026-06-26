"use client";

import {
  generatedPostTopics,
  type GeneratedPostIndexItem,
  type GeneratedPostTopic,
} from "@/lib/generated-post-types";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

type FeedTab = "For You" | "Latest" | "Saved";

type InteractionState = {
  liked?: boolean;
  reposted?: boolean;
  bookmarked?: boolean;
};

const tabs: FeedTab[] = ["For You", "Latest", "Saved"];
const topicPreferenceStorageKey = "next-dispatch-topic-preferences";
const topicPreferenceStorageEvent = "next-dispatch-topic-preferences-updated";
const forYouSlotPattern = [
  "direct",
  "direct",
  "direct",
  "direct",
  "direct",
  "direct",
  "direct",
  "adjacent",
  "adjacent",
  "discovery",
] as const;

type ForYouBucket = (typeof forYouSlotPattern)[number];

const topicSpecificityWeight: Record<GeneratedPostTopic, number> = {
  AI: 1,
  Technology: 0.65,
  Programming: 1,
  Security: 1,
  Startups: 0.9,
  Science: 1,
  Business: 0.85,
};

const adjacentTopics: Record<GeneratedPostTopic, GeneratedPostTopic[]> = {
  AI: ["Programming", "Science", "Business"],
  Technology: ["Programming", "AI", "Security", "Science"],
  Programming: ["AI", "Security", "Technology"],
  Security: ["Programming", "Business", "Technology"],
  Startups: ["Business", "AI", "Technology"],
  Science: ["AI", "Technology", "Programming"],
  Business: ["Startups", "AI", "Security"],
};

const navItems = [
  { label: "Home", icon: HomeIcon },
  { label: "Explore", icon: SearchIcon },
  { label: "Topics", icon: SparkIcon },
  { label: "Saved", icon: BookmarkIcon },
  { label: "Profile", icon: UserIcon },
];

export default function Home() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<FeedTab>("For You");
  const [posts, setPosts] = useState<GeneratedPostIndexItem[]>([]);
  const [interactions, setInteractions] = useState<
    Record<string, InteractionState>
  >({});
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const selectedTopics = useStoredTopicPreferences();
  const [panelMessage, setPanelMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadPosts() {
      try {
        const response = await fetch("/api/posts");
        const payload = (await response.json()) as {
          posts?: GeneratedPostIndexItem[];
          error?: string;
        };

        if (!active) {
          return;
        }

        if (!response.ok) {
          setPanelMessage(payload.error ?? "Unable to load posts.");
          return;
        }

        setPosts(payload.posts ?? []);
      } catch {
        if (active) {
          setPanelMessage("Unable to load posts.");
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    loadPosts();

    return () => {
      active = false;
    };
  }, []);

  const visiblePosts = useMemo(() => {
    if (activeTab === "Saved") {
      return posts.filter((post) => interactions[post.id]?.bookmarked);
    }

    if (activeTab === "For You") {
      return rankPostsForYou(posts, selectedTopics, interactions);
    }

    return rankLatestPosts(posts, selectedTopics);
  }, [activeTab, interactions, posts, selectedTopics]);

  function toggleInteraction(
    postId: string,
    key: keyof InteractionState,
  ): void {
    setInteractions((current) => ({
      ...current,
      [postId]: {
        ...current[postId],
        [key]: !current[postId]?.[key],
      },
    }));
  }

  function toggleTopic(topic: GeneratedPostTopic): void {
    setActiveTab("For You");
    writeStoredTopicPreferences(
      selectedTopics.includes(topic)
        ? selectedTopics.filter((selectedTopic) => selectedTopic !== topic)
        : [...selectedTopics, topic],
    );
  }

  async function handleGenerate(): Promise<void> {
    if (isGenerating) {
      return;
    }

    setIsGenerating(true);
    setPanelMessage(null);

    try {
      const response = await fetch("/api/posts/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ topics: selectedTopics }),
      });
      const payload = (await response.json()) as {
        post?: GeneratedPostIndexItem;
        error?: string;
      };

      if (!response.ok || !payload.post) {
        throw new Error(payload.error ?? "Unable to generate post.");
      }

      setPosts((current) => [
        payload.post as GeneratedPostIndexItem,
        ...current.filter((post) => post.id !== payload.post?.id),
      ]);
      setActiveTab("Latest");
      setPanelMessage("Added a new Next Dispatch post.");
    } catch (error) {
      setPanelMessage(
        error instanceof Error ? error.message : "Unable to generate post.",
      );
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)]">
      <div className="mx-auto flex min-h-screen w-full max-w-[1360px] lg:px-5 xl:px-6">
        <DesktopSidebar
          onSelect={setPanelMessage}
        />

        <section className="min-w-0 flex-1 bg-[var(--app-surface)] shadow-[0_0_0_1px_var(--app-line-soft)] lg:max-w-[720px]">
          <MobileHeader
            onMenu={() => setPanelMessage("Mobile menu opened")}
            onProfile={() => setPanelMessage("Profile preview opened")}
          />
          <FeedTabs activeTab={activeTab} onChange={setActiveTab} />
          <TopicStrip
            selectedTopics={selectedTopics}
            onToggleTopic={toggleTopic}
          />

          <div className="pb-28 lg:pb-8">
            {visiblePosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                interactions={interactions[post.id] ?? {}}
                onToggle={toggleInteraction}
                onComment={() => router.push(`/posts/${post.id}#discussion`)}
                onMore={() => setPanelMessage(`${post.title} menu opened`)}
              />
            ))}

            {visiblePosts.length === 0 ? (
              <EmptyFeed
                activeTab={activeTab}
                isLoading={isLoading}
              />
            ) : null}
          </div>
        </section>

        <RightRail
          postCount={posts.length}
          selectedTopics={selectedTopics}
          isGenerating={isGenerating}
          onToggleTopic={toggleTopic}
          onGenerate={handleGenerate}
          onSelect={setPanelMessage}
        />
      </div>

      <BottomNav onSelect={setPanelMessage} />

      {panelMessage ? (
        <ActionSheet message={panelMessage} onClose={() => setPanelMessage(null)} />
      ) : null}
    </main>
  );
}

function MobileHeader({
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

function FeedTabs({
  activeTab,
  onChange,
}: {
  activeTab: FeedTab;
  onChange: (tab: FeedTab) => void;
}) {
  return (
    <div className="app-glass sticky top-[68px] z-30 border-b border-[var(--app-line-soft)] px-4 py-3 lg:top-0 lg:px-8">
      <div className="grid h-10 grid-cols-3 rounded-full bg-[var(--app-bg)] p-1 ring-1 ring-[var(--app-line-soft)]">
        {tabs.map((tab) => (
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

function TopicStrip({
  selectedTopics,
  onToggleTopic,
}: {
  selectedTopics: GeneratedPostTopic[];
  onToggleTopic: (topic: GeneratedPostTopic) => void;
}) {
  return (
    <div className="app-glass sticky top-[129px] z-20 border-b border-[var(--app-line-soft)] px-4 py-3 lg:top-[61px] lg:px-8 xl:hidden">
      <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Topic filters">
        {generatedPostTopics.map((topic) => (
          <TopicButton
            key={topic}
            topic={topic}
            selected={selectedTopics.includes(topic)}
            onToggle={onToggleTopic}
          />
        ))}
      </div>
    </div>
  );
}

function DesktopSidebar({ onSelect }: { onSelect: (message: string) => void }) {
  return (
    <aside className="sticky top-0 hidden h-screen w-[236px] shrink-0 flex-col justify-between py-7 pr-5 lg:flex xl:w-[252px]">
      <div>
        <div className="mb-8 px-3 text-[1.45rem] font-semibold text-[var(--app-blue)]">
          Next Dispatch
        </div>
        <nav className="space-y-1.5" aria-label="Primary navigation">
          {navItems.map((item, index) => {
            const Icon = item.icon;
            const isActive = index === 0;

            return (
              <button
                key={item.label}
                className={`flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-left text-[0.95rem] font-medium transition focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.14)] ${
                  isActive
                    ? "bg-white text-[var(--app-text)] shadow-[0_1px_3px_rgba(0,0,0,0.06)]"
                    : "text-[var(--app-muted-strong)] hover:bg-white/70 hover:text-[var(--app-text)]"
                }`}
                type="button"
                onClick={() => onSelect(`${item.label} selected`)}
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
        onClick={() => onSelect("Profile preview opened")}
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

function RightRail({
  postCount,
  selectedTopics,
  isGenerating,
  onToggleTopic,
  onGenerate,
  onSelect,
}: {
  postCount: number;
  selectedTopics: GeneratedPostTopic[];
  isGenerating: boolean;
  onToggleTopic: (topic: GeneratedPostTopic) => void;
  onGenerate: () => void;
  onSelect: (message: string) => void;
}) {
  return (
    <aside className="sticky top-0 hidden h-screen w-[320px] shrink-0 overflow-y-auto py-7 pl-5 xl:block">
      <div className="app-glass overflow-hidden rounded-[22px] border border-white/70 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <section className="p-5">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold">Tune your feed</h2>
              <p className="mt-1 text-sm leading-5 text-[var(--app-muted)]">
                Select topics to shape Latest and For You.
              </p>
            </div>
            <span className="rounded-full bg-[var(--app-blue-soft)] px-2.5 py-1 text-sm font-semibold text-[var(--app-blue)]">
              {postCount}
            </span>
          </div>
          <div className="flex flex-wrap gap-2" aria-label="Topic preferences">
            {generatedPostTopics.map((topic) => (
              <TopicButton
                key={topic}
                topic={topic}
                selected={selectedTopics.includes(topic)}
                onToggle={onToggleTopic}
              />
            ))}
          </div>
          <button
            className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--app-blue)] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(0,113,227,0.18)] transition hover:bg-[var(--app-blue-hover)] disabled:opacity-50"
            type="button"
            disabled={isGenerating}
            onClick={onGenerate}
          >
            <SparkIcon className="size-4" />
            {isGenerating ? "Generating" : "Generate now"}
          </button>
        </section>

        <section className="border-t border-[var(--app-line-soft)] p-5">
          <h2 className="text-base font-semibold">Reading mode</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--app-muted)]">
            Latest stays chronological. For You blends stronger matches with discovery.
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

function TopicButton({
  topic,
  selected,
  onToggle,
}: {
  topic: GeneratedPostTopic;
  selected: boolean;
  onToggle: (topic: GeneratedPostTopic) => void;
}) {
  return (
    <button
      className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)] ${
        selected
          ? "bg-[var(--app-blue)] text-white shadow-[0_8px_20px_rgba(0,113,227,0.18)]"
          : "bg-white/70 text-[var(--app-muted-strong)] ring-1 ring-[var(--app-line-soft)] hover:bg-white hover:text-[var(--app-text)]"
      }`}
      type="button"
      aria-pressed={selected}
      onClick={() => onToggle(topic)}
    >
      {topic}
    </button>
  );
}

function PostCard({
  post,
  interactions,
  onToggle,
  onComment,
  onMore,
}: {
  post: GeneratedPostIndexItem;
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
            priority={false}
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
        <ActionButton
          label="Comment"
          onClick={onComment}
        >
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
  children: React.ReactNode;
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

function EmptyFeed({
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
  children: React.ReactNode;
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

function BottomNav({ onSelect }: { onSelect: (message: string) => void }) {
  return (
    <nav
      className="app-glass fixed inset-x-0 bottom-0 z-40 border-t border-[var(--app-line-soft)] px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-2 lg:hidden"
      aria-label="Mobile navigation"
    >
      <div className="mx-auto grid max-w-[520px] grid-cols-5">
        {navItems.map((item, index) => {
          const Icon = item.icon;
          const isActive = index === 0;

          return (
            <button
              key={item.label}
              className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl text-[0.7rem] font-medium transition hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)] ${
                isActive
                  ? "text-[var(--app-blue)]"
                  : "text-[var(--app-muted)]"
              }`}
              type="button"
              onClick={() => onSelect(`${item.label} selected`)}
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

function ActionSheet({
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

function useStoredTopicPreferences(): GeneratedPostTopic[] {
  const snapshot = useSyncExternalStore(
    subscribeToTopicPreferenceChanges,
    readTopicPreferenceSnapshot,
    readEmptyTopicPreferenceSnapshot,
  );

  return useMemo(() => parseTopicPreferenceSnapshot(snapshot), [snapshot]);
}

function subscribeToTopicPreferenceChanges(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handleChange = () => {
    onStoreChange();
  };

  window.addEventListener("storage", handleChange);
  window.addEventListener(topicPreferenceStorageEvent, handleChange);

  return () => {
    window.removeEventListener("storage", handleChange);
    window.removeEventListener(topicPreferenceStorageEvent, handleChange);
  };
}

function readTopicPreferenceSnapshot(): string {
  if (typeof window === "undefined") {
    return "[]";
  }

  return window.localStorage.getItem(topicPreferenceStorageKey) ?? "[]";
}

function readEmptyTopicPreferenceSnapshot(): string {
  return "[]";
}

function writeStoredTopicPreferences(topics: GeneratedPostTopic[]): void {
  window.localStorage.setItem(topicPreferenceStorageKey, JSON.stringify(topics));
  window.dispatchEvent(new Event(topicPreferenceStorageEvent));
}

function parseTopicPreferenceSnapshot(snapshot: string): GeneratedPostTopic[] {
  try {
    const parsedTopics = JSON.parse(snapshot) as unknown;

    if (Array.isArray(parsedTopics)) {
      return parsedTopics.filter(isGeneratedPostTopic);
    }
  } catch {
    return [];
  }

  return [];
}

type TopicProfile = Record<GeneratedPostTopic, number>;

type RankedPost = {
  post: GeneratedPostIndexItem;
  score: number;
  bucket: ForYouBucket;
  primaryTopic: GeneratedPostTopic;
};

function rankLatestPosts(
  posts: GeneratedPostIndexItem[],
  selectedTopics: GeneratedPostTopic[],
): GeneratedPostIndexItem[] {
  if (selectedTopics.length === 0) {
    return sortPostsByCreatedAt(posts);
  }

  return sortPostsByCreatedAt(
    posts.filter((post) => hasSelectedTopic(post, selectedTopics)),
  );
}

function rankPostsForYou(
  posts: GeneratedPostIndexItem[],
  selectedTopics: GeneratedPostTopic[],
  interactions: Record<string, InteractionState>,
): GeneratedPostIndexItem[] {
  const profile = buildTopicProfile(posts, selectedTopics, interactions);

  if (!hasTopicProfile(profile)) {
    return sortPostsByCreatedAt(posts);
  }

  const adjacentTopicSet = buildAdjacentTopicSet(profile);
  const now = Date.now();
  const rankedPosts = posts
    .map((post) =>
      rankPostForYou(
        post,
        profile,
        adjacentTopicSet,
        interactions[post.id],
        now,
      ),
    )
    .sort(compareRankedPosts);
  const directPosts = rankedPosts.filter((post) => post.bucket === "direct");
  const adjacentPosts = rankedPosts.filter((post) => post.bucket === "adjacent");
  const discoveryPosts = rankedPosts.filter(
    (post) => post.bucket === "discovery",
  );

  return diversifyRankedPosts(
    mixRankedPosts(directPosts, adjacentPosts, discoveryPosts),
  ).map(({ post }) => post);
}

function buildTopicProfile(
  posts: GeneratedPostIndexItem[],
  selectedTopics: GeneratedPostTopic[],
  interactions: Record<string, InteractionState>,
): TopicProfile {
  const profile = createEmptyTopicProfile();

  selectedTopics.forEach((topic) => {
    profile[topic] += 1;
  });

  posts.forEach((post) => {
    const signal = getPostInteractionPreferenceSignal(interactions[post.id]);

    if (signal === 0) {
      return;
    }

    post.topics.forEach((topic) => {
      profile[topic] += signal;
    });
  });

  generatedPostTopics.forEach((topic) => {
    profile[topic] = Math.min(profile[topic] * topicSpecificityWeight[topic], 1);
  });

  return profile;
}

function rankPostForYou(
  post: GeneratedPostIndexItem,
  profile: TopicProfile,
  adjacentTopicSet: Set<GeneratedPostTopic>,
  interactions: InteractionState | undefined,
  now: number,
): RankedPost {
  const topicAffinity = getPostTopicAffinity(post, profile);
  const bucket = getForYouBucket(post, topicAffinity, adjacentTopicSet);
  const interactionAffinity = getPostInteractionAffinity(interactions);
  const sourceQuality = getSourceQualityScore(post);
  const recency = getRecencyScore(post.createdAt, now);
  const explorationBoost =
    bucket === "adjacent" ? 0.6 : bucket === "discovery" ? 0.35 : 0;

  return {
    post,
    bucket,
    primaryTopic: getPrimaryTopic(post, profile),
    score:
      topicAffinity * 0.35 +
      interactionAffinity * 0.25 +
      sourceQuality * 0.15 +
      recency * 0.15 +
      explorationBoost * 0.1,
  };
}

function mixRankedPosts(
  directPosts: RankedPost[],
  adjacentPosts: RankedPost[],
  discoveryPosts: RankedPost[],
): RankedPost[] {
  const buckets: Record<ForYouBucket, RankedPost[]> = {
    direct: [...directPosts],
    adjacent: [...adjacentPosts],
    discovery: [...discoveryPosts],
  };
  const totalPosts = directPosts.length + adjacentPosts.length + discoveryPosts.length;
  const mixedPosts: RankedPost[] = [];

  for (let index = 0; mixedPosts.length < totalPosts; index += 1) {
    const bucket = forYouSlotPattern[index % forYouSlotPattern.length];
    const nextPost = buckets[bucket].shift() ?? takeBestAvailableRankedPost(buckets);

    if (nextPost) {
      mixedPosts.push(nextPost);
    }
  }

  return mixedPosts;
}

function diversifyRankedPosts(rankedPosts: RankedPost[]): RankedPost[] {
  const remainingPosts = [...rankedPosts];
  const diversifiedPosts: RankedPost[] = [];

  while (remainingPosts.length > 0) {
    const nextIndex = findDiverseCandidateIndex(
      remainingPosts,
      diversifiedPosts,
    );
    const [nextPost] = remainingPosts.splice(nextIndex, 1);

    diversifiedPosts.push(nextPost);
  }

  return diversifiedPosts;
}

function findDiverseCandidateIndex(
  remainingPosts: RankedPost[],
  selectedPosts: RankedPost[],
): number {
  if (selectedPosts.length < 2) {
    return 0;
  }

  const [previousPost, currentPost] = selectedPosts.slice(-2);

  if (previousPost.primaryTopic !== currentPost.primaryTopic) {
    return 0;
  }

  const diverseIndex = remainingPosts.findIndex(
    (post) => post.primaryTopic !== currentPost.primaryTopic,
  );

  return diverseIndex === -1 ? 0 : diverseIndex;
}

function takeBestAvailableRankedPost(
  buckets: Record<ForYouBucket, RankedPost[]>,
): RankedPost | undefined {
  let bestBucket: ForYouBucket | undefined;
  let bestPost: RankedPost | undefined;

  (["direct", "adjacent", "discovery"] as const).forEach((bucket) => {
    const post = buckets[bucket][0];

    if (!post) {
      return;
    }

    if (!bestPost || compareRankedPosts(post, bestPost) < 0) {
      bestPost = post;
      bestBucket = bucket;
    }
  });

  return bestBucket ? buckets[bestBucket].shift() : undefined;
}

function getForYouBucket(
  post: GeneratedPostIndexItem,
  topicAffinity: number,
  adjacentTopicSet: Set<GeneratedPostTopic>,
): ForYouBucket {
  if (topicAffinity > 0) {
    return "direct";
  }

  if (post.topics.some((topic) => adjacentTopicSet.has(topic))) {
    return "adjacent";
  }

  return "discovery";
}

function getPostTopicAffinity(
  post: GeneratedPostIndexItem,
  profile: TopicProfile,
): number {
  const topicScores = post.topics
    .map((topic) => profile[topic])
    .filter((score) => score > 0)
    .sort((left, right) => right - left);

  if (topicScores.length === 0) {
    return 0;
  }

  const [strongestScore, ...additionalScores] = topicScores;
  const additionalScore = additionalScores.reduce(
    (total, score) => total + score * 0.35,
    0,
  );

  return Math.min(strongestScore + additionalScore, 1);
}

function getPrimaryTopic(
  post: GeneratedPostIndexItem,
  profile: TopicProfile,
): GeneratedPostTopic {
  return [...post.topics].sort((left, right) => {
    const profileComparison = profile[right] - profile[left];

    if (profileComparison !== 0) {
      return profileComparison;
    }

    return topicSpecificityWeight[right] - topicSpecificityWeight[left];
  })[0] ?? "Technology";
}

function getPostInteractionPreferenceSignal(
  interactions: InteractionState | undefined,
): number {
  if (!interactions) {
    return 0;
  }

  return Math.min(
    (interactions.bookmarked ? 0.9 : 0) +
      (interactions.liked ? 0.65 : 0) +
      (interactions.reposted ? 0.45 : 0),
    1,
  );
}

function getPostInteractionAffinity(
  interactions: InteractionState | undefined,
): number {
  if (!interactions) {
    return 0;
  }

  return Math.min(
    (interactions.bookmarked ? 1 : 0) +
      (interactions.liked ? 0.75 : 0) +
      (interactions.reposted ? 0.5 : 0),
    1,
  );
}

function getSourceQualityScore(post: GeneratedPostIndexItem): number {
  const scoreSignal = Math.min(
    Math.log1p(Math.max(post.score ?? 0, 0)) / Math.log1p(1200),
    1,
  );
  const discussionSignal = Math.min(
    Math.log1p(Math.max(post.comments ?? 0, 0)) / Math.log1p(300),
    1,
  );

  return scoreSignal * 0.7 + discussionSignal * 0.3;
}

function getRecencyScore(createdAt: string, now: number): number {
  const createdAtTime = new Date(createdAt).getTime();

  if (!Number.isFinite(createdAtTime)) {
    return 0;
  }

  const ageDays = Math.max(0, (now - createdAtTime) / 86400000);

  return Math.max(0, 1 - ageDays / 14);
}

function buildAdjacentTopicSet(profile: TopicProfile): Set<GeneratedPostTopic> {
  const topicSet = new Set<GeneratedPostTopic>();

  generatedPostTopics.forEach((topic) => {
    if (profile[topic] === 0) {
      return;
    }

    adjacentTopics[topic].forEach((adjacentTopic) => {
      if (profile[adjacentTopic] === 0) {
        topicSet.add(adjacentTopic);
      }
    });
  });

  return topicSet;
}

function hasTopicProfile(profile: TopicProfile): boolean {
  return generatedPostTopics.some((topic) => profile[topic] > 0);
}

function hasSelectedTopic(
  post: GeneratedPostIndexItem,
  selectedTopics: GeneratedPostTopic[],
): boolean {
  return post.topics.some((topic) => selectedTopics.includes(topic));
}

function createEmptyTopicProfile(): TopicProfile {
  return generatedPostTopics.reduce((profile, topic) => {
    profile[topic] = 0;

    return profile;
  }, {} as TopicProfile);
}

function sortPostsByCreatedAt(
  posts: GeneratedPostIndexItem[],
): GeneratedPostIndexItem[] {
  return [...posts].sort(comparePostsByCreatedAt);
}

function compareRankedPosts(left: RankedPost, right: RankedPost): number {
  if (left.score !== right.score) {
    return right.score - left.score;
  }

  return comparePostsByCreatedAt(left.post, right.post);
}

function comparePostsByCreatedAt(
  left: GeneratedPostIndexItem,
  right: GeneratedPostIndexItem,
): number {
  const createdAtComparison = right.createdAt.localeCompare(left.createdAt);

  if (createdAtComparison !== 0) {
    return createdAtComparison;
  }

  return left.id.localeCompare(right.id);
}

function isGeneratedPostTopic(value: unknown): value is GeneratedPostTopic {
  return (
    typeof value === "string" &&
    (generatedPostTopics as readonly string[]).includes(value)
  );
}

function formatCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(count >= 10000 ? 0 : 1)}k`;
  }

  return String(count);
}

function formatRelativeTime(value: string): string {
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

function MenuIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 7h16M4 12h16M4 17h16"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function HomeIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="m4 11 8-7 8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1v-8Z"
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="m20 20-4.5-4.5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function UserIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M20 21a8 8 0 0 0-16 0M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function SparkIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="m12 3 1.7 5.1L19 10l-5.3 1.9L12 17l-1.7-5.1L5 10l5.3-1.9L12 3ZM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15ZM5 14l.8 2.2L8 17l-2.2.8L5 20l-.8-2.2L2 17l2.2-.8L5 14Z"
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function MoreIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M5 12h.01M12 12h.01M19 12h.01"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="3"
      />
    </svg>
  );
}

function HeartIcon({
  className,
  filled,
}: {
  className?: string;
  filled?: boolean;
}) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M20.8 5.9a5.1 5.1 0 0 0-7.2 0L12 7.5l-1.6-1.6a5.1 5.1 0 1 0-7.2 7.2L12 22l8.8-8.9a5.1 5.1 0 0 0 0-7.2Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function CommentIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.5 9.5 0 0 1-4-.9l-5 1 1.3-4.1A8.2 8.2 0 0 1 3 11.5a8.5 8.5 0 0 1 18 0Z"
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function RepeatIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function BookmarkIcon({
  className,
  filled,
}: {
  className?: string;
  filled?: boolean;
}) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}
