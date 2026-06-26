import dotenv from "dotenv";
import path from "node:path";
import {
  generatedPostTopics,
  type GeneratedPostTopic,
} from "./generated-post-types";
import type { ArticlePreview, HackerNewsStory } from "./hacker-news";

type GeneratedCopy = {
  title: string;
  description: string;
  body: string;
  imagePrompt: string;
  imageAlt: string;
  topics: GeneratedPostTopic[];
};

type SourceQuality = {
  accepted: boolean;
  category: string;
  confidence: number;
  reason: string;
  matchedPreferredTopics: GeneratedPostTopic[];
};

let envLoaded = false;

export function getAzureModelNames(): { contentModel: string; imageModel: string } {
  const env = loadAzureEnv();

  return {
    contentModel: env.chatDeployment,
    imageModel: env.imageDeployment,
  };
}

export async function generatePostCopy(
  story: HackerNewsStory,
  articlePreview: ArticlePreview,
  preferredTopics: GeneratedPostTopic[] = [],
): Promise<GeneratedCopy> {
  const env = loadAzureEnv();
  const response = await fetch(new URL("responses", env.chatEndpoint), {
    method: "POST",
    headers: azureHeaders(env.chatApiKey),
    body: JSON.stringify({
      model: env.chatDeployment,
      instructions:
        "You write self-contained technology briefings for a feed. Use only the supplied source facts and article text. Do not invent names, numbers, claims, quotes, or outcomes. Do not tell readers to open the source for details. Summarize and explain the important information without reproducing long source passages.",
      input: JSON.stringify({
        task: "Create a comprehensive, reader-ready briefing from this Hacker News source.",
        preferredTopics,
        preferenceGuidance:
          preferredTopics.length > 0
            ? "When the source fits the preferred topics, emphasize the relevant angle without inventing or distorting facts."
            : undefined,
        outputShape: {
          title: "Feed title, max 80 characters",
          description: "Feed description, max 180 characters",
          body: "Self-contained briefing, 5 to 7 short paragraphs. Explain what happened, key details, why it matters, and any caveats or unknowns.",
          imagePrompt:
            "Editorial image prompt for an AI image model, no text or logos",
          imageAlt: "Accessible alt text for the generated image",
          topics:
            "One to three topics selected from: AI, Technology, Programming, Security, Startups, Science, Business",
        },
        source: {
          hackerNewsTitle: story.title,
          hackerNewsUrl: `https://news.ycombinator.com/item?id=${story.id}`,
          sourceUrl: story.url,
          submittedBy: story.by,
          score: story.score ?? 0,
          comments: story.descendants ?? 0,
          articleTitle: articlePreview.title,
          articleDescription: articlePreview.description,
          articleText: truncateSourceText(articlePreview.text, 24000),
          hackerNewsText: story.text,
        },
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
            },
            required: [
              "title",
              "description",
              "body",
              "imagePrompt",
              "imageAlt",
              "topics",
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
  story: HackerNewsStory,
  articlePreview: ArticlePreview,
  preferredTopics: GeneratedPostTopic[] = [],
): Promise<SourceQuality> {
  const env = loadAzureEnv();
  const response = await fetch(new URL("responses", env.chatEndpoint), {
    method: "POST",
    headers: azureHeaders(env.chatApiKey),
    body: JSON.stringify({
      model: env.chatDeployment,
      instructions:
        "You are a strict source quality filter for a technology reading feed. Accept only sources with enough concrete, informative material to teach a reader something useful inside the app. Reject clickbait, advertisements, job posts, pure product marketing, meme posts, thin metadata, pages that mainly ask the reader to click elsewhere, and sources with too little readable article text.",
      input: JSON.stringify({
        task: "Decide whether this Hacker News source should be turned into a comprehensive feed post.",
        preferredTopics,
        acceptanceGuidance: [
          "Accept technical news, engineering writeups, research, policy or business analysis, and substantive product updates.",
          "Reject sources that cannot support a self-contained briefing without speculation.",
          "Be strict when the readable article text is missing or mostly boilerplate.",
          "If preferred topics are provided, identify which of them the source meaningfully matches. Do not reject an otherwise informative source only because it does not match a preference.",
        ],
        source: {
          hackerNewsTitle: story.title,
          hackerNewsUrl: `https://news.ycombinator.com/item?id=${story.id}`,
          sourceUrl: story.url,
          submittedBy: story.by,
          score: story.score ?? 0,
          comments: story.descendants ?? 0,
          articleTitle: articlePreview.title,
          articleDescription: articlePreview.description,
          articleText: truncateSourceText(articlePreview.text, 8000),
          hackerNewsText: story.text,
        },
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
    }>;
  }>;
};

function extractResponseText(payload: ResponsesPayload): string | undefined {
  if (payload.output_text) {
    return payload.output_text;
  }

  return payload.output
    ?.flatMap((item) => item.content ?? [])
    .find((content) => content.type === "output_text" && content.text)
    ?.text;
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
    imagePrompt: value.imagePrompt.trim(),
    imageAlt: value.imageAlt.trim(),
    topics: value.topics,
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
