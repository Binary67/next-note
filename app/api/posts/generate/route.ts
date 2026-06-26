import { generateHackerNewsPost } from "@/lib/generated-post-generator";

export const maxDuration = 60;

export async function POST() {
  try {
    const post = await generateHackerNewsPost();

    return Response.json({ post });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to generate post.";

    return Response.json({ error: message }, { status: 500 });
  }
}
