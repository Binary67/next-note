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
};

const hackerNewsBaseUrl = "https://hacker-news.firebaseio.com/v0";

export async function fetchUnusedHackerNewsStory(
  usedItemIds: Set<number>,
): Promise<{ story: HackerNewsStory; articlePreview: ArticlePreview }> {
  const ids = await fetchJson<number[]>(`${hackerNewsBaseUrl}/topstories.json`);

  for (const id of ids.slice(0, 5)) {
    if (usedItemIds.has(id)) {
      continue;
    }

    const item = await fetchJson<HackerNewsStory | null>(
      `${hackerNewsBaseUrl}/item/${id}.json`,
    );

    if (!isUsableStory(item)) {
      continue;
    }

    return {
      story: item,
      articlePreview: await fetchArticlePreview(item.url),
    };
  }

  throw new Error("No unused Hacker News story was available in the top feed.");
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

    const html = (await response.text()).slice(0, 200000);

    return {
      title: decodeHtml(readTitle(html)),
      description: decodeHtml(readMetaDescription(html)),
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

function readTitle(html: string): string | undefined {
  return html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim();
}

function readMetaDescription(html: string): string | undefined {
  const meta = html.match(
    /<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]*>/i,
  )?.[0];

  return meta?.match(/content=["']([^"']+)["']/i)?.[1]?.trim();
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
    .replaceAll("&#39;", "'");
}
