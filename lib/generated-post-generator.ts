import {
  generatedPostImagePublicPath,
  markConsumedHackerNewsItem,
  readConsumedHackerNewsItems,
  readPostIndex,
  saveGeneratedPost,
  saveGeneratedPostImage,
} from "./generated-post-store";
import type {
  GeneratedPost,
  GeneratedPostIndexItem,
  GeneratedPostTopic,
} from "./generated-post-types";
import {
  evaluateSourceQuality,
  generatePostCopy,
  generatePostImage,
  getAzureModelNames,
} from "./azure-openai";
import {
  canonicalizeSourceUrl,
  fetchUnusedHackerNewsStories,
  type ArticlePreview,
  type HackerNewsStory,
} from "./hacker-news";

type AcceptedHackerNewsStory = {
  story: HackerNewsStory;
  articlePreview: ArticlePreview;
  sourceUrl: string;
};

export async function generateHackerNewsPost(
  preferredTopics: GeneratedPostTopic[] = [],
): Promise<GeneratedPostIndexItem> {
  const index = await readPostIndex();
  const consumedItems = await readConsumedHackerNewsItems();
  let fallbackStory: AcceptedHackerNewsStory | undefined;
  const usedItemIds = new Set([
    ...index.map((post) => post.hnItemId),
    ...consumedItems.map((item) => item.hnItemId),
  ]);
  const usedSourceUrls = new Set(
    [
      ...index.map((post) => canonicalizeSourceUrl(post.sourceUrl)),
      ...consumedItems.map((item) => item.sourceUrl),
    ].filter((sourceUrl): sourceUrl is string => Boolean(sourceUrl)),
  );

  for await (const { story, articlePreview } of fetchUnusedHackerNewsStories(
    usedItemIds,
    usedSourceUrls,
  )) {
    const sourceUrl =
      canonicalizeSourceUrl(story.url) ??
      `https://news.ycombinator.com/item?id=${story.id}`;

    if (!articlePreview.text) {
      await markConsumedHackerNewsItem({
        hnItemId: story.id,
        sourceUrl,
        status: "no_article_text",
      });
      continue;
    }

    const sourceQuality = await evaluateSourceQuality(
      story,
      articlePreview,
      preferredTopics,
    );

    if (!sourceQuality.accepted) {
      await markConsumedHackerNewsItem({
        hnItemId: story.id,
        sourceUrl,
        status: "rejected_quality",
      });
      continue;
    }

    const acceptedStory = { story, articlePreview, sourceUrl };

    if (
      preferredTopics.length === 0 ||
      sourceQuality.matchedPreferredTopics.length > 0
    ) {
      return saveAcceptedHackerNewsPost(acceptedStory, preferredTopics);
    }

    fallbackStory ??= acceptedStory;
  }

  if (fallbackStory) {
    return saveAcceptedHackerNewsPost(fallbackStory, preferredTopics);
  }

  throw new Error("No informative unused Hacker News story was available.");
}

async function saveAcceptedHackerNewsPost(
  { story, articlePreview, sourceUrl }: AcceptedHackerNewsStory,
  preferredTopics: GeneratedPostTopic[],
): Promise<GeneratedPostIndexItem> {
  const id = `hn-${story.id}`;
  const generatedCopy = await generatePostCopy(
    story,
    articlePreview,
    preferredTopics,
  );
  const image = await generatePostImage(generatedCopy.imagePrompt);
  const imagePath = generatedPostImagePublicPath(id);
  const models = getAzureModelNames();

  await saveGeneratedPostImage(id, image);

  const post: GeneratedPost = {
    id,
    source: {
      type: "hackernews",
      hnItemId: story.id,
      hnUrl: `https://news.ycombinator.com/item?id=${story.id}`,
      sourceUrl,
      sourceTitle: story.title,
      sourceBy: story.by,
      sourceScore: story.score ?? 0,
      sourceComments: story.descendants ?? 0,
      sourceTime: new Date(story.time * 1000).toISOString(),
    },
    generated: {
      ...generatedCopy,
      imagePath,
    },
    meta: {
      createdAt: new Date().toISOString(),
      contentModel: models.contentModel,
      imageModel: models.imageModel,
    },
  };

  await saveGeneratedPost(post);
  await markConsumedHackerNewsItem({
    hnItemId: story.id,
    sourceUrl,
    status: "generated",
  });

  return {
    id: post.id,
    title: post.generated.title,
    description: post.generated.description,
    imagePath: post.generated.imagePath,
    imageAlt: post.generated.imageAlt,
    createdAt: post.meta.createdAt,
    sourceType: post.source.type,
    hnItemId: post.source.hnItemId,
    hnUrl: post.source.hnUrl,
    sourceUrl: post.source.sourceUrl,
    sourceScore: post.source.sourceScore,
    sourceComments: post.source.sourceComments,
    contentModel: post.meta.contentModel,
    topics: post.generated.topics,
  };
}
