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

export type GeneratedPostSource = {
  type: "hackernews";
  hnItemId: number;
  hnUrl: string;
  sourceUrl: string;
  sourceTitle: string;
  sourceBy: string;
  sourceScore: number;
  sourceComments: number;
  sourceTime: string;
};

export type GeneratedPostContent = {
  title: string;
  description: string;
  body: string;
  imagePrompt: string;
  imagePath: string;
  imageAlt: string;
  topics: GeneratedPostTopic[];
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
  sourceType: "hackernews";
  hnItemId: number;
  hnUrl: string;
  sourceUrl: string;
  sourceScore: number;
  sourceComments: number;
  contentModel: string;
  topics: GeneratedPostTopic[];
};

export type ConsumedHackerNewsItemStatus =
  | "generated"
  | "rejected_quality"
  | "no_article_text";

export type ConsumedHackerNewsItem = {
  hnItemId: number;
  sourceUrl: string;
  status: ConsumedHackerNewsItemStatus;
  consumedAt: string;
};
