import { fetchArxivCandidates } from "./arxiv";
import {
  generatedPostImagePublicPath,
  markConsumedSourceItem,
  readConsumedSourceItems,
  readPostIndex,
  saveGeneratedPost,
  saveGeneratedPostImage,
} from "./generated-post-store";
import type {
  ConsumedSourceItem,
  ConsumedSourceItemStatus,
  GeneratedPost,
  GeneratedPostIndexItem,
  GeneratedPostSourceType,
  GeneratedPostTopic,
  SourceCandidate,
} from "./generated-post-types";
import {
  evaluateSourceQuality,
  generatePostCopy,
  generatePostImage,
  getAzureModelNames,
} from "./azure-openai";
import {
  canonicalizeSourceUrl,
  fetchHackerNewsCandidates,
} from "./hacker-news";

type SourceAdapter = {
  type: GeneratedPostSourceType;
  label: string;
  fetchCandidates: (
    context: SourceAdapterContext,
  ) => AsyncGenerator<SourceCandidate>;
};

type SourceAdapterContext = {
  preferredTopics: GeneratedPostTopic[];
  usedSourceIds: Set<string>;
  usedSourceUrls: Set<string>;
};

const sourceAdapters: SourceAdapter[] = [
  {
    type: "hackernews",
    label: "Hacker News",
    fetchCandidates: ({ usedSourceIds, usedSourceUrls }) =>
      fetchHackerNewsCandidates(usedSourceIds, usedSourceUrls),
  },
  {
    type: "arxiv",
    label: "arXiv",
    fetchCandidates: ({ preferredTopics, usedSourceIds }) =>
      fetchArxivCandidates(preferredTopics, usedSourceIds),
  },
];

const sourcePostIdPrefixes: Record<GeneratedPostSourceType, string> = {
  hackernews: "hn",
  arxiv: "arxiv",
};

export async function generatePost(
  preferredTopics: GeneratedPostTopic[] = [],
): Promise<GeneratedPostIndexItem> {
  const index = await readPostIndex();
  const consumedItems = await readConsumedSourceItems();
  const usedSourceUrls = readUsedSourceUrls(index, consumedItems);

  for (const adapter of orderSourceAdapters(index)) {
    const post = await generatePostFromSource({
      adapter,
      preferredTopics,
      index,
      consumedItems,
      usedSourceUrls,
    });

    if (post) {
      return post;
    }
  }

  throw new Error(
    "No informative unused source item was available from Hacker News or arXiv.",
  );
}

async function generatePostFromSource({
  adapter,
  preferredTopics,
  index,
  consumedItems,
  usedSourceUrls,
}: {
  adapter: SourceAdapter;
  preferredTopics: GeneratedPostTopic[];
  index: GeneratedPostIndexItem[];
  consumedItems: ConsumedSourceItem[];
  usedSourceUrls: Set<string>;
}): Promise<GeneratedPostIndexItem | undefined> {
  let fallbackCandidate: SourceCandidate | undefined;
  const usedSourceIds = readUsedSourceIds(adapter.type, index, consumedItems);

  for await (const candidate of adapter.fetchCandidates({
    preferredTopics,
    usedSourceIds,
    usedSourceUrls,
  })) {
    const primaryUrl = canonicalizeSourceUrl(candidate.primaryUrl);

    if (primaryUrl && usedSourceUrls.has(primaryUrl)) {
      continue;
    }

    if (!candidate.contentText) {
      await markCandidateConsumed(candidate, "no_source_text");
      continue;
    }

    const sourceQuality = await evaluateSourceQuality(candidate, preferredTopics);

    if (!sourceQuality.accepted) {
      await markCandidateConsumed(candidate, "rejected_quality");
      continue;
    }

    if (
      preferredTopics.length === 0 ||
      sourceQuality.matchedPreferredTopics.length > 0
    ) {
      return saveAcceptedSourcePost(candidate, preferredTopics);
    }

    fallbackCandidate ??= candidate;
  }

  if (fallbackCandidate) {
    return saveAcceptedSourcePost(fallbackCandidate, preferredTopics);
  }

  return undefined;
}

async function saveAcceptedSourcePost(
  candidate: SourceCandidate,
  preferredTopics: GeneratedPostTopic[],
): Promise<GeneratedPostIndexItem> {
  const id = createGeneratedPostId(candidate);
  const generatedCopy = await generatePostCopy(candidate, preferredTopics);
  const image = await generatePostImage(generatedCopy.imagePrompt);
  const imagePath = generatedPostImagePublicPath(id);
  const models = getAzureModelNames();

  await saveGeneratedPostImage(id, image);

  const post: GeneratedPost = {
    id,
    source: {
      type: candidate.type,
      sourceId: candidate.sourceId,
      sourceLabel: candidate.sourceLabel,
      primaryUrl: candidate.primaryUrl,
      primaryLabel: candidate.primaryLabel,
      secondaryUrl: candidate.secondaryUrl,
      secondaryLabel: candidate.secondaryLabel,
      sourceTitle: candidate.sourceTitle,
      sourceBy: candidate.sourceBy,
      publishedAt: candidate.publishedAt,
      score: candidate.score,
      comments: candidate.comments,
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
  await markCandidateConsumed(candidate, "generated");

  return {
    id: post.id,
    title: post.generated.title,
    description: post.generated.description,
    imagePath: post.generated.imagePath,
    imageAlt: post.generated.imageAlt,
    createdAt: post.meta.createdAt,
    sourceType: post.source.type,
    sourceId: post.source.sourceId,
    sourceLabel: post.source.sourceLabel,
    primaryUrl: post.source.primaryUrl,
    primaryLabel: post.source.primaryLabel,
    secondaryUrl: post.source.secondaryUrl,
    secondaryLabel: post.source.secondaryLabel,
    sourceTitle: post.source.sourceTitle,
    sourceBy: post.source.sourceBy,
    publishedAt: post.source.publishedAt,
    score: post.source.score,
    comments: post.source.comments,
    contentModel: post.meta.contentModel,
    topics: post.generated.topics,
  };
}

function orderSourceAdapters(index: GeneratedPostIndexItem[]): SourceAdapter[] {
  const latestSourcePositions = new Map<GeneratedPostSourceType, number>();

  index.forEach((post, position) => {
    if (!latestSourcePositions.has(post.sourceType)) {
      latestSourcePositions.set(post.sourceType, position);
    }
  });

  return [...sourceAdapters].sort((left, right) => {
    const leftPosition =
      latestSourcePositions.get(left.type) ?? Number.POSITIVE_INFINITY;
    const rightPosition =
      latestSourcePositions.get(right.type) ?? Number.POSITIVE_INFINITY;

    if (leftPosition === rightPosition) {
      return 0;
    }

    return rightPosition - leftPosition;
  });
}

function readUsedSourceIds(
  sourceType: GeneratedPostSourceType,
  index: GeneratedPostIndexItem[],
  consumedItems: ConsumedSourceItem[],
): Set<string> {
  return new Set([
    ...index
      .filter((post) => post.sourceType === sourceType)
      .map((post) => post.sourceId),
    ...consumedItems
      .filter((item) => item.sourceType === sourceType)
      .map((item) => item.sourceId),
  ]);
}

function readUsedSourceUrls(
  index: GeneratedPostIndexItem[],
  consumedItems: ConsumedSourceItem[],
): Set<string> {
  return new Set(
    [
      ...index.map((post) => canonicalizeSourceUrl(post.primaryUrl)),
      ...consumedItems.map((item) => canonicalizeSourceUrl(item.sourceUrl)),
    ].filter((sourceUrl): sourceUrl is string => Boolean(sourceUrl)),
  );
}

async function markCandidateConsumed(
  candidate: SourceCandidate,
  status: ConsumedSourceItemStatus,
): Promise<void> {
  await markConsumedSourceItem({
    sourceType: candidate.type,
    sourceId: candidate.sourceId,
    sourceUrl: canonicalizeSourceUrl(candidate.primaryUrl) ?? candidate.primaryUrl,
    status,
  });
}

function createGeneratedPostId(candidate: SourceCandidate): string {
  return `${sourcePostIdPrefixes[candidate.type]}-${sanitizeSourceId(
    candidate.sourceId,
  )}`;
}

function sanitizeSourceId(sourceId: string): string {
  return (
    sourceId
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "source"
  );
}
