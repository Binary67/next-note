import type { GeneratedPostTopic } from "./generated-post-types";

export const userProfileInteractionKeys = [
  "liked",
  "reposted",
  "bookmarked",
] as const;

export type UserProfileInteractionKey =
  (typeof userProfileInteractionKeys)[number];

export type UserPostInteractionState = Partial<
  Record<UserProfileInteractionKey, boolean>
> & {
  commentCount?: number;
  lastEngagedAt?: string;
};

export type LearnedPreferenceState = {
  interactions: Record<string, UserPostInteractionState>;
  updatedAt?: string;
};

export type LearnedPreferenceTopic = {
  topic: GeneratedPostTopic;
  score: number;
  signalCount: number;
};

export type LearnedPreferenceTag = {
  tag: string;
  score: number;
  signalCount: number;
};

export type LearnedPreferenceSignal = {
  postId: string;
  title: string;
  topics: GeneratedPostTopic[];
  tags: string[];
  labels: string[];
  score: number;
  lastEngagedAt: string;
};

export type LearnedPreferenceProfile = {
  interactions: Record<string, UserPostInteractionState>;
  topics: LearnedPreferenceTopic[];
  tags: LearnedPreferenceTag[];
  recentSignals: LearnedPreferenceSignal[];
  engagedPostCount: number;
  totalSignals: number;
  updatedAt?: string;
};
