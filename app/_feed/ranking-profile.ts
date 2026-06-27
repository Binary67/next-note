import {
  generatedPostTopics,
  type GeneratedPostTopic,
  type PublicGeneratedPostIndexItem as GeneratedPostIndexItem,
} from "@/lib/generated-post-types";
import { readAdjacentGeneratedPostTopics } from "@/lib/generated-post-topic-policy";
import { topicInterestWeights } from "./types";
import type { InteractionState, TopicInterestPreferences } from "./types";

export const topicSpecificityWeight: Record<GeneratedPostTopic, number> = {
  AI: 1,
  Technology: 0.65,
  Programming: 1,
  Security: 1,
  Startups: 0.9,
  Science: 1,
  Business: 0.85,
};

export type TopicProfile = Record<GeneratedPostTopic, number>;

export function buildTopicProfile(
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

export function buildExploreTopicProfile(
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

export function buildAdjacentTopicSet(
  profile: TopicProfile,
): Set<GeneratedPostTopic> {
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

export function hasTopicProfile(profile: TopicProfile): boolean {
  return generatedPostTopics.some((topic) => profile[topic] > 0);
}

export function hasPreferredTopic(
  post: GeneratedPostIndexItem,
  preferredTopics: GeneratedPostTopic[],
): boolean {
  return post.topics.some((topic) => preferredTopics.includes(topic));
}

export function readPreferredTopics(
  topicPreferences: TopicInterestPreferences,
): GeneratedPostTopic[] {
  return generatedPostTopics.filter(
    (topic) => readTopicPreferenceWeight(topicPreferences, topic) > 0,
  );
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
