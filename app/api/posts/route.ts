import {
  readPostIndex,
  toPublicGeneratedPostIndexItem,
} from "@/lib/generated-post-store";

export const runtime = "nodejs";

export async function GET() {
  const posts = await readPostIndex();

  return Response.json({
    posts: posts.map(toPublicGeneratedPostIndexItem),
  });
}
