import dotenv from "dotenv";
import path from "node:path";
import {
  generatedPostTopics,
  type GeneratedPost,
  type GeneratedPostTopic,
  type PostCommentCitation,
  type PostCommentMessage,
  type SourceCandidate,
} from "./generated-post-types";

type GeneratedCopy = {
  title: string;
  description: string;
  body: string;
  imagePrompt: string;
  imageAlt: string;
  topics: GeneratedPostTopic[];
  tags: string[];
};

type SourceQuality = {
  accepted: boolean;
  category: string;
  confidence: number;
  reason: string;
  matchedPreferredTopics: GeneratedPostTopic[];
};

type GeneratedCommentReply = {
  body: string;
  citations: PostCommentCitation[];
};

const realisticImagePromptGuidance =
  "Documentary photo prompt for an AI image model. Describe one plausible real-world scene that could be photographed with a camera. Use real people, rooms, desks, laptops, phones, papers, lighting, materials, and natural camera framing. Avoid visual metaphors, floating UI, network diagrams, shields, padlocks, glowing icons, collages, split scenes, anime, cartoons, comics, 3D renders, vector art, abstract graphics, text, and logos. If the topic is abstract, show the people or physical environment around the work instead of symbolic graphics.";

const realisticImagePromptConstraint =
  "Single documentary-style photograph only. Real camera perspective, natural lighting, realistic materials, no illustration style. Do not include floating graphics, symbolic shields, network overlays, diagrams, collages, readable text, logos, anime, cartoons, comics, 3D renders, vector art, or abstract graphics.";

let envLoaded = false;

export function getAzureModelNames(): { contentModel: string; imageModel: string } {
  const env = loadAzureEnv();

  return {
    contentModel: env.chatDeployment,
    imageModel: env.imageDeployment,
  };
}

export async function generatePostCopy(
  source: SourceCandidate,
  preferredTopics: GeneratedPostTopic[] = [],
): Promise<GeneratedCopy> {
  const env = loadAzureEnv();
  const response = await fetch(new URL("responses", env.chatEndpoint), {
    method: "POST",
    headers: azureHeaders(env.chatApiKey),
    body: JSON.stringify({
      model: env.chatDeployment,
      instructions:
        "You write reader-ready discovery briefings for a feed. Use only the supplied source facts and source text. Do not invent names, numbers, claims, quotes, or outcomes. Do not reproduce long source passages. If the source is an arXiv paper, the source text is only the abstract: do not imply that you read the full paper, and prefer wording like proposes, explores, reports, or suggests instead of proves.",
      input: JSON.stringify({
        task: "Create a reader-ready feed briefing from this source.",
        preferredTopics,
        preferenceGuidance:
          preferredTopics.length > 0
            ? "When the source fits the preferred topics, emphasize the relevant angle without inventing or distorting facts."
            : undefined,
        outputShape: {
          title: "Feed title, max 80 characters",
          description: "Feed description, max 180 characters",
          body: "Self-contained briefing, 4 to 7 short paragraphs. Explain the main idea, key details available from the source, why it may matter, and any caveats or unknowns.",
          imagePrompt: realisticImagePromptGuidance,
          imageAlt: "Accessible alt text for the generated image",
          topics:
            "One to three topics selected from: AI, Technology, Programming, Security, Startups, Science, Business",
          tags: "Two to five concise source-specific tags, such as LLM agents, database internals, supply chain security, robotics, or climate modeling. Do not repeat the broad topic names.",
        },
        source: buildSourceInput(source, source.type === "arxiv" ? 10000 : 24000),
      }),
      text: {
        format: {
          type: "json_schema",
          name: "generated_post_copy",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              title: { type: "string" },
              description: { type: "string" },
              body: { type: "string" },
              imagePrompt: { type: "string" },
              imageAlt: { type: "string" },
              topics: {
                type: "array",
                items: { type: "string", enum: generatedPostTopics },
                minItems: 1,
                maxItems: 3,
              },
              tags: {
                type: "array",
                items: { type: "string" },
                minItems: 2,
                maxItems: 5,
              },
            },
            required: [
              "title",
              "description",
              "body",
              "imagePrompt",
              "imageAlt",
              "topics",
              "tags",
            ],
          },
        },
      },
      store: false,
    }),
  });

  if (!response.ok) {
    const detail = await readErrorDetail(response);

    throw new Error(
      `Azure OpenAI text generation failed with ${response.status}${detail}.`,
    );
  }

  const payload = (await response.json()) as ResponsesPayload;
  const content = extractResponseText(payload);

  if (!content) {
    throw new Error("Azure OpenAI text generation returned no content.");
  }

  return validateGeneratedCopy(JSON.parse(content));
}

export async function evaluateSourceQuality(
  source: SourceCandidate,
  preferredTopics: GeneratedPostTopic[] = [],
): Promise<SourceQuality> {
  const env = loadAzureEnv();
  const response = await fetch(new URL("responses", env.chatEndpoint), {
    method: "POST",
    headers: azureHeaders(env.chatApiKey),
    body: JSON.stringify({
      model: env.chatDeployment,
      instructions:
        "You are a strict source quality filter for a technology and research reading feed. Accept only sources with enough concrete, informative material to teach a reader something useful inside the app. Reject clickbait, advertisements, job posts, pure product marketing, meme posts, thin metadata, pages that mainly ask the reader to click elsewhere, and sources with too little source text. arXiv abstracts may be accepted when the abstract clearly states the problem, approach, and contribution.",
      input: JSON.stringify({
        task: "Decide whether this source should be turned into a feed post.",
        preferredTopics,
        acceptanceGuidance: [
          "Accept technical news, engineering writeups, research abstracts, policy or business analysis, and substantive product updates.",
          "Reject sources that cannot support a self-contained briefing without speculation.",
          "Be strict when the readable source text is missing or mostly boilerplate.",
          "If preferred topics are provided, identify which of them the source meaningfully matches. Do not reject an otherwise informative source only because it does not match a preference.",
        ],
        source: buildSourceInput(source, 8000),
      }),
      text: {
        format: {
          type: "json_schema",
          name: "source_quality",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              accepted: { type: "boolean" },
              category: { type: "string" },
              confidence: { type: "number" },
              reason: { type: "string" },
              matchedPreferredTopics: {
                type: "array",
                items: { type: "string", enum: generatedPostTopics },
                maxItems: 3,
              },
            },
            required: [
              "accepted",
              "category",
              "confidence",
              "reason",
              "matchedPreferredTopics",
            ],
          },
        },
      },
      store: false,
    }),
  });

  if (!response.ok) {
    const detail = await readErrorDetail(response);

    throw new Error(
      `Azure OpenAI source filtering failed with ${response.status}${detail}.`,
    );
  }

  const payload = (await response.json()) as ResponsesPayload;
  const content = extractResponseText(payload);

  if (!content) {
    throw new Error("Azure OpenAI source filtering returned no content.");
  }

  return validateSourceQuality(JSON.parse(content));
}

export async function generatePostCommentReply(
  post: GeneratedPost,
  messages: PostCommentMessage[],
): Promise<GeneratedCommentReply> {
  const env = loadAzureEnv();
  const response = await fetch(new URL("responses", env.chatEndpoint), {
    method: "POST",
    headers: azureHeaders(env.chatApiKey),
    body: JSON.stringify({
      model: env.chatDeployment,
      instructions:
        "You reply to reader comments on an AI-published technology briefing. Answer from the supplied post context and discussion messages first. Use web search only when the reader asks for outside, newer, or more detailed information that is not available in the post. Do not invent facts, quotes, numbers, or source details. If neither the post nor web results contain enough information to answer, say what can and cannot be determined. Keep replies reader-facing and do not mention models, prompts, storage, tools, or backend implementation.",
      input: JSON.stringify({
        task: "Reply to the latest reader comment using the post context.",
        responseGuidance: [
          "Answer directly and concisely.",
          "Use two to four short paragraphs when useful.",
          "Connect the answer back to the article context.",
          "Search the web only when the thread needs outside or current context.",
          "When web search informs the answer, rely on search-backed facts and keep the cited sources focused.",
          "Do not tell the reader to check the original source for basic details already present in the post.",
        ],
        post: {
          title: post.generated.title,
          description: post.generated.description,
          body: truncateSourceText(post.generated.body, 16000),
          topics: post.generated.topics,
          tags: post.generated.tags,
          sourceLabel: post.source.sourceLabel,
          sourceTitle: post.source.sourceTitle,
          sourceUrl: post.source.primaryUrl,
          secondaryUrl: post.source.secondaryUrl,
        },
        discussion: messages.map((message) => ({
          role: message.role,
          body: truncateSourceText(message.body, 2000),
        })),
      }),
      tools: [{ type: "web_search" }],
      store: false,
    }),
  });

  if (!response.ok) {
    const detail = await readErrorDetail(response);

    throw new Error(
      `Azure OpenAI comment reply failed with ${response.status}${detail}.`,
    );
  }

  const payload = (await response.json()) as ResponsesPayload;
  const output = extractResponseOutput(payload);
  const content = output.text?.trim();

  if (!content) {
    throw new Error("Azure OpenAI comment reply returned no content.");
  }

  return {
    body: content,
    citations: output.citations,
  };
}

function buildSourceInput(source: SourceCandidate, maxTextLength: number) {
  return {
    sourceType: source.type,
    sourceLabel: source.sourceLabel,
    sourceId: source.sourceId,
    primaryUrl: source.primaryUrl,
    secondaryUrl: source.secondaryUrl,
    sourceTitle: source.sourceTitle,
    sourceBy: source.sourceBy,
    publishedAt: source.publishedAt,
    score: source.score,
    comments: source.comments,
    contentKind: source.contentKind,
    contentTitle: source.contentTitle,
    contentDescription: source.contentDescription,
    contentText: truncateSourceText(source.contentText, maxTextLength),
    categories: source.categories ?? [],
  };
}

export async function generatePostImage(imagePrompt: string): Promise<string> {
  const env = loadAzureEnv();
  const url = new URL("/openai/v1/images/generations", env.imageEndpoint);

  url.searchParams.set("api-version", env.imageApiVersion);

  const response = await fetch(url, {
    method: "POST",
    headers: azureHeaders(env.imageApiKey),
    body: JSON.stringify({
      model: env.imageDeployment,
      prompt: imagePrompt,
      size: env.imageSize,
      quality: env.imageQuality,
      n: env.imageCount,
    }),
  });

  if (!response.ok) {
    throw new Error(`Azure OpenAI image generation failed with ${response.status}.`);
  }

  const payload = (await response.json()) as {
    data?: Array<{ b64_json?: string }>;
  };
  const image = payload.data?.[0]?.b64_json;

  if (!image) {
    throw new Error("Azure OpenAI image generation returned no image data.");
  }

  return image;
}

function loadAzureEnv(): {
  chatApiKey: string;
  chatEndpoint: URL;
  chatDeployment: string;
  imageApiKey: string;
  imageEndpoint: URL;
  imageDeployment: string;
  imageApiVersion: string;
  imageSize: string;
  imageQuality: string;
  imageCount: number;
} {
  if (!envLoaded) {
    dotenv.config({
      path: path.join(process.cwd(), ".env"),
      override: true,
    });
    envLoaded = true;
  }

  return {
    chatApiKey: readRequiredEnv("AZURE_OPENAI_API_KEY"),
    chatEndpoint: readRequiredUrl("AZURE_OPENAI_ENDPOINT"),
    chatDeployment: readRequiredEnv("AZURE_OPENAI_CHAT_DEPLOYMENT"),
    imageApiKey: readRequiredEnv("AZURE_IMAGEN_API_KEY"),
    imageEndpoint: readRequiredUrl("AZURE_IMAGEN_OPENAI_ENDPOINT"),
    imageDeployment: readRequiredEnv("AZURE_IMAGEN_DEPLOYMENT_NAME"),
    imageApiVersion: readRequiredEnv("AZURE_IMAGEN_API_VERSION"),
    imageSize: readRequiredEnv("AZURE_IMAGEN_SIZE"),
    imageQuality: readRequiredEnv("AZURE_IMAGEN_QUALITY"),
    imageCount: readRequiredPositiveInteger("AZURE_IMAGEN_COUNT"),
  };
}

function azureHeaders(apiKey: string): HeadersInit {
  return {
    "content-type": "application/json",
    "api-key": apiKey,
  };
}

type ResponsesPayload = {
  output_text?: string;
  output?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      text?: string;
      annotations?: Array<{
        type?: string;
        title?: string;
        url?: string;
      }>;
    }>;
  }>;
};

function extractResponseText(payload: ResponsesPayload): string | undefined {
  return extractResponseOutput(payload).text;
}

function extractResponseOutput(payload: ResponsesPayload): {
  text?: string;
  citations: PostCommentCitation[];
} {
  const content = payload.output?.flatMap((item) => item.content ?? []) ?? [];
  const text =
    payload.output_text ??
    content
      .filter((item) => item.type === "output_text" && item.text)
      .map((item) => item.text)
      .join("\n")
      .trim();

  return {
    text: text || undefined,
    citations: extractUrlCitations(content),
  };
}

function extractUrlCitations(
  content: NonNullable<
    NonNullable<ResponsesPayload["output"]>[number]["content"]
  >,
): PostCommentCitation[] {
  const citations = content.flatMap((item) => item.annotations ?? []);
  const seenUrls = new Set<string>();

  return citations.flatMap((citation) => {
    const url = citation.url?.trim();

    if (citation.type !== "url_citation" || !url || seenUrls.has(url)) {
      return [];
    }

    seenUrls.add(url);

    return [
      {
        title: citation.title?.trim() || url,
        url,
      },
    ];
  });
}

async function readErrorDetail(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as {
      error?: { message?: string };
    };
    const message = payload.error?.message?.trim();

    return message ? `: ${message}` : "";
  } catch {
    return "";
  }
}

function readRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}.`);
  }

  return value;
}

function readRequiredUrl(name: string): URL {
  const value = readRequiredEnv(name);

  return new URL(value.endsWith("/") ? value : `${value}/`);
}

function readRequiredPositiveInteger(name: string): number {
  const value = Number.parseInt(readRequiredEnv(name), 10);

  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`Environment variable ${name} must be a positive integer.`);
  }

  return value;
}

function validateGeneratedCopy(value: unknown): GeneratedCopy {
  if (!isGeneratedCopy(value)) {
    throw new Error("Azure OpenAI returned invalid post JSON.");
  }

  return {
    title: value.title.trim(),
    description: value.description.trim(),
    body: value.body.trim(),
    imagePrompt: `${value.imagePrompt.trim()} ${realisticImagePromptConstraint}`,
    imageAlt: value.imageAlt.trim(),
    topics: value.topics,
    tags: value.tags.map((tag) => tag.trim()),
  };
}

function isGeneratedCopy(value: unknown): value is GeneratedCopy {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as GeneratedCopy).title === "string" &&
    typeof (value as GeneratedCopy).description === "string" &&
    typeof (value as GeneratedCopy).body === "string" &&
    typeof (value as GeneratedCopy).imagePrompt === "string" &&
    typeof (value as GeneratedCopy).imageAlt === "string" &&
    Array.isArray((value as GeneratedCopy).topics) &&
    (value as GeneratedCopy).topics.length >= 1 &&
    (value as GeneratedCopy).topics.length <= 3 &&
    (value as GeneratedCopy).topics.every((topic) =>
      generatedPostTopics.includes(topic),
    ) &&
    Array.isArray((value as GeneratedCopy).tags) &&
    (value as GeneratedCopy).tags.length >= 2 &&
    (value as GeneratedCopy).tags.length <= 5 &&
    (value as GeneratedCopy).tags.every(
      (tag) => typeof tag === "string" && tag.trim().length > 0,
    )
  );
}

function validateSourceQuality(value: unknown): SourceQuality {
  if (!isSourceQuality(value)) {
    throw new Error("Azure OpenAI returned invalid source quality JSON.");
  }

  return {
    accepted: value.accepted,
    category: value.category.trim(),
    confidence: value.confidence,
    reason: value.reason.trim(),
    matchedPreferredTopics: value.matchedPreferredTopics,
  };
}

function isSourceQuality(value: unknown): value is SourceQuality {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as SourceQuality).accepted === "boolean" &&
    typeof (value as SourceQuality).category === "string" &&
    typeof (value as SourceQuality).confidence === "number" &&
    Number.isFinite((value as SourceQuality).confidence) &&
    typeof (value as SourceQuality).reason === "string" &&
    Array.isArray((value as SourceQuality).matchedPreferredTopics) &&
    (value as SourceQuality).matchedPreferredTopics.length <= 3 &&
    (value as SourceQuality).matchedPreferredTopics.every((topic) =>
      generatedPostTopics.includes(topic),
    )
  );
}

function truncateSourceText(
  value: string | undefined,
  maxLength: number,
): string | undefined {
  if (!value || value.length <= maxLength) {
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
