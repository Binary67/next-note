import { readPostIndex } from "@/lib/generated-post-store";

export const runtime = "nodejs";

export async function GET() {
  return Response.json({ posts: await readPostIndex() });
}
