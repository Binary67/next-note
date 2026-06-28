import { generatePostCommentReply } from "@/lib/azure-openai";
import {
  appendPostCommentThreadMessages,
  readGeneratedPost,
  readPostCommentThreads,
} from "@/lib/generated-post-store";
import { recordLearnedPostCommentSignal } from "@/lib/user-preference-store";
import type { PostCommentMessage } from "@/lib/generated-post-types";
import { randomUUID } from "node:crypto";

export const maxDuration = 60;

type ThreadMessagesRouteContext = {
  params: Promise<{ id: string; threadId: string }>;
};

export async function POST(
  request: Request,
  context: ThreadMessagesRouteContext,
) {
  try {
    const { id, threadId } = await context.params;
    const post = await readGeneratedPost(id);

    if (!post) {
      return Response.json({ error: "Post not found." }, { status: 404 });
    }

    const threads = await readPostCommentThreads(id);
    const thread = threads.find((item) => item.id === threadId);

    if (!thread) {
      return Response.json({ error: "Thread not found." }, { status: 404 });
    }

    const comment = await readCommentBody(request);

    if (!comment) {
      return Response.json({ error: "Reply is required." }, { status: 400 });
    }

    if (comment.length > 1200) {
      return Response.json(
        { error: "Reply must be 1200 characters or fewer." },
        { status: 400 },
      );
    }

    const userMessage: PostCommentMessage = {
      id: randomUUID(),
      role: "user",
      body: comment,
      createdAt: new Date().toISOString(),
    };
    const assistantReply = await generatePostCommentReply(post, [
      ...thread.messages,
      userMessage,
    ]);
    const nextThread = await appendPostCommentThreadMessages({
      postId: id,
      threadId,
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
    });

    if (!nextThread) {
      return Response.json({ error: "Thread not found." }, { status: 404 });
    }

    await recordLearnedPostCommentSignal(id);

    return Response.json({ thread: nextThread });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to add reply.";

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
