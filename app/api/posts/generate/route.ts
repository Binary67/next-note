import { generateHackerNewsPost } from "@/lib/generated-post-generator";
import {
  generatedPostTopics,
  type GeneratedPostTopic,
} from "@/lib/generated-post-types";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const post = await generateHackerNewsPost(await readPreferredTopics(request));

    return Response.json({ post });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to generate post.";

    return Response.json({ error: message }, { status: 500 });
  }
}

async function readPreferredTopics(
  request: Request,
): Promise<GeneratedPostTopic[]> {
  try {
    const body = (await request.json()) as { topics?: unknown };

    if (!Array.isArray(body.topics)) {
      return [];
    }

    return body.topics.filter(isGeneratedPostTopic);
  } catch {
    return [];
  }
}

function isGeneratedPostTopic(value: unknown): value is GeneratedPostTopic {
  return (
    typeof value === "string" &&
    (generatedPostTopics as readonly string[]).includes(value)
  );
}
