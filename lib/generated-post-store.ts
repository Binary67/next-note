import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  ConsumedHackerNewsItem,
  ConsumedHackerNewsItemStatus,
  GeneratedPost,
  GeneratedPostIndexItem,
  PostCommentMessage,
  PostCommentThread,
} from "./generated-post-types";

const dataDirectory = path.join(process.cwd(), "data", "generated-posts");
const postDirectory = path.join(dataDirectory, "posts");
const commentDirectory = path.join(dataDirectory, "comments");
const indexPath = path.join(dataDirectory, "index.json");
const consumedHackerNewsItemsPath = path.join(
  dataDirectory,
  "consumed-hn-items.json",
);
const publicImageDirectory = path.join(process.cwd(), "public", "generated-posts");

export async function readPostIndex(): Promise<GeneratedPostIndexItem[]> {
  try {
    const file = await readFile(indexPath, "utf8");
    const items = JSON.parse(file) as GeneratedPostIndexItem[];

    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    if (isMissingFileError(error)) {
      return [];
    }

    throw error;
  }
}

export async function readGeneratedPost(
  id: string,
): Promise<GeneratedPost | null> {
  try {
    const file = await readFile(postPath(id), "utf8");

    return JSON.parse(file) as GeneratedPost;
  } catch (error) {
    if (isMissingFileError(error)) {
      return null;
    }

    throw error;
  }
}

export async function saveGeneratedPost(post: GeneratedPost): Promise<void> {
  await mkdir(postDirectory, { recursive: true });
  await writeJsonAtomic(postPath(post.id), post);

  const index = await readPostIndex();
  const summary = toIndexItem(post);
  const nextIndex = [
    summary,
    ...index.filter((item) => item.id !== post.id),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  await mkdir(dataDirectory, { recursive: true });
  await writeJsonAtomic(indexPath, nextIndex);
}

export async function readPostCommentThreads(
  postId: string,
): Promise<PostCommentThread[]> {
  try {
    const file = await readFile(commentPath(postId), "utf8");
    const threads = JSON.parse(file) as PostCommentThread[];

    return sortCommentThreads(threads);
  } catch (error) {
    if (isMissingFileError(error)) {
      return [];
    }

    throw error;
  }
}

export async function savePostCommentThread(
  thread: PostCommentThread,
): Promise<void> {
  await mkdir(commentDirectory, { recursive: true });

  const threads = await readPostCommentThreads(thread.postId);
  const nextThreads = sortCommentThreads([
    thread,
    ...threads.filter((item) => item.id !== thread.id),
  ]);

  await writeJsonAtomic(commentPath(thread.postId), nextThreads);
}

export async function appendPostCommentThreadMessages({
  postId,
  threadId,
  messages,
}: {
  postId: string;
  threadId: string;
  messages: PostCommentMessage[];
}): Promise<PostCommentThread | null> {
  const threads = await readPostCommentThreads(postId);
  const thread = threads.find((item) => item.id === threadId);

  if (!thread) {
    return null;
  }

  const nextThread: PostCommentThread = {
    ...thread,
    messages: [...thread.messages, ...messages],
  };
  const nextThreads = sortCommentThreads([
    nextThread,
    ...threads.filter((item) => item.id !== threadId),
  ]);

  await mkdir(commentDirectory, { recursive: true });
  await writeJsonAtomic(commentPath(postId), nextThreads);

  return sortCommentThreads([nextThread])[0];
}

export async function readConsumedHackerNewsItems(): Promise<
  ConsumedHackerNewsItem[]
> {
  try {
    const file = await readFile(consumedHackerNewsItemsPath, "utf8");

    return JSON.parse(file) as ConsumedHackerNewsItem[];
  } catch (error) {
    if (isMissingFileError(error)) {
      return [];
    }

    throw error;
  }
}

export async function markConsumedHackerNewsItem({
  hnItemId,
  sourceUrl,
  status,
}: {
  hnItemId: number;
  sourceUrl: string;
  status: ConsumedHackerNewsItemStatus;
}): Promise<void> {
  const consumed = await readConsumedHackerNewsItems();
  const item: ConsumedHackerNewsItem = {
    hnItemId,
    sourceUrl,
    status,
    consumedAt: new Date().toISOString(),
  };
  const nextItems = [
    item,
    ...consumed.filter((current) => current.hnItemId !== hnItemId),
  ].sort((a, b) => b.consumedAt.localeCompare(a.consumedAt));

  await mkdir(dataDirectory, { recursive: true });
  await writeJsonAtomic(consumedHackerNewsItemsPath, nextItems);
}

export async function saveGeneratedPostImage(
  id: string,
  base64Image: string,
): Promise<string> {
  await mkdir(publicImageDirectory, { recursive: true });

  const imagePath = generatedPostImageDiskPath(id);
  const cleanBase64 = base64Image.replace(/^data:image\/\w+;base64,/, "");

  await writeFile(imagePath, Buffer.from(cleanBase64, "base64"));

  return generatedPostImagePublicPath(id);
}

export function generatedPostImagePublicPath(id: string): string {
  return `/generated-posts/${id}.png`;
}

function generatedPostImageDiskPath(id: string): string {
  return path.join(publicImageDirectory, `${id}.png`);
}

function postPath(id: string): string {
  return path.join(postDirectory, `${id}.json`);
}

function commentPath(postId: string): string {
  return path.join(commentDirectory, `${postId}.json`);
}

function sortCommentThreads(
  threads: PostCommentThread[],
): PostCommentThread[] {
  return threads
    .map((thread) => ({
      ...thread,
      messages: [...thread.messages].sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt),
      ),
    }))
    .sort((a, b) =>
      getThreadActivityAt(b).localeCompare(getThreadActivityAt(a)),
    );
}

function getThreadActivityAt(thread: PostCommentThread): string {
  const lastMessage = thread.messages[thread.messages.length - 1];

  return lastMessage?.createdAt ?? thread.createdAt;
}

function toIndexItem(post: GeneratedPost): GeneratedPostIndexItem {
  return {
    id: post.id,
    title: post.generated.title,
    description: post.generated.description,
    imagePath: post.generated.imagePath,
    imageAlt: post.generated.imageAlt,
    createdAt: post.meta.createdAt,
    sourceType: post.source.type,
    hnItemId: post.source.hnItemId,
    hnUrl: post.source.hnUrl,
    sourceUrl: post.source.sourceUrl,
    sourceScore: post.source.sourceScore,
    sourceComments: post.source.sourceComments,
    contentModel: post.meta.contentModel,
    topics: post.generated.topics,
  };
}

async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  const temporaryPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;

  await writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  await rename(temporaryPath, filePath);
}

function isMissingFileError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}
