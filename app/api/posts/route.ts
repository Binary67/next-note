import { readPostIndex } from "@/lib/generated-post-store";

export async function GET() {
  return Response.json({ posts: await readPostIndex() });
}
