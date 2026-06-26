import {
  generatedPostImagePublicPath,
  readPostIndex,
  saveGeneratedPost,
  saveGeneratedPostImage,
} from "./generated-post-store";
import type { GeneratedPost, GeneratedPostIndexItem } from "./generated-post-types";
import {
  evaluateSourceQuality,
  generatePostCopy,
  generatePostImage,
  getAzureModelNames,
} from "./azure-openai";
import { fetchUnusedHackerNewsStories } from "./hacker-news";

export async function generateHackerNewsPost(): Promise<GeneratedPostIndexItem> {
  const index = await readPostIndex();
  const usedItemIds = new Set(index.map((post) => post.hnItemId));

  for await (const { story, articlePreview } of fetchUnusedHackerNewsStories(
    usedItemIds,
  )) {
    if (!articlePreview.text) {
      continue;
    }

    const sourceQuality = await evaluateSourceQuality(story, articlePreview);

    if (!sourceQuality.accepted) {
      continue;
    }

    const id = `hn-${story.id}`;
    const generatedCopy = await generatePostCopy(story, articlePreview);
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
        sourceUrl: story.url ?? `https://news.ycombinator.com/item?id=${story.id}`,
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
    };
  }

  throw new Error("No informative unused Hacker News story was available.");
}
