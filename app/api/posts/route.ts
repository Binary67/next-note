import { readPostIndex } from "@/lib/generated-post-store";
import { publishDueGeneratedPosts } from "@/lib/generated-post-maintenance";

export const runtime = "nodejs";

export async function GET() {
  await publishDueGeneratedPosts();

  return Response.json({ posts: await readPostIndex() });
}
