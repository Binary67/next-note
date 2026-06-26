import { XMLParser } from "fast-xml-parser";
import type {
  GeneratedPostTopic,
  SourceCandidate,
} from "./generated-post-types";

const arxivApiUrl = "https://export.arxiv.org/api/query";
const arxivScanLimit = 20;
const defaultArxivCategories = ["cs.AI", "cs.LG", "cs.CL", "cs.CV", "cs.CR"];
const arxivTopicCategories: Record<GeneratedPostTopic, string[]> = {
  AI: ["cs.AI", "cs.LG", "cs.CL", "cs.CV", "stat.ML"],
  Technology: ["cs.DC", "cs.NI", "cs.SE", "cs.CY"],
  Programming: ["cs.SE", "cs.PL"],
  Security: ["cs.CR"],
  Startups: ["econ.GN", "q-fin.GN"],
  Science: ["cs.LG", "stat.ML", "physics.data-an", "q-bio.QM"],
  Business: ["econ.EM", "econ.GN", "q-fin.EC", "q-fin.GN", "q-fin.PM", "q-fin.RM"],
};

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
});

export async function* fetchArxivCandidates(
  preferredTopics: GeneratedPostTopic[],
  usedSourceIds: Set<string>,
): AsyncGenerator<SourceCandidate> {
  const entries = await fetchRecentArxivEntries(
    readArxivCategories(preferredTopics),
  );

  for (const entry of entries) {
    const arxivId = readArxivId(entry.id);

    if (!arxivId || usedSourceIds.has(arxivId)) {
      continue;
    }

    const title = cleanText(entry.title);
    const abstract = cleanText(entry.summary);
    const publishedAt = cleanText(entry.published) ?? cleanText(entry.updated);

    if (!title || !publishedAt) {
      continue;
    }

    const categories = readCategories(entry);
    const authors = readAuthors(entry);

    yield {
      type: "arxiv",
      sourceId: arxivId,
      sourceLabel: "arXiv",
      primaryUrl: `https://arxiv.org/abs/${arxivId}`,
      primaryLabel: "arXiv page",
      secondaryUrl: readPdfUrl(entry) ?? `https://arxiv.org/pdf/${arxivId}`,
      secondaryLabel: "PDF",
      sourceTitle: title,
      sourceBy: formatAuthors(authors),
      publishedAt,
      contentKind: "paper",
      contentTitle: title,
      contentDescription: categories.length > 0 ? categories.join(", ") : undefined,
      contentText: abstract,
      categories,
    };
  }
}

async function fetchRecentArxivEntries(
  categories: string[],
): Promise<ArxivEntry[]> {
  const url = new URL(arxivApiUrl);

  url.searchParams.set(
    "search_query",
    categories.map((category) => `cat:${category}`).join(" OR "),
  );
  url.searchParams.set("sortBy", "submittedDate");
  url.searchParams.set("sortOrder", "descending");
  url.searchParams.set("start", "0");
  url.searchParams.set("max_results", String(arxivScanLimit));

  const response = await fetch(url, {
    headers: {
      accept: "application/atom+xml, application/xml",
      "user-agent": "next-note-dev/1.0",
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`arXiv request failed with ${response.status}.`);
  }

  const payload = xmlParser.parse(await response.text()) as ArxivPayload;

  return toArray(payload.feed?.entry);
}

function readArxivCategories(preferredTopics: GeneratedPostTopic[]): string[] {
  const categories =
    preferredTopics.length > 0
      ? preferredTopics.flatMap((topic) => arxivTopicCategories[topic])
      : defaultArxivCategories;

  return Array.from(new Set(categories));
}

function readArxivId(value: string | undefined): string | undefined {
  const id = value?.trim().match(/\/abs\/(.+)$/)?.[1]?.trim();

  return id?.replace(/v\d+$/i, "");
}

function readPdfUrl(entry: ArxivEntry): string | undefined {
  return toArray(entry.link).find(
    (link) => link.title === "pdf" || link.type === "application/pdf",
  )?.href;
}

function readCategories(entry: ArxivEntry): string[] {
  const primaryCategory = entry["arxiv:primary_category"]?.term;
  const categories = toArray(entry.category).flatMap((category) =>
    category.term ? [category.term] : [],
  );

  return Array.from(
    new Set([primaryCategory, ...categories].filter(isPresentString)),
  );
}

function readAuthors(entry: ArxivEntry): string[] {
  return toArray(entry.author).flatMap((author) =>
    cleanText(author.name) ? [cleanText(author.name) as string] : [],
  );
}

function formatAuthors(authors: string[]): string {
  if (authors.length === 0) {
    return "arXiv authors";
  }

  if (authors.length <= 3) {
    return authors.join(", ");
  }

  return `${authors.slice(0, 3).join(", ")} et al.`;
}

function cleanText(value: string | undefined): string | undefined {
  const text = value?.replace(/\s+/g, " ").trim();

  return text || undefined;
}

function toArray<T>(value: T | T[] | undefined): T[] {
  if (!value) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
}

function isPresentString(value: string | undefined): value is string {
  return Boolean(value);
}

type ArxivPayload = {
  feed?: {
    entry?: ArxivEntry | ArxivEntry[];
  };
};

type ArxivEntry = {
  id?: string;
  title?: string;
  summary?: string;
  published?: string;
  updated?: string;
  author?: ArxivAuthor | ArxivAuthor[];
  category?: ArxivCategory | ArxivCategory[];
  "arxiv:primary_category"?: ArxivCategory;
  link?: ArxivLink | ArxivLink[];
};

type ArxivAuthor = {
  name?: string;
};

type ArxivCategory = {
  term?: string;
};

type ArxivLink = {
  href?: string;
  title?: string;
  type?: string;
};
