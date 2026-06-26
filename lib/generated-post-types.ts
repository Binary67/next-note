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
};
