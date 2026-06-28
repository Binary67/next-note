import { isUserProfileInteractionKey } from "@/lib/user-preference-profile";
import { saveLearnedPostInteraction } from "@/lib/user-preference-store";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    postId?: unknown;
    key?: unknown;
    active?: unknown;
  } | null;

  if (
    !body ||
    typeof body.postId !== "string" ||
    !isUserProfileInteractionKey(body.key) ||
    typeof body.active !== "boolean"
  ) {
    return Response.json({ error: "Invalid interaction." }, { status: 400 });
  }

  const profile = await saveLearnedPostInteraction({
    postId: body.postId,
    key: body.key,
    active: body.active,
  });

  if (!profile) {
    return Response.json({ error: "Post not found." }, { status: 404 });
  }

  return Response.json({ profile });
}
