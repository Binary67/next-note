"use client";

import {
  ActionSheet,
  BottomNav,
  DesktopSidebar,
  EmptyFeed,
  FeedTabs,
  FeedViewHeader,
  InterestsPanel,
  MobileHeader,
  PostCard,
  RightRail,
} from "@/app/_feed/components";
import {
  rankLatestPosts,
  rankPostsForExplore,
  rankPostsForYou,
} from "@/app/_feed/ranking";
import {
  useStoredTopicPreferences,
  writeStoredTopicPreferences,
} from "@/app/_feed/topic-preferences";
import type {
  FeedTab,
  HomeFeedTab,
  InteractionState,
  PrimaryNavItem,
  TopicInterestLevel,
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

async function fetchPosts(): Promise<GeneratedPostIndexItem[]> {
  const response = await fetch("/api/posts");
  const payload = (await response.json()) as PostsResponse;

  if (!response.ok) {
    throw new Error(payload.error ?? "Unable to load posts.");
  }

  return payload.posts ?? [];
}

function isHomeFeedTab(tab: FeedTab): tab is HomeFeedTab {
  return tab === "For You" || tab === "Latest";
}

export default function Home() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<FeedTab>("Latest");
  const [activeNavItem, setActiveNavItem] = useState<PrimaryNavItem>("Home");
  const [posts, setPosts] = useState<GeneratedPostIndexItem[]>([]);
  const [interactions, setInteractions] = useState<
    Record<string, InteractionState>
  >({});
  const [isLoading, setIsLoading] = useState(true);
  const topicPreferences = useStoredTopicPreferences();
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

  const visiblePosts = useMemo(() => {
    if (activeTab === "Saved") {
      return posts.filter((post) => interactions[post.id]?.bookmarked);
    }

    if (activeTab === "Interests") {
      return [];
    }

    if (activeTab === "For You") {
      return rankPostsForYou(posts, topicPreferences, interactions);
    }

    if (activeTab === "Explore") {
      return rankPostsForExplore(posts, topicPreferences);
    }

    return rankLatestPosts(posts, topicPreferences);
  }, [activeTab, interactions, posts, topicPreferences]);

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

  function changeTopicPreference(
    topic: GeneratedPostTopic,
    level: TopicInterestLevel,
  ): void {
    const nextPreferences = { ...topicPreferences };

    if (level === "off") {
      delete nextPreferences[topic];
    } else {
      nextPreferences[topic] = level;
    }

    writeStoredTopicPreferences(nextPreferences);
  }

  function changeFeedTab(tab: HomeFeedTab): void {
    setActiveTab(tab);
    setActiveNavItem("Home");
  }

  async function refreshHomeFeed(): Promise<void> {
    setActiveNavItem("Home");
    setActiveTab("Latest");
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

    if (item === "Explore") {
      setActiveNavItem("Explore");
      setActiveTab("Explore");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (item === "Interests") {
      setActiveNavItem("Interests");
      setActiveTab("Interests");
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
          {isHomeFeedTab(activeTab) ? (
            <FeedTabs activeTab={activeTab} onChange={changeFeedTab} />
          ) : (
            <FeedViewHeader title={activeTab} />
          )}

          <div className="pb-28 lg:pb-8">
            {activeTab === "Interests" ? (
              <InterestsPanel
                preferences={topicPreferences}
                onChangePreference={changeTopicPreference}
              />
            ) : (
              <>
                {visiblePosts.map((post, index) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    isAboveFold={index === 0}
                    interactions={interactions[post.id] ?? {}}
                    onToggle={toggleInteraction}
                    onComment={() =>
                      router.push(`/posts/${post.id}#discussion`)
                    }
                    onMore={() => setPanelMessage(`${post.title} menu opened`)}
                  />
                ))}

                {visiblePosts.length === 0 ? (
                  <EmptyFeed activeTab={activeTab} isLoading={isLoading} />
                ) : null}
              </>
            )}
          </div>
        </section>

        <RightRail postCount={posts.length} onSelect={setPanelMessage} />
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
