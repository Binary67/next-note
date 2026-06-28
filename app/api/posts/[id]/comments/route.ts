import { generatePostCommentReply } from "@/lib/azure-openai";
import {
  readGeneratedPost,
  readPostCommentThreads,
  savePostCommentThread,
} from "@/lib/generated-post-store";
import { recordLearnedPostCommentSignal } from "@/lib/user-preference-store";
import type {
  PostCommentMessage,
  PostCommentThread,
} from "@/lib/generated-post-types";
import { randomUUID } from "node:crypto";

export const maxDuration = 60;

type CommentsRouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  _request: Request,
  context: CommentsRouteContext,
) {
  const { id } = await context.params;
  const post = await readGeneratedPost(id);

  if (!post) {
    return Response.json({ error: "Post not found." }, { status: 404 });
  }

  return Response.json({ threads: await readPostCommentThreads(id) });
}

export async function POST(
  request: Request,
  context: CommentsRouteContext,
) {
  try {
    const { id } = await context.params;
    const post = await readGeneratedPost(id);

    if (!post) {
      return Response.json({ error: "Post not found." }, { status: 404 });
    }

    const comment = await readCommentBody(request);

    if (!comment) {
      return Response.json({ error: "Comment is required." }, { status: 400 });
    }

    if (comment.length > 1200) {
      return Response.json(
        { error: "Comment must be 1200 characters or fewer." },
        { status: 400 },
      );
    }

    const createdAt = new Date().toISOString();
    const userMessage: PostCommentMessage = {
      id: randomUUID(),
      role: "user",
      body: comment,
      createdAt,
    };
    const assistantReply = await generatePostCommentReply(post, [userMessage]);
    const thread: PostCommentThread = {
      id: randomUUID(),
      postId: id,
      createdAt,
      messages: [
        userMessage,
        {
          id: randomUUID(),
          role: "assistant",
          body: assistantReply.body,
          createdAt: new Date().toISOString(),
          citations: assistantReply.citations,
        },
      ],
    };

    await savePostCommentThread(thread);
    await recordLearnedPostCommentSignal(id);

    return Response.json({ thread }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to add comment.";

    return Response.json({ error: message }, { status: 500 });
  }
}

async function readCommentBody(request: Request): Promise<string | null> {
  try {
    const body = (await request.json()) as { body?: unknown };

    if (typeof body.body !== "string") {
      return null;
    }

    return body.body.trim();
  } catch {
    return null;
  }
}
