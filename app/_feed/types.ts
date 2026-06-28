import type {
  UserPostInteractionState,
  UserProfileInteractionKey,
} from "@/lib/user-preference-types";

export type HomeFeedTab = "For You" | "Latest";

export type FeedTab = HomeFeedTab | "Explore" | "Interests" | "Saved";

export type PrimaryNavItem =
  | "Home"
  | "Explore"
  | "Interests"
  | "Saved"
  | "Profile";

export type FeedInteractionKey = UserProfileInteractionKey;

export type InteractionState = UserPostInteractionState;
