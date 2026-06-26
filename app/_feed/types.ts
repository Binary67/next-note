export type FeedTab = "For You" | "Latest" | "Saved";

export type PrimaryNavItem = "Home" | "Explore" | "Topics" | "Saved" | "Profile";

export type InteractionState = {
  liked?: boolean;
  reposted?: boolean;
  bookmarked?: boolean;
};
