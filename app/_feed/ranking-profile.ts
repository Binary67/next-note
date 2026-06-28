import {
  generatedPostTopics,
  type GeneratedPostTopic,
  type PublicGeneratedPostIndexItem as GeneratedPostIndexItem,
} from "@/lib/generated-post-types";
import { readAdjacentGeneratedPostTopics } from "@/lib/generated-post-topic-policy";
import type { LearnedPreferenceProfile } from "@/lib/user-preference-types";
import type { InteractionState } from "./types";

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
  learnedProfile: LearnedPreferenceProfile,
): TopicProfile {
  const profile = createEmptyTopicProfile();

  posts.forEach((post) => {
    const signal = getPostInteractionPreferenceSignal(
      learnedProfile.interactions[post.id],
    );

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
  learnedProfile: LearnedPreferenceProfile,
  adjacentTopicSet: Set<GeneratedPostTopic>,
): TopicProfile {
  const profile = createEmptyTopicProfile();

  adjacentTopicSet.forEach((topic) => {
    profile[topic] = 1;
  });

  learnedProfile.topics.forEach(({ topic, score }) => {
    profile[topic] = Math.max(profile[topic], score * 0.25);
  });

  return profile;
}

export function buildTagProfile(
  learnedProfile: LearnedPreferenceProfile,
): Record<string, number> {
  return learnedProfile.tags.reduce<Record<string, number>>((profile, item) => {
    profile[item.tag.toLowerCase()] = item.score;

    return profile;
  }, {});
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

export function readPreferredTopics(
  learnedProfile: LearnedPreferenceProfile,
): GeneratedPostTopic[] {
  return learnedProfile.topics.map((topic) => topic.topic);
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
      (interactions.reposted ? 0.45 : 0) +
      Math.min(interactions.commentCount ?? 0, 3) * 0.75,
    1,
  );
}

function createEmptyTopicProfile(): TopicProfile {
  return generatedPostTopics.reduce((profile, topic) => {
    profile[topic] = 0;

    return profile;
  }, {} as TopicProfile);
}
