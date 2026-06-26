import {
  generatedPostTopics,
  type GeneratedPostIndexItem,
  type GeneratedPostTopic,
} from "@/lib/generated-post-types";
import type { InteractionState } from "./types";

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

type TopicProfile = Record<GeneratedPostTopic, number>;

type RankedPost = {
  post: GeneratedPostIndexItem;
  score: number;
  bucket: ForYouBucket;
  primaryTopic: GeneratedPostTopic;
};

export function rankLatestPosts(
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

export function rankPostsForYou(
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
  const totalPosts =
    directPosts.length + adjacentPosts.length + discoveryPosts.length;
  const mixedPosts: RankedPost[] = [];

  for (let index = 0; mixedPosts.length < totalPosts; index += 1) {
    const bucket = forYouSlotPattern[index % forYouSlotPattern.length];
    const nextPost =
      buckets[bucket].shift() ?? takeBestAvailableRankedPost(buckets);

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
