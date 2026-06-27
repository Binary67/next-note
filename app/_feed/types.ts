export type HomeFeedTab = "For You" | "Latest";

export type FeedTab = HomeFeedTab | "Explore" | "Saved";

export type PrimaryNavItem = "Home" | "Explore" | "Topics" | "Saved" | "Profile";

export type InteractionState = {
  liked?: boolean;
  reposted?: boolean;
  bookmarked?: boolean;
};
