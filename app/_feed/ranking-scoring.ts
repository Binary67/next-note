import {
  type GeneratedPostTopic,
  type PublicGeneratedPostIndexItem as GeneratedPostIndexItem,
} from "@/lib/generated-post-types";
import type { InteractionState } from "./types";
import {
  topicSpecificityWeight,
  type TopicProfile,
} from "./ranking-profile";

export type ForYouBucket = "direct" | "adjacent" | "discovery";
export type ExploreBucket = "adjacent" | "bridge" | "broader" | "direct";

export type RankedPost<TBucket extends string = ForYouBucket> = {
  post: GeneratedPostIndexItem;
  score: number;
  bucket: TBucket;
  primaryTopic: GeneratedPostTopic;
};

export function rankPostForYou(
  post: GeneratedPostIndexItem,
  profile: TopicProfile,
  tagProfile: Record<string, number>,
  adjacentTopicSet: Set<GeneratedPostTopic>,
  interactions: InteractionState | undefined,
  now: number,
): RankedPost {
  const topicAffinity = getPostTopicAffinity(post, profile);
  const tagAffinity = getPostTagAffinity(post, tagProfile);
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
      topicAffinity * 0.28 +
      tagAffinity * 0.12 +
      interactionAffinity * 0.25 +
      sourceQuality * 0.15 +
      recency * 0.15 +
      explorationBoost * 0.05,
  };
}

export function rankPostForExplore(
  post: GeneratedPostIndexItem,
  selectedTopicSet: Set<GeneratedPostTopic>,
  adjacentTopicSet: Set<GeneratedPostTopic>,
  profile: TopicProfile,
  now: number,
): RankedPost<ExploreBucket> {
  const bucket = getExploreBucket(post, selectedTopicSet, adjacentTopicSet);
  const topicDistance = getExploreTopicDistanceScore(bucket);
  const sourceQuality = getSourceQualityScore(post);
  const recency = getRecencyScore(post.createdAt, now);
  const tagSpecificity = getTagSpecificityScore(post);

  return {
    post,
    bucket,
    primaryTopic: getPrimaryTopic(post, profile),
    score:
      topicDistance * 0.4 +
      sourceQuality * 0.25 +
      recency * 0.25 +
      tagSpecificity * 0.1,
  };
}

export function compareRankedPosts<TBucket extends string>(
  left: RankedPost<TBucket>,
  right: RankedPost<TBucket>,
): number {
  if (left.score !== right.score) {
    return right.score - left.score;
  }

  return comparePostsByCreatedAt(left.post, right.post);
}

export function comparePostsByCreatedAt(
  left: GeneratedPostIndexItem,
  right: GeneratedPostIndexItem,
): number {
  const createdAtComparison = right.createdAt.localeCompare(left.createdAt);

  if (createdAtComparison !== 0) {
    return createdAtComparison;
  }

  return left.id.localeCompare(right.id);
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

function getExploreBucket(
  post: GeneratedPostIndexItem,
  selectedTopicSet: Set<GeneratedPostTopic>,
  adjacentTopicSet: Set<GeneratedPostTopic>,
): ExploreBucket {
  const hasSelectedTopic = post.topics.some((topic) => selectedTopicSet.has(topic));
  const hasAdjacentTopic = post.topics.some((topic) => adjacentTopicSet.has(topic));

  if (hasAdjacentTopic && !hasSelectedTopic) {
    return "adjacent";
  }

  if (hasSelectedTopic && hasAdjacentTopic) {
    return "bridge";
  }

  if (!hasSelectedTopic) {
    return "broader";
  }

  return "direct";
}

function getExploreTopicDistanceScore(bucket: ExploreBucket): number {
  if (bucket === "adjacent") {
    return 1;
  }

  if (bucket === "bridge") {
    return 0.78;
  }

  if (bucket === "broader") {
    return 0.45;
  }

  return 0.18;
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

function getPostInteractionAffinity(
  interactions: InteractionState | undefined,
): number {
  if (!interactions) {
    return 0;
  }

  return Math.min(
    (interactions.bookmarked ? 1 : 0) +
      (interactions.liked ? 0.75 : 0) +
      (interactions.reposted ? 0.5 : 0) +
      Math.min(interactions.commentCount ?? 0, 3) * 0.75,
    1,
  );
}

function getPostTagAffinity(
  post: GeneratedPostIndexItem,
  tagProfile: Record<string, number>,
): number {
  return Math.min(
    post.tags.reduce(
      (score, tag) => Math.max(score, tagProfile[tag.toLowerCase()] ?? 0),
      0,
    ),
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

function getTagSpecificityScore(post: GeneratedPostIndexItem): number {
  return Math.min(post.tags.length / 5, 1);
}

function getRecencyScore(createdAt: string, now: number): number {
  const createdAtTime = new Date(createdAt).getTime();

  if (!Number.isFinite(createdAtTime)) {
    return 0;
  }

  const ageDays = Math.max(0, (now - createdAtTime) / 86400000);

  return Math.max(0, 1 - ageDays / 14);
}
