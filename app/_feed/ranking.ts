import {
  generatedPostTopics,
  type GeneratedPostTopic,
  type PublicGeneratedPostIndexItem as GeneratedPostIndexItem,
} from "@/lib/generated-post-types";
import { readAdjacentGeneratedPostTopics } from "@/lib/generated-post-topic-policy";
import { topicInterestWeights } from "./types";
import type { InteractionState, TopicInterestPreferences } from "./types";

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

const exploreSlotPattern = [
  "adjacent",
  "adjacent",
  "bridge",
  "adjacent",
  "broader",
] as const;

type ForYouBucket = (typeof forYouSlotPattern)[number];
type ExploreBucket = (typeof exploreSlotPattern)[number] | "direct";

const forYouBucketOrder = ["direct", "adjacent", "discovery"] as const;
const exploreBucketOrder = ["adjacent", "bridge", "broader", "direct"] as const;

const topicSpecificityWeight: Record<GeneratedPostTopic, number> = {
  AI: 1,
  Technology: 0.65,
  Programming: 1,
  Security: 1,
  Startups: 0.9,
  Science: 1,
  Business: 0.85,
};

type TopicProfile = Record<GeneratedPostTopic, number>;

type RankedPost<TBucket extends string = ForYouBucket> = {
  post: GeneratedPostIndexItem;
  score: number;
  bucket: TBucket;
  primaryTopic: GeneratedPostTopic;
};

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
  const buckets = bucketRankedPosts(rankedPosts, forYouBucketOrder);

  return diversifyRankedPosts(
    mixRankedPosts(buckets, rankedPosts.length),
  ).map(({ post }) => post);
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
  const buckets = bucketRankedPosts(rankedPosts, exploreBucketOrder);

  return diversifyRankedPosts(
    mixExploreRankedPosts(buckets, rankedPosts.length),
  ).map(({ post }) => post);
}

function buildTopicProfile(
  posts: GeneratedPostIndexItem[],
  topicPreferences: TopicInterestPreferences,
  interactions: Record<string, InteractionState>,
): TopicProfile {
  const profile = createEmptyTopicProfile();

  generatedPostTopics.forEach((topic) => {
    profile[topic] += readTopicPreferenceWeight(topicPreferences, topic);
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

function buildExploreTopicProfile(
  topicPreferences: TopicInterestPreferences,
  adjacentTopicSet: Set<GeneratedPostTopic>,
): TopicProfile {
  const profile = createEmptyTopicProfile();

  adjacentTopicSet.forEach((topic) => {
    profile[topic] = 1;
  });

  generatedPostTopics.forEach((topic) => {
    profile[topic] = Math.max(
      profile[topic],
      readTopicPreferenceWeight(topicPreferences, topic) * 0.25,
    );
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

function rankPostForExplore(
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

function mixRankedPosts(
  buckets: Record<ForYouBucket, RankedPost<ForYouBucket>[]>,
  totalPosts: number,
): RankedPost<ForYouBucket>[] {
  const cursors = createBucketCursors(forYouBucketOrder);
  const mixedPosts: RankedPost<ForYouBucket>[] = [];

  for (let index = 0; mixedPosts.length < totalPosts; index += 1) {
    const bucket = forYouSlotPattern[index % forYouSlotPattern.length];
    const nextPost =
      takeNextRankedPost(buckets, cursors, bucket) ??
      takeBestAvailableRankedPost(buckets, cursors, forYouBucketOrder);

    if (nextPost) {
      mixedPosts.push(nextPost);
    }
  }

  return mixedPosts;
}

function mixExploreRankedPosts(
  buckets: Record<ExploreBucket, RankedPost<ExploreBucket>[]>,
  totalPosts: number,
): RankedPost<ExploreBucket>[] {
  const cursors = createBucketCursors(exploreBucketOrder);
  const mixedPosts: RankedPost<ExploreBucket>[] = [];

  for (let index = 0; mixedPosts.length < totalPosts; index += 1) {
    const bucket = exploreSlotPattern[index % exploreSlotPattern.length];
    const nextPost =
      takeNextRankedPost(buckets, cursors, bucket) ??
      takeBestAvailableRankedPost(buckets, cursors, exploreBucketOrder);

    if (nextPost) {
      mixedPosts.push(nextPost);
    }
  }

  return mixedPosts;
}

function diversifyRankedPosts<TBucket extends string>(
  rankedPosts: RankedPost<TBucket>[],
): RankedPost<TBucket>[] {
  const selectedIndexes = rankedPosts.map(() => false);
  const diversifiedPosts: RankedPost<TBucket>[] = [];

  while (diversifiedPosts.length < rankedPosts.length) {
    const nextIndex = findDiverseCandidateIndex(
      rankedPosts,
      diversifiedPosts,
      selectedIndexes,
    );

    selectedIndexes[nextIndex] = true;
    diversifiedPosts.push(rankedPosts[nextIndex]);
  }

  return diversifiedPosts;
}

function findDiverseCandidateIndex<TBucket extends string>(
  rankedPosts: RankedPost<TBucket>[],
  selectedPosts: RankedPost<TBucket>[],
  selectedIndexes: boolean[],
): number {
  const firstAvailableIndex = selectedIndexes.findIndex(
    (isSelected) => !isSelected,
  );

  if (selectedPosts.length < 2) {
    return firstAvailableIndex;
  }

  const [previousPost, currentPost] = selectedPosts.slice(-2);

  if (previousPost.primaryTopic !== currentPost.primaryTopic) {
    return firstAvailableIndex;
  }

  const diverseIndex = rankedPosts.findIndex(
    (post, index) =>
      !selectedIndexes[index] && post.primaryTopic !== currentPost.primaryTopic,
  );

  return diverseIndex === -1 ? firstAvailableIndex : diverseIndex;
}

function takeBestAvailableRankedPost<TBucket extends string>(
  buckets: Record<TBucket, RankedPost<TBucket>[]>,
  cursors: Record<TBucket, number>,
  bucketOrder: readonly TBucket[],
): RankedPost<TBucket> | undefined {
  let bestBucket: TBucket | undefined;
  let bestPost: RankedPost<TBucket> | undefined;

  bucketOrder.forEach((bucket) => {
    const post = buckets[bucket][cursors[bucket]];

    if (!post) {
      return;
    }

    if (!bestPost || compareRankedPosts(post, bestPost) < 0) {
      bestPost = post;
      bestBucket = bucket;
    }
  });

  return bestBucket
    ? takeNextRankedPost(buckets, cursors, bestBucket)
    : undefined;
}

function bucketRankedPosts<TBucket extends string>(
  rankedPosts: RankedPost<TBucket>[],
  bucketOrder: readonly TBucket[],
): Record<TBucket, RankedPost<TBucket>[]> {
  const buckets = bucketOrder.reduce(
    (nextBuckets, bucket) => {
      nextBuckets[bucket] = [];

      return nextBuckets;
    },
    {} as Record<TBucket, RankedPost<TBucket>[]>,
  );

  rankedPosts.forEach((post) => {
    buckets[post.bucket].push(post);
  });

  return buckets;
}

function createBucketCursors<TBucket extends string>(
  bucketOrder: readonly TBucket[],
): Record<TBucket, number> {
  return bucketOrder.reduce(
    (cursors, bucket) => {
      cursors[bucket] = 0;

      return cursors;
    },
    {} as Record<TBucket, number>,
  );
}

function takeNextRankedPost<TBucket extends string>(
  buckets: Record<TBucket, RankedPost<TBucket>[]>,
  cursors: Record<TBucket, number>,
  bucket: TBucket,
): RankedPost<TBucket> | undefined {
  const post = buckets[bucket][cursors[bucket]];

  if (post) {
    cursors[bucket] += 1;
  }

  return post;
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

function buildAdjacentTopicSet(profile: TopicProfile): Set<GeneratedPostTopic> {
  const topicSet = new Set<GeneratedPostTopic>();

  generatedPostTopics.forEach((topic) => {
    if (profile[topic] === 0) {
      return;
    }

    readAdjacentGeneratedPostTopics([topic]).forEach((adjacentTopic) => {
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

function hasPreferredTopic(
  post: GeneratedPostIndexItem,
  preferredTopics: GeneratedPostTopic[],
): boolean {
  return post.topics.some((topic) => preferredTopics.includes(topic));
}

function readPreferredTopics(
  topicPreferences: TopicInterestPreferences,
): GeneratedPostTopic[] {
  return generatedPostTopics.filter(
    (topic) => readTopicPreferenceWeight(topicPreferences, topic) > 0,
  );
}

function readTopicPreferenceWeight(
  topicPreferences: TopicInterestPreferences,
  topic: GeneratedPostTopic,
): number {
  return topicInterestWeights[topicPreferences[topic] ?? "off"];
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

function compareRankedPosts<TBucket extends string>(
  left: RankedPost<TBucket>,
  right: RankedPost<TBucket>,
): number {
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
