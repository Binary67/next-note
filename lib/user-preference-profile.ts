import type {
  GeneratedPostTopic,
  GeneratedPostIndexItem,
  PublicGeneratedPostIndexItem,
} from "./generated-post-types";
import {
  type LearnedPreferenceProfile,
  type LearnedPreferenceSignal,
  type LearnedPreferenceState,
  type LearnedPreferenceTag,
  type LearnedPreferenceTopic,
  type UserPostInteractionState,
  type UserProfileInteractionKey,
  userProfileInteractionKeys,
} from "./user-preference-types";

type PreferencePost = Pick<
  GeneratedPostIndexItem | PublicGeneratedPostIndexItem,
  "id" | "title" | "topics" | "tags"
>;

const interactionWeights: Record<UserProfileInteractionKey, number> = {
  liked: 0.65,
  reposted: 0.45,
  bookmarked: 0.9,
};

const commentWeight = 0.75;
const maxCommentSignals = 3;
const maxProfileItems = 12;
const maxRecentSignals = 8;

export function createEmptyPreferenceProfile(): LearnedPreferenceProfile {
  return buildLearnedPreferenceProfile([], { interactions: {} });
}

export function buildLearnedPreferenceProfile(
  posts: PreferencePost[],
  state: LearnedPreferenceState,
): LearnedPreferenceProfile {
  const postsById = new Map(posts.map((post) => [post.id, post]));
  const topicScores = new Map<
    GeneratedPostTopic,
    { score: number; signalCount: number }
  >();
  const tagScores = new Map<
    string,
    { label: string; score: number; signalCount: number }
  >();
  const recentSignals: LearnedPreferenceSignal[] = [];
  let engagedPostCount = 0;
  let totalSignals = 0;

  Object.entries(state.interactions).forEach(([postId, interaction]) => {
    const post = postsById.get(postId);
    const score = readInteractionScore(interaction);

    if (!post || score === 0) {
      return;
    }

    engagedPostCount += 1;
    totalSignals += readInteractionSignalCount(interaction);

    const topicContribution = score / Math.max(post.topics.length, 1);
    post.topics.forEach((topic) => {
      const current = topicScores.get(topic) ?? { score: 0, signalCount: 0 };

      topicScores.set(topic, {
        score: current.score + topicContribution,
        signalCount: current.signalCount + 1,
      });
    });

    const tagContribution = score / Math.max(post.tags.length, 1);
    post.tags.forEach((tag) => {
      const normalizedTag = normalizeTag(tag);
      const current = tagScores.get(normalizedTag) ?? {
        label: tag,
        score: 0,
        signalCount: 0,
      };

      tagScores.set(normalizedTag, {
        label: current.label,
        score: current.score + tagContribution,
        signalCount: current.signalCount + 1,
      });
    });

    recentSignals.push({
      postId,
      title: post.title,
      topics: post.topics,
      tags: post.tags,
      labels: readInteractionLabels(interaction),
      score,
      lastEngagedAt: interaction.lastEngagedAt ?? "",
    });
  });

  return {
    interactions: state.interactions,
    topics: normalizeTopicScores(topicScores),
    tags: normalizeTagScores(tagScores),
    recentSignals: recentSignals
      .filter((signal) => signal.lastEngagedAt)
      .sort((a, b) => b.lastEngagedAt.localeCompare(a.lastEngagedAt))
      .slice(0, maxRecentSignals),
    engagedPostCount,
    totalSignals,
    updatedAt: state.updatedAt,
  };
}

export function updatePreferenceInteraction(
  state: LearnedPreferenceState,
  postId: string,
  key: UserProfileInteractionKey,
  active: boolean,
  engagedAt: string,
): LearnedPreferenceState {
  const current = state.interactions[postId] ?? {};
  const nextInteraction: UserPostInteractionState = {
    ...current,
    [key]: active,
    lastEngagedAt: engagedAt,
  };

  return removeEmptyInteractions({
    interactions: {
      ...state.interactions,
      [postId]: nextInteraction,
    },
    updatedAt: engagedAt,
  });
}

export function addPreferenceCommentSignal(
  state: LearnedPreferenceState,
  postId: string,
  engagedAt: string,
): LearnedPreferenceState {
  const current = state.interactions[postId] ?? {};

  return {
    interactions: {
      ...state.interactions,
      [postId]: {
        ...current,
        commentCount: (current.commentCount ?? 0) + 1,
        lastEngagedAt: engagedAt,
      },
    },
    updatedAt: engagedAt,
  };
}

export function readLearnedPreferredTopics(
  profile: LearnedPreferenceProfile,
): GeneratedPostTopic[] {
  return profile.topics.slice(0, 3).map((topic) => topic.topic);
}

export function isUserProfileInteractionKey(
  value: unknown,
): value is UserProfileInteractionKey {
  return (
    typeof value === "string" &&
    (userProfileInteractionKeys as readonly string[]).includes(value)
  );
}

function normalizeTopicScores(
  scores: Map<GeneratedPostTopic, { score: number; signalCount: number }>,
): LearnedPreferenceTopic[] {
  const maxScore = Math.max(
    0,
    ...Array.from(scores.values()).map((item) => item.score),
  );

  return Array.from(scores.entries())
    .map(([topic, item]) => ({
      topic,
      score: normalizeScore(item.score, maxScore),
      signalCount: item.signalCount,
    }))
    .sort(compareProfileItems)
    .slice(0, maxProfileItems);
}

function normalizeTagScores(
  scores: Map<string, { label: string; score: number; signalCount: number }>,
): LearnedPreferenceTag[] {
  const maxScore = Math.max(
    0,
    ...Array.from(scores.values()).map((item) => item.score),
  );

  return Array.from(scores.values())
    .map((item) => ({
      tag: item.label,
      score: normalizeScore(item.score, maxScore),
      signalCount: item.signalCount,
    }))
    .sort(compareProfileItems)
    .slice(0, maxProfileItems);
}

function compareProfileItems(
  left: { score: number; signalCount: number },
  right: { score: number; signalCount: number },
): number {
  if (left.score !== right.score) {
    return right.score - left.score;
  }

  return right.signalCount - left.signalCount;
}

function normalizeScore(score: number, maxScore: number): number {
  if (maxScore <= 0) {
    return 0;
  }

  return Number((score / maxScore).toFixed(3));
}

function readInteractionScore(interaction: UserPostInteractionState): number {
  const actionScore = userProfileInteractionKeys.reduce(
    (score, key) => score + (interaction[key] ? interactionWeights[key] : 0),
    0,
  );
  const commentScore =
    Math.min(interaction.commentCount ?? 0, maxCommentSignals) * commentWeight;

  return actionScore + commentScore;
}

function readInteractionSignalCount(
  interaction: UserPostInteractionState,
): number {
  return (
    userProfileInteractionKeys.filter((key) => interaction[key]).length +
    (interaction.commentCount ?? 0)
  );
}

function readInteractionLabels(
  interaction: UserPostInteractionState,
): string[] {
  const labels: string[] = [];

  if (interaction.liked) {
    labels.push("Liked");
  }

  if (interaction.bookmarked) {
    labels.push("Saved");
  }

  if (interaction.reposted) {
    labels.push("Reposted");
  }

  if (interaction.commentCount) {
    labels.push(
      interaction.commentCount === 1
        ? "Commented"
        : `${interaction.commentCount} comments`,
    );
  }

  return labels;
}

function removeEmptyInteractions(
  state: LearnedPreferenceState,
): LearnedPreferenceState {
  return {
    ...state,
    interactions: Object.fromEntries(
      Object.entries(state.interactions).filter(([, interaction]) =>
        hasInteractionSignal(interaction),
      ),
    ),
  };
}

function hasInteractionSignal(interaction: UserPostInteractionState): boolean {
  return Boolean(
    interaction.liked ||
      interaction.reposted ||
      interaction.bookmarked ||
      interaction.commentCount,
  );
}

function normalizeTag(value: string): string {
  return value.trim().toLowerCase();
}
