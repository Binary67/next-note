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
import type { FeedTab, InteractionState } from "@/app/_feed/types";
import type {
  GeneratedPostIndexItem,
  GeneratedPostTopic,
} from "@/lib/generated-post-types";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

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
        <DesktopSidebar onSelect={setPanelMessage} />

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
          isGenerating={isGenerating}
          onToggleTopic={toggleTopic}
          onGenerate={handleGenerate}
          onSelect={setPanelMessage}
        />
      </div>

      <BottomNav onSelect={setPanelMessage} />

      {panelMessage ? (
        <ActionSheet
          message={panelMessage}
          onClose={() => setPanelMessage(null)}
        />
      ) : null}
    </main>
  );
}
