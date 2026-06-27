import { fetchArxivCandidates } from "./arxiv";
import {
  generatedPostImagePublicPath,
  markConsumedSourceItem,
  readConsumedSourceItems,
  readPostIndex,
  readQueuedPostIndex,
  saveGeneratedPost,
  saveQueuedGeneratedPost,
  toGeneratedPostIndexItem,
  saveGeneratedPostImage,
} from "./generated-post-store";
import type {
  ConsumedSourceItem,
  ConsumedSourceItemStatus,
  GeneratedPostGenerationMode,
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
import { fetchHackerNewsCandidates } from "./hacker-news";
import { canonicalizeSourceUrl } from "./source-url";

type SourceAdapter = {
  type: GeneratedPostSourceType;
  label: string;
  supportsTopicFiltering: boolean;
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
    supportsTopicFiltering: false,
    fetchCandidates: ({ usedSourceIds, usedSourceUrls }) =>
      fetchHackerNewsCandidates(usedSourceIds, usedSourceUrls),
  },
  {
    type: "arxiv",
    label: "arXiv",
    supportsTopicFiltering: true,
    fetchCandidates: ({ preferredTopics, usedSourceIds }) =>
      fetchArxivCandidates(preferredTopics, usedSourceIds),
  },
];

const sourcePostIdPrefixes: Record<GeneratedPostSourceType, string> = {
  hackernews: "hn",
  arxiv: "arxiv",
};

type GeneratePostOptions = {
  publication: "published" | "queued";
  generationMode?: GeneratedPostGenerationMode;
};

export async function generatePost(
  preferredTopics: GeneratedPostTopic[] = [],
  options: GeneratePostOptions = { publication: "published" },
): Promise<GeneratedPostIndexItem> {
  const index = await readPostIndex();
  const queuedIndex = await readQueuedPostIndex();
  const usedIndex = [...index, ...queuedIndex];
  const consumedItems = await readConsumedSourceItems();
  const usedSourceUrls = readUsedSourceUrls(usedIndex, consumedItems);
  let fallbackCandidate: SourceCandidate | undefined;
  const preferTopicFiltering =
    preferredTopics.length > 0 && options.generationMode !== "explore";

  for (const adapter of orderSourceAdapters(usedIndex, preferTopicFiltering)) {
    const candidateResult = await findAcceptedSourceCandidate({
      adapter,
      preferredTopics,
      index: usedIndex,
      consumedItems,
      usedSourceUrls,
    });

    if (!candidateResult) {
      continue;
    }

    if (candidateResult.matchesPreferredTopics) {
      return saveAcceptedSourcePost(
        candidateResult.candidate,
        preferredTopics,
        options,
      );
    }

    fallbackCandidate ??= candidateResult.candidate;
  }

  if (fallbackCandidate) {
    return saveAcceptedSourcePost(fallbackCandidate, preferredTopics, options);
  }

  throw new Error(
    "No informative unused source item was available from Hacker News or arXiv.",
  );
}

type SourceCandidateResult = {
  candidate: SourceCandidate;
  matchesPreferredTopics: boolean;
};

async function findAcceptedSourceCandidate({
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
}): Promise<SourceCandidateResult | undefined> {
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
      return {
        candidate,
        matchesPreferredTopics: true,
      };
    }

    fallbackCandidate ??= candidate;
  }

  if (fallbackCandidate) {
    return {
      candidate: fallbackCandidate,
      matchesPreferredTopics: false,
    };
  }

  return undefined;
}

async function saveAcceptedSourcePost(
  candidate: SourceCandidate,
  preferredTopics: GeneratedPostTopic[],
  options: GeneratePostOptions,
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

  if (options.publication === "queued") {
    await saveQueuedGeneratedPost(
      post,
      options.generationMode ?? (preferredTopics.length > 0 ? "preferred" : "explore"),
    );
  } else {
    await saveGeneratedPost(post);
  }

  await markCandidateConsumed(candidate, "generated");

  return toGeneratedPostIndexItem(post);
}

function orderSourceAdapters(
  index: GeneratedPostIndexItem[],
  preferTopicFiltering: boolean,
): SourceAdapter[] {
  const latestSourcePositions = new Map<GeneratedPostSourceType, number>();

  index.forEach((post, position) => {
    if (!latestSourcePositions.has(post.sourceType)) {
      latestSourcePositions.set(post.sourceType, position);
    }
  });

  const orderedAdapters = [...sourceAdapters].sort((left, right) => {
    const leftPosition =
      latestSourcePositions.get(left.type) ?? Number.POSITIVE_INFINITY;
    const rightPosition =
      latestSourcePositions.get(right.type) ?? Number.POSITIVE_INFINITY;

    if (leftPosition === rightPosition) {
      return 0;
    }

    return rightPosition - leftPosition;
  });

  if (!preferTopicFiltering) {
    return orderedAdapters;
  }

  return [
    ...orderedAdapters.filter((adapter) => adapter.supportsTopicFiltering),
    ...orderedAdapters.filter((adapter) => !adapter.supportsTopicFiltering),
  ];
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
