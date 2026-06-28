import type { SourceCandidate } from "./generated-post-types";
import { canonicalizeSourceUrl } from "./source-url";

export type HackerNewsStory = {
  id: number;
  by: string;
  descendants?: number;
  score?: number;
  time: number;
  title: string;
  type: "story";
  url?: string;
  text?: string;
};

export type ArticlePreview = {
  title?: string;
  description?: string;
  text?: string;
};

const hackerNewsBaseUrl = "https://hacker-news.firebaseio.com/v0";
const storyListScanLimit = 50;
const storyMetadataConcurrency = 4;
const maxArticleHtmlLength = 500000;
const maxArticleTextLength = 30000;
const recencySelectionWeight = 0.5;
const topStorySelectionWeight = 0.5;

export async function* fetchUnusedHackerNewsStories(
  usedItemIds: Set<number>,
  usedSourceUrls: Set<string>,
): AsyncGenerator<{ story: HackerNewsStory; articlePreview: ArticlePreview }> {
  const [topStoryIds, newStoryIds] = await Promise.all([
    fetchJson<number[]>(`${hackerNewsBaseUrl}/topstories.json`),
    fetchJson<number[]>(`${hackerNewsBaseUrl}/newstories.json`),
  ]);
  const topStoryRanks = readStoryRankMap(
    topStoryIds.slice(0, storyListScanLimit),
  );
  const candidateIds = readCandidateStoryIds(
    [topStoryIds, newStoryIds],
    usedItemIds,
  );
  const stories: HackerNewsStory[] = [];

  for (
    let index = 0;
    index < candidateIds.length;
    index += storyMetadataConcurrency
  ) {
    const items = await Promise.all(
      candidateIds
        .slice(index, index + storyMetadataConcurrency)
        .map((id) =>
          fetchJson<HackerNewsStory | null>(
            `${hackerNewsBaseUrl}/item/${id}.json`,
          ),
        ),
    );

    for (const item of items) {
      if (!isUsableStory(item)) {
        continue;
      }

      const sourceUrl = canonicalizeSourceUrl(item.url);

      if (sourceUrl && usedSourceUrls.has(sourceUrl)) {
        continue;
      }

      stories.push(item);
    }
  }

  for (const story of orderStoriesByFreshTopBlend(stories, topStoryRanks)) {
    yield {
      story,
      articlePreview: await fetchArticlePreview(story.url),
    };
  }
}

export async function* fetchHackerNewsCandidates(
  usedSourceIds: Set<string>,
  usedSourceUrls: Set<string>,
): AsyncGenerator<SourceCandidate> {
  const usedItemIds = new Set(
    Array.from(usedSourceIds)
      .map((sourceId) => Number.parseInt(sourceId, 10))
      .filter(Number.isInteger),
  );

  for await (const { story, articlePreview } of fetchUnusedHackerNewsStories(
    usedItemIds,
    usedSourceUrls,
  )) {
    const primaryUrl = canonicalizeSourceUrl(story.url) ?? story.url;

    if (!primaryUrl) {
      continue;
    }

    yield {
      type: "hackernews",
      sourceId: String(story.id),
      sourceLabel: "Hacker News",
      primaryUrl,
      primaryLabel: "Original",
      secondaryUrl: `https://news.ycombinator.com/item?id=${story.id}`,
      secondaryLabel: "Discussion",
      sourceTitle: story.title,
      sourceBy: story.by,
      publishedAt: new Date(story.time * 1000).toISOString(),
      score: story.score ?? 0,
      comments: story.descendants ?? 0,
      contentKind: "article",
      contentTitle: articlePreview.title ?? story.title,
      contentDescription: articlePreview.description,
      contentText: articlePreview.text,
    };
  }
}

async function fetchArticlePreview(url: string | undefined): Promise<ArticlePreview> {
  if (!url) {
    return {};
  }

  try {
    const response = await fetch(url, {
      headers: {
        accept: "text/html,application/xhtml+xml",
        "user-agent": "next-note-dev/1.0",
      },
      signal: AbortSignal.timeout(8000),
    });

    const contentType = response.headers.get("content-type") ?? "";
    if (!response.ok || !contentType.includes("text/html")) {
      return {};
    }

    const html = (await response.text()).slice(0, maxArticleHtmlLength);

    return {
      title: decodeHtml(readTitle(html)),
      description: decodeHtml(readMetaDescription(html)),
      text: extractReadableText(html),
    };
  } catch {
    return {};
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Hacker News request failed with ${response.status}.`);
  }

  return (await response.json()) as T;
}

function isUsableStory(item: HackerNewsStory | null): item is HackerNewsStory {
  return Boolean(
    item &&
      item.type === "story" &&
      item.title &&
      item.url &&
      !("deleted" in item) &&
      !("dead" in item),
  );
}

function readCandidateStoryIds(
  idLists: number[][],
  usedItemIds: Set<number>,
): number[] {
  const candidateIds: number[] = [];
  const seenIds = new Set<number>();

  for (const ids of idLists) {
    for (const id of ids.slice(0, storyListScanLimit)) {
      if (usedItemIds.has(id) || seenIds.has(id)) {
        continue;
      }

      seenIds.add(id);
      candidateIds.push(id);
    }
  }

  return candidateIds;
}

function readStoryRankMap(ids: number[]): Map<number, number> {
  return new Map(ids.map((id, index) => [id, index]));
}

function orderStoriesByFreshTopBlend(
  stories: HackerNewsStory[],
  topStoryRanks: Map<number, number>,
): HackerNewsStory[] {
  if (stories.length === 0) {
    return [];
  }

  const oldestTime = Math.min(...stories.map((story) => story.time));
  const newestTime = Math.max(...stories.map((story) => story.time));

  return [...stories].sort((left, right) => {
    const scoreComparison =
      readStorySelectionScore(right, oldestTime, newestTime, topStoryRanks) -
      readStorySelectionScore(left, oldestTime, newestTime, topStoryRanks);

    return scoreComparison || right.time - left.time;
  });
}

function readStorySelectionScore(
  story: HackerNewsStory,
  oldestTime: number,
  newestTime: number,
  topStoryRanks: Map<number, number>,
): number {
  return (
    recencySelectionWeight * readRecencyScore(story.time, oldestTime, newestTime) +
    topStorySelectionWeight * readTopStoryScore(story.id, topStoryRanks)
  );
}

function readRecencyScore(
  storyTime: number,
  oldestTime: number,
  newestTime: number,
): number {
  const timeRange = newestTime - oldestTime;

  if (timeRange <= 0) {
    return 1;
  }

  return (storyTime - oldestTime) / timeRange;
}

function readTopStoryScore(
  storyId: number,
  topStoryRanks: Map<number, number>,
): number {
  const rank = topStoryRanks.get(storyId);

  if (rank === undefined) {
    return 0;
  }

  if (topStoryRanks.size <= 1) {
    return 1;
  }

  return 1 - rank / (topStoryRanks.size - 1);
}

function readTitle(html: string): string | undefined {
  return html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim();
}

function readMetaDescription(html: string): string | undefined {
  const meta = html.match(
    /<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]*>/i,
  )?.[0];

  return meta?.match(/content=["']([^"']+)["']/i)?.[1]?.trim();
}

function extractReadableText(html: string): string | undefined {
  const content = readLargestElementContent(html, ["article", "main"]) ?? html;
  const decodedContent = decodeHtml(
    content
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<svg\b[\s\S]*?<\/svg>/gi, " ")
      .replace(/<nav\b[\s\S]*?<\/nav>/gi, " ")
      .replace(/<header\b[\s\S]*?<\/header>/gi, " ")
      .replace(/<footer\b[\s\S]*?<\/footer>/gi, " ")
      .replace(/<aside\b[\s\S]*?<\/aside>/gi, " ")
      .replace(/<form\b[\s\S]*?<\/form>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(
        /<\/(?:p|div|section|article|main|li|blockquote|pre|h[1-6]|tr)>/gi,
        "\n",
      )
      .replace(/<[^>]+>/g, " "),
  );
  const text = (decodedContent ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (text.length < 300) {
    return undefined;
  }

  return truncateText(text, maxArticleTextLength);
}

function readLargestElementContent(
  html: string,
  tags: string[],
): string | undefined {
  let largest: string | undefined;

  for (const tag of tags) {
    const pattern = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi");

    for (const match of html.matchAll(pattern)) {
      const content = match[1]?.trim();

      if (content && content.length > (largest?.length ?? 0)) {
        largest = content;
      }
    }
  }

  return largest;
}

function truncateText(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }

  const truncated = value.slice(0, maxLength);
  const paragraphBreak = truncated.lastIndexOf("\n\n");
  const sentenceBreak = truncated.lastIndexOf(". ");
  const breakPoint = Math.max(paragraphBreak, sentenceBreak);

  if (breakPoint > maxLength * 0.6) {
    return truncated.slice(0, breakPoint + 1).trim();
  }

  return truncated.trim();
}

function decodeHtml(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }

  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&apos;", "'")
    .replaceAll("&nbsp;", " ")
    .replace(/&#(\d+);/g, (_, code: string) => decodeCodePoint(code, 10))
    .replace(/&#x([a-f0-9]+);/gi, (_, code: string) =>
      decodeCodePoint(code, 16),
    );
}

function decodeCodePoint(value: string, radix: number): string {
  const codePoint = Number.parseInt(value, radix);

  if (
    !Number.isFinite(codePoint) ||
    codePoint < 0 ||
    codePoint > 0x10ffff
  ) {
    return "";
  }

  return String.fromCodePoint(codePoint);
}
