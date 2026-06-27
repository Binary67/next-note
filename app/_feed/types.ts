import type { GeneratedPostTopic } from "@/lib/generated-post-types";

export type HomeFeedTab = "For You" | "Latest";

export type FeedTab = HomeFeedTab | "Explore" | "Interests" | "Saved";

export type PrimaryNavItem =
  | "Home"
  | "Explore"
  | "Interests"
  | "Saved"
  | "Profile";

export const topicInterestLevels = ["off", "low", "medium", "high"] as const;

export type TopicInterestLevel = (typeof topicInterestLevels)[number];

export type TopicInterestPreferences = Partial<
  Record<GeneratedPostTopic, TopicInterestLevel>
>;

export const topicInterestWeights: Record<TopicInterestLevel, number> = {
  off: 0,
  low: 0.35,
  medium: 0.7,
  high: 1,
};

export type InteractionState = {
  liked?: boolean;
  reposted?: boolean;
  bookmarked?: boolean;
};
