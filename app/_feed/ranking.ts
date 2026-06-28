import type { PublicGeneratedPostIndexItem as GeneratedPostIndexItem } from "@/lib/generated-post-types";
import { readAdjacentGeneratedPostTopics } from "@/lib/generated-post-topic-policy";
import type { LearnedPreferenceProfile } from "@/lib/user-preference-types";
import {
  buildAdjacentTopicSet,
  buildExploreTopicProfile,
  buildTagProfile,
  buildTopicProfile,
  hasTopicProfile,
  readPreferredTopics,
} from "./ranking-profile";
import {
  comparePostsByCreatedAt,
  compareRankedPosts,
  rankPostForExplore,
  rankPostForYou,
} from "./ranking-scoring";
import {
  mixExploreRankedPosts,
  mixForYouRankedPosts,
} from "./ranking-mixing";

export function rankLatestPosts(
  posts: GeneratedPostIndexItem[],
): GeneratedPostIndexItem[] {
  return sortPostsByCreatedAt(posts);
}

export function rankPostsForYou(
  posts: GeneratedPostIndexItem[],
  learnedProfile: LearnedPreferenceProfile,
): GeneratedPostIndexItem[] {
  const profile = buildTopicProfile(posts, learnedProfile);

  if (!hasTopicProfile(profile)) {
    return sortPostsByCreatedAt(posts);
  }

  const tagProfile = buildTagProfile(learnedProfile);
  const adjacentTopicSet = buildAdjacentTopicSet(profile);
  const now = Date.now();
  const rankedPosts = posts
    .map((post) =>
      rankPostForYou(
        post,
        profile,
        tagProfile,
        adjacentTopicSet,
        learnedProfile.interactions[post.id],
        now,
      ),
    )
    .sort(compareRankedPosts);

  return mixForYouRankedPosts(rankedPosts).map(({ post }) => post);
}

export function rankPostsForExplore(
  posts: GeneratedPostIndexItem[],
  learnedProfile: LearnedPreferenceProfile,
): GeneratedPostIndexItem[] {
  const preferredTopics = readPreferredTopics(learnedProfile);
  const selectedTopicSet = new Set(preferredTopics);
  const adjacentTopicSet = new Set(
    readAdjacentGeneratedPostTopics(preferredTopics),
  );
  const profile = buildExploreTopicProfile(learnedProfile, adjacentTopicSet);
  const now = Date.now();
  const rankedPosts = posts
    .map((post) =>
      rankPostForExplore(post, selectedTopicSet, adjacentTopicSet, profile, now),
    )
    .sort(compareRankedPosts);

  return mixExploreRankedPosts(rankedPosts).map(({ post }) => post);
}

function sortPostsByCreatedAt(
  posts: GeneratedPostIndexItem[],
): GeneratedPostIndexItem[] {
  return [...posts].sort(comparePostsByCreatedAt);
}
