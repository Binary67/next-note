"use client";

import {
  BottomNav,
  DesktopSidebar,
  MobileHeader,
} from "@/app/_feed/feed-navigation";
import {
  ActionSheet,
  EmptyFeed,
  FeedTabs,
  FeedViewHeader,
  RightRail,
} from "@/app/_feed/feed-shell";
import { InterestsPanel } from "@/app/_feed/interests-panel";
import { PostCard } from "@/app/_feed/post-card";
import {
  rankLatestPosts,
  rankPostsForExplore,
  rankPostsForYou,
} from "@/app/_feed/ranking";
import type {
  FeedInteractionKey,
  FeedTab,
  HomeFeedTab,
  PrimaryNavItem,
} from "@/app/_feed/types";
import type {
  PublicGeneratedPostIndexItem as GeneratedPostIndexItem,
} from "@/lib/generated-post-types";
import {
  buildLearnedPreferenceProfile,
  updatePreferenceInteraction,
} from "@/lib/user-preference-profile";
import type { LearnedPreferenceProfile } from "@/lib/user-preference-types";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

type FeedClientProps = {
  initialPosts: GeneratedPostIndexItem[];
  initialProfile: LearnedPreferenceProfile;
};

type PostsResponse = {
  posts?: GeneratedPostIndexItem[];
  error?: string;
};

type ProfileResponse = {
  profile?: LearnedPreferenceProfile;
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

async function saveInteraction(
  postId: string,
  key: FeedInteractionKey,
  active: boolean,
): Promise<LearnedPreferenceProfile> {
  const response = await fetch("/api/user-profile/interactions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ postId, key, active }),
  });
  const payload = (await response.json()) as ProfileResponse;

  if (!response.ok || !payload.profile) {
    throw new Error(payload.error ?? "Unable to update profile.");
  }

  return payload.profile;
}

async function resetProfile(): Promise<LearnedPreferenceProfile> {
  const response = await fetch("/api/user-profile", {
    method: "DELETE",
  });
  const payload = (await response.json()) as ProfileResponse;

  if (!response.ok || !payload.profile) {
    throw new Error(payload.error ?? "Unable to reset profile.");
  }

  return payload.profile;
}

function isHomeFeedTab(tab: FeedTab): tab is HomeFeedTab {
  return tab === "For You" || tab === "Latest";
}

export function FeedClient({ initialPosts, initialProfile }: FeedClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<FeedTab>("Latest");
  const [activeNavItem, setActiveNavItem] = useState<PrimaryNavItem>("Home");
  const [posts, setPosts] = useState<GeneratedPostIndexItem[]>(initialPosts);
  const [profile, setProfile] =
    useState<LearnedPreferenceProfile>(initialProfile);
  const [isLoading, setIsLoading] = useState(false);
  const [panelMessage, setPanelMessage] = useState<string | null>(null);

  const visiblePosts = useMemo(() => {
    if (activeTab === "Saved") {
      return posts.filter((post) => profile.interactions[post.id]?.bookmarked);
    }

    if (activeTab === "Interests") {
      return [];
    }

    if (activeTab === "For You") {
      return rankPostsForYou(posts, profile);
    }

    if (activeTab === "Explore") {
      return rankPostsForExplore(posts, profile);
    }

    return rankLatestPosts(posts);
  }, [activeTab, posts, profile]);

  function toggleInteraction(postId: string, key: FeedInteractionKey): void {
    const active = !profile.interactions[postId]?.[key];

    setProfile((current) =>
      buildLearnedPreferenceProfile(
        posts,
        updatePreferenceInteraction(
          { interactions: current.interactions, updatedAt: current.updatedAt },
          postId,
          key,
          active,
          new Date().toISOString(),
        ),
      ),
    );

    void saveInteraction(postId, key, active)
      .then(setProfile)
      .catch((error) => {
        setPanelMessage(
          error instanceof Error ? error.message : "Unable to update profile.",
        );
      });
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

  async function resetLearnedProfile(): Promise<void> {
    try {
      setProfile(await resetProfile());
      setPanelMessage("Learned profile reset");
    } catch (error) {
      setPanelMessage(
        error instanceof Error ? error.message : "Unable to reset profile.",
      );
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
                profile={profile}
                onResetProfile={resetLearnedProfile}
              />
            ) : (
              <>
                {visiblePosts.map((post, index) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    isAboveFold={index === 0}
                    interactions={profile.interactions[post.id] ?? {}}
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
