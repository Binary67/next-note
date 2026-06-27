import type { PublicGeneratedPostIndexItem as GeneratedPostIndexItem } from "@/lib/generated-post-types";
import { readAdjacentGeneratedPostTopics } from "@/lib/generated-post-topic-policy";
import {
  buildAdjacentTopicSet,
  buildExploreTopicProfile,
  buildTopicProfile,
  hasPreferredTopic,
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
import type { InteractionState, TopicInterestPreferences } from "./types";

export function rankLatestPosts(
  posts: GeneratedPostIndexItem[],
  topicPreferences: TopicInterestPreferences,
): GeneratedPostIndexItem[] {
  const preferredTopics = readPreferredTopics(topicPreferences);

  if (preferredTopics.length === 0) {
    return sortPostsByCreatedAt(posts);
  }

  return sortPostsByCreatedAt(
    posts.filter((post) => hasPreferredTopic(post, preferredTopics)),
  );
}

export function rankPostsForYou(
  posts: GeneratedPostIndexItem[],
  topicPreferences: TopicInterestPreferences,
  interactions: Record<string, InteractionState>,
): GeneratedPostIndexItem[] {
  const profile = buildTopicProfile(posts, topicPreferences, interactions);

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

  return mixForYouRankedPosts(rankedPosts).map(({ post }) => post);
}

export function rankPostsForExplore(
  posts: GeneratedPostIndexItem[],
  topicPreferences: TopicInterestPreferences,
): GeneratedPostIndexItem[] {
  const preferredTopics = readPreferredTopics(topicPreferences);
  const selectedTopicSet = new Set(preferredTopics);
  const adjacentTopicSet = new Set(readAdjacentGeneratedPostTopics(preferredTopics));
  const profile = buildExploreTopicProfile(topicPreferences, adjacentTopicSet);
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
