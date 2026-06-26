import dotenv from "dotenv";
import path from "node:path";
import type { ArticlePreview, HackerNewsStory } from "./hacker-news";

type GeneratedCopy = {
  title: string;
  description: string;
  body: string;
  imagePrompt: string;
  imageAlt: string;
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
): Promise<GeneratedCopy> {
  const env = loadAzureEnv();
  const response = await fetch(new URL("responses", env.chatEndpoint), {
    method: "POST",
    headers: azureHeaders(env.chatApiKey),
    body: JSON.stringify({
      model: env.chatDeployment,
      instructions:
        "You write concise, factual technology news posts. Use only the supplied source facts. Do not invent names, numbers, claims, quotes, or outcomes. If the source is thin, explain only what is known and why it may matter.",
      input: JSON.stringify({
        task: "Rewrite this Hacker News story into an informative social post.",
        outputShape: {
          title: "Feed title, max 80 characters",
          description: "Feed description, max 180 characters",
          body: "Full detail post, 3 short paragraphs",
          imagePrompt:
            "Editorial image prompt for an AI image model, no text or logos",
          imageAlt: "Accessible alt text for the generated image",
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
            },
            required: [
              "title",
              "description",
              "body",
              "imagePrompt",
              "imageAlt",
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

export async function generatePostImage(imagePrompt: string): Promise<string> {
  const env = loadAzureEnv();
  const url = new URL("/openai/v1/images/generations", env.imageEndpoint);

  url.searchParams.set("api-version", "preview");

  const response = await fetch(url, {
    method: "POST",
    headers: azureHeaders(env.imageApiKey),
    body: JSON.stringify({
      model: env.imageDeployment,
      prompt: imagePrompt,
      size: "1024x1024",
      quality: "high",
      n: 1,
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
    typeof (value as GeneratedCopy).imageAlt === "string"
  );
}
