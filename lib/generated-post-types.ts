export const generatedPostTopics = [
  "AI",
  "Technology",
  "Programming",
  "Security",
  "Startups",
  "Science",
  "Business",
] as const;

export type GeneratedPostTopic = (typeof generatedPostTopics)[number];

export type GeneratedPostSourceType = "hackernews" | "arxiv";

export type GeneratedPostSource = {
  type: GeneratedPostSourceType;
  sourceId: string;
  sourceLabel: string;
  primaryUrl: string;
  primaryLabel: string;
  secondaryUrl?: string;
  secondaryLabel?: string;
  sourceTitle: string;
  sourceBy: string;
  publishedAt: string;
  score?: number;
  comments?: number;
};

export type SourceCandidate = GeneratedPostSource & {
  contentKind: "article" | "paper";
  contentTitle?: string;
  contentDescription?: string;
  contentText?: string;
  categories?: string[];
};

export type GeneratedPostContent = {
  title: string;
  description: string;
  body: string;
  imagePrompt: string;
  imagePath: string;
  imageAlt: string;
  topics: GeneratedPostTopic[];
  tags: string[];
};

export type GeneratedPostMeta = {
  createdAt: string;
  contentModel: string;
  imageModel: string;
};

export type GeneratedPost = {
  id: string;
  source: GeneratedPostSource;
  generated: GeneratedPostContent;
  meta: GeneratedPostMeta;
};

export type PostCommentMessage = {
  id: string;
  role: "user" | "assistant";
  body: string;
  createdAt: string;
  citations?: PostCommentCitation[];
};

export type PostCommentCitation = {
  title: string;
  url: string;
};

export type PostCommentThread = {
  id: string;
  postId: string;
  createdAt: string;
  messages: PostCommentMessage[];
};

export type GeneratedPostIndexItem = {
  id: string;
  title: string;
  description: string;
  imagePath: string;
  imageAlt: string;
  createdAt: string;
  sourceType: GeneratedPostSourceType;
  sourceId: string;
  sourceLabel: string;
  primaryUrl: string;
  primaryLabel: string;
  secondaryUrl?: string;
  secondaryLabel?: string;
  sourceTitle: string;
  sourceBy: string;
  publishedAt: string;
  score?: number;
  comments?: number;
  contentModel: string;
  topics: GeneratedPostTopic[];
  tags: string[];
};

export type PublicGeneratedPostIndexItem = Omit<
  GeneratedPostIndexItem,
  "contentModel"
>;

export type GeneratedPostGenerationMode = "preferred" | "adjacent" | "explore";

export type QueuedGeneratedPostIndexItem = GeneratedPostIndexItem & {
  queuedAt: string;
  generationMode: GeneratedPostGenerationMode;
};

export type GeneratedPostMaintenanceState = {
  lastGenerationRunAt?: string;
  lastError?: string;
  updatedAt: string;
};

export type ConsumedSourceItemStatus =
  | "generated"
  | "rejected_quality"
  | "no_source_text";

export type ConsumedSourceItem = {
  sourceType: GeneratedPostSourceType;
  sourceId: string;
  sourceUrl: string;
  status: ConsumedSourceItemStatus;
  consumedAt: string;
};
