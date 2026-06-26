"use client";

import {
  ActionSheet,
  BottomNav,
  DesktopSidebar,
  EmptyFeed,
  FeedTabs,
  MobileHeader,
  PostCard,
  RightRail,
  TopicStrip,
} from "@/app/_feed/components";
import { rankLatestPosts, rankPostsForYou } from "@/app/_feed/ranking";
import {
  useStoredTopicPreferences,
  writeStoredTopicPreferences,
} from "@/app/_feed/topic-preferences";
import type {
  FeedTab,
  InteractionState,
  PrimaryNavItem,
} from "@/app/_feed/types";
import type {
  GeneratedPostIndexItem,
  GeneratedPostTopic,
} from "@/lib/generated-post-types";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type PostsResponse = {
  posts?: GeneratedPostIndexItem[];
  error?: string;
};

type MaintenanceResponse = {
  publishedPosts?: GeneratedPostIndexItem[];
};

async function fetchPosts(): Promise<GeneratedPostIndexItem[]> {
  const response = await fetch("/api/posts");
  const payload = (await response.json()) as PostsResponse;

  if (!response.ok) {
    throw new Error(payload.error ?? "Unable to load posts.");
  }

  return payload.posts ?? [];
}

export default function Home() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<FeedTab>("For You");
  const [activeNavItem, setActiveNavItem] = useState<PrimaryNavItem>("Home");
  const [posts, setPosts] = useState<GeneratedPostIndexItem[]>([]);
  const [interactions, setInteractions] = useState<
    Record<string, InteractionState>
  >({});
  const [isLoading, setIsLoading] = useState(true);
  const selectedTopics = useStoredTopicPreferences();
  const [panelMessage, setPanelMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadPosts() {
      try {
        const nextPosts = await fetchPosts();

        if (!active) {
          return;
        }

        setPosts(nextPosts);
      } catch (error) {
        if (active) {
          setPanelMessage(
            error instanceof Error ? error.message : "Unable to load posts.",
          );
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

  useEffect(() => {
    let active = true;

    async function maintainPosts() {
      try {
        const response = await fetch("/api/posts/maintain", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ topics: selectedTopics }),
        });
        const payload = (await response.json()) as MaintenanceResponse;

        if (!active || !response.ok || !payload.publishedPosts?.length) {
          return;
        }

        setPosts((current) => [
          ...(payload.publishedPosts as GeneratedPostIndexItem[]),
          ...current.filter(
            (post) =>
              !payload.publishedPosts?.some(
                (publishedPost) => publishedPost.id === post.id,
              ),
          ),
        ]);
      } catch {
        return;
      }
    }

    maintainPosts();

    return () => {
      active = false;
    };
  }, [selectedTopics]);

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
    setActiveNavItem("Home");
    writeStoredTopicPreferences(
      selectedTopics.includes(topic)
        ? selectedTopics.filter((selectedTopic) => selectedTopic !== topic)
        : [...selectedTopics, topic],
    );
  }

  function changeFeedTab(tab: FeedTab): void {
    setActiveTab(tab);
    setActiveNavItem(tab === "Saved" ? "Saved" : "Home");
  }

  async function refreshHomeFeed(): Promise<void> {
    setActiveNavItem("Home");
    setActiveTab("For You");
    setIsLoading(true);
    window.scrollTo({ top: 0, behavior: "smooth" });

    try {
      setPosts(await fetchPosts());
    } catch (error) {
      setPanelMessage(
        error instanceof Error ? error.message : "Unable to load posts.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handlePrimaryNavigation(item: PrimaryNavItem): void {
    if (item === "Home") {
      void refreshHomeFeed();
      return;
    }

    if (item === "Saved") {
      setActiveNavItem("Saved");
      setActiveTab("Saved");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setPanelMessage(
      item === "Profile" ? "Profile preview opened" : `${item} selected`,
    );
  }

  return (
    <main className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)]">
      <div className="mx-auto flex min-h-screen w-full max-w-[1360px] lg:px-5 xl:px-6">
        <DesktopSidebar
          activeItem={activeNavItem}
          onSelect={handlePrimaryNavigation}
        />

        <section className="min-w-0 flex-1 bg-[var(--app-surface)] shadow-[0_0_0_1px_var(--app-line-soft)] lg:max-w-[720px]">
          <MobileHeader
            onMenu={() => setPanelMessage("Mobile menu opened")}
            onProfile={() => setPanelMessage("Profile preview opened")}
          />
          <FeedTabs activeTab={activeTab} onChange={changeFeedTab} />
          <TopicStrip
            selectedTopics={selectedTopics}
            onToggleTopic={toggleTopic}
          />

          <div className="pb-28 lg:pb-8">
            {visiblePosts.map((post, index) => (
              <PostCard
                key={post.id}
                post={post}
                isAboveFold={index === 0}
                interactions={interactions[post.id] ?? {}}
                onToggle={toggleInteraction}
                onComment={() => router.push(`/posts/${post.id}#discussion`)}
                onMore={() => setPanelMessage(`${post.title} menu opened`)}
              />
            ))}

            {visiblePosts.length === 0 ? (
              <EmptyFeed activeTab={activeTab} isLoading={isLoading} />
            ) : null}
          </div>
        </section>

        <RightRail
          postCount={posts.length}
          selectedTopics={selectedTopics}
          onToggleTopic={toggleTopic}
          onSelect={setPanelMessage}
        />
      </div>

      <BottomNav
        activeItem={activeNavItem}
        onSelect={handlePrimaryNavigation}
      />

      {panelMessage ? (
        <ActionSheet
          message={panelMessage}
          onClose={() => setPanelMessage(null)}
        />
      ) : null}
    </main>
  );
}
