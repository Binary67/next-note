import type { Dirent } from "node:fs";
import {
  access,
  mkdir,
  readFile,
  readdir,
  rename,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import type {
  ConsumedSourceItem,
  ConsumedSourceItemStatus,
  GeneratedPost,
  GeneratedPostGenerationMode,
  GeneratedPostIndexItem,
  GeneratedPostMaintenanceState,
  PublicGeneratedPostIndexItem,
  PostCommentMessage,
  PostCommentThread,
  QueuedGeneratedPostIndexItem,
} from "./generated-post-types";

const dataDirectory = path.join(process.cwd(), "data", "generated-posts");
const postDirectory = path.join(dataDirectory, "posts");
const commentDirectory = path.join(dataDirectory, "comments");
const indexPath = path.join(dataDirectory, "index.json");
const queuedIndexPath = path.join(dataDirectory, "queue.json");
const maintenanceStatePath = path.join(dataDirectory, "maintenance.json");
const consumedSourceItemsPath = path.join(
  dataDirectory,
  "consumed-source-items.json",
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
  await saveGeneratedPostFile(post);

  const index = await readPostIndex();
  const summary = toGeneratedPostIndexItem(post);
  const nextIndex = [
    summary,
    ...index.filter((item) => item.id !== post.id),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  await mkdir(dataDirectory, { recursive: true });
  await writeJsonAtomic(indexPath, nextIndex);
}

export async function readQueuedPostIndex(): Promise<
  QueuedGeneratedPostIndexItem[]
> {
  const queuedItems = await readJsonFile<QueuedGeneratedPostIndexItem[]>(
    queuedIndexPath,
    [],
  );

  return queuedItems.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
}

export async function saveQueuedGeneratedPost(
  post: GeneratedPost,
  generationMode: GeneratedPostGenerationMode,
): Promise<void> {
  await saveGeneratedPostFile(post);

  const queuedIndex = await readQueuedPostIndex();
  const queuedItem: QueuedGeneratedPostIndexItem = {
    ...toGeneratedPostIndexItem(post),
    queuedAt: new Date().toISOString(),
    generationMode,
  };
  const nextQueuedIndex = [
    ...queuedIndex.filter((item) => item.id !== post.id),
    queuedItem,
  ].sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));

  await mkdir(dataDirectory, { recursive: true });
  await writeJsonAtomic(queuedIndexPath, nextQueuedIndex);
}

export async function publishQueuedGeneratedPosts(
  limit: number,
): Promise<GeneratedPostIndexItem[]> {
  if (limit <= 0) {
    return [];
  }

  const queuedIndex = await readQueuedPostIndex();
  const selectedQueuedItems = queuedIndex.slice(0, limit);
  const selectedIds = new Set(selectedQueuedItems.map((item) => item.id));
  const publishedPosts: GeneratedPostIndexItem[] = [];
  const publishedAt = Date.now();

  for (const [index, queuedItem] of selectedQueuedItems.entries()) {
    const post = await readGeneratedPost(queuedItem.id);

    if (!post) {
      continue;
    }

    const publishedPost: GeneratedPost = {
      ...post,
      meta: {
        ...post.meta,
        createdAt: new Date(publishedAt + index).toISOString(),
      },
    };

    await saveGeneratedPostFile(publishedPost);
    publishedPosts.push(toGeneratedPostIndexItem(publishedPost));
  }

  if (selectedIds.size === 0) {
    return [];
  }

  const publishedIndex = await readPostIndex();
  const nextPublishedIndex = [
    ...publishedPosts,
    ...publishedIndex.filter((item) => !selectedIds.has(item.id)),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const nextQueuedIndex = queuedIndex.filter((item) => !selectedIds.has(item.id));

  await mkdir(dataDirectory, { recursive: true });
  await writeJsonAtomic(indexPath, nextPublishedIndex);
  await writeJsonAtomic(queuedIndexPath, nextQueuedIndex);

  return publishedPosts;
}

export async function cleanupGeneratedPostResidue(): Promise<void> {
  await Promise.all([
    removeTemporaryFiles(dataDirectory),
    removeTemporaryFiles(postDirectory),
    removeTemporaryFiles(commentDirectory),
    removeTemporaryFiles(publicImageDirectory),
  ]);

  const publishedIndex = await readPostIndex();
  const queuedIndex = await readQueuedPostIndex();
  const validPublishedIndex =
    await filterIndexItemsWithCompleteAssets(publishedIndex);
  const publishedIds = new Set(validPublishedIndex.map((item) => item.id));
  const validQueuedIndex = (
    await filterIndexItemsWithCompleteAssets(queuedIndex)
  ).filter((item) => !publishedIds.has(item.id));
  const referencedIds = new Set([
    ...validPublishedIndex.map((item) => item.id),
    ...validQueuedIndex.map((item) => item.id),
  ]);

  await mkdir(dataDirectory, { recursive: true });

  if (!hasSameIds(publishedIndex, validPublishedIndex)) {
    await writeJsonAtomic(indexPath, validPublishedIndex);
  }

  if (!hasSameIds(queuedIndex, validQueuedIndex)) {
    await writeJsonAtomic(queuedIndexPath, validQueuedIndex);
  }

  await Promise.all([
    removeUnreferencedPostFiles(referencedIds),
    removeUnreferencedImageFiles(referencedIds),
  ]);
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

export async function readConsumedSourceItems(): Promise<ConsumedSourceItem[]> {
  const consumedItems = await readJsonFile<ConsumedSourceItem[]>(
    consumedSourceItemsPath,
    [],
  );

  return mergeConsumedSourceItems(consumedItems);
}

export async function markConsumedSourceItem({
  sourceType,
  sourceId,
  sourceUrl,
  status,
}: {
  sourceType: ConsumedSourceItem["sourceType"];
  sourceId: string;
  sourceUrl: string;
  status: ConsumedSourceItemStatus;
}): Promise<void> {
  const consumed = await readConsumedSourceItems();
  const item: ConsumedSourceItem = {
    sourceType,
    sourceId,
    sourceUrl,
    status,
    consumedAt: new Date().toISOString(),
  };
  const nextItems = mergeConsumedSourceItems([
    item,
    ...consumed.filter(
      (current) =>
        current.sourceType !== sourceType || current.sourceId !== sourceId,
    ),
  ]);

  await mkdir(dataDirectory, { recursive: true });
  await writeJsonAtomic(consumedSourceItemsPath, nextItems);
}

export async function readGeneratedPostMaintenanceState(): Promise<
  GeneratedPostMaintenanceState | null
> {
  return readJsonFile<GeneratedPostMaintenanceState | null>(
    maintenanceStatePath,
    null,
  );
}

export async function saveGeneratedPostMaintenanceState(
  state: Omit<GeneratedPostMaintenanceState, "updatedAt">,
): Promise<void> {
  await mkdir(dataDirectory, { recursive: true });
  await writeJsonAtomic(maintenanceStatePath, {
    ...state,
    updatedAt: new Date().toISOString(),
  });
}

export async function saveGeneratedPostImage(
  id: string,
  base64Image: string,
): Promise<string> {
  await mkdir(publicImageDirectory, { recursive: true });

  const imagePath = generatedPostImageDiskPath(id);
  const temporaryPath = temporaryFilePath(imagePath);
  const cleanBase64 = base64Image.replace(/^data:image\/\w+;base64,/, "");

  await writeFile(temporaryPath, Buffer.from(cleanBase64, "base64"));
  await rename(temporaryPath, imagePath);

  return generatedPostImagePublicPath(id);
}

export function toGeneratedPostIndexItem(
  post: GeneratedPost,
): GeneratedPostIndexItem {
  return {
    id: post.id,
    title: post.generated.title,
    description: post.generated.description,
    imagePath: post.generated.imagePath,
    imageAlt: post.generated.imageAlt,
    createdAt: post.meta.createdAt,
    sourceType: post.source.type,
    sourceId: post.source.sourceId,
    sourceLabel: post.source.sourceLabel,
    primaryUrl: post.source.primaryUrl,
    primaryLabel: post.source.primaryLabel,
    secondaryUrl: post.source.secondaryUrl,
    secondaryLabel: post.source.secondaryLabel,
    sourceTitle: post.source.sourceTitle,
    sourceBy: post.source.sourceBy,
    publishedAt: post.source.publishedAt,
    score: post.source.score,
    comments: post.source.comments,
    contentModel: post.meta.contentModel,
    topics: post.generated.topics,
    tags: post.generated.tags,
  };
}

export function toPublicGeneratedPostIndexItem(
  post: GeneratedPostIndexItem,
): PublicGeneratedPostIndexItem {
  return {
    id: post.id,
    title: post.title,
    description: post.description,
    imagePath: post.imagePath,
    imageAlt: post.imageAlt,
    createdAt: post.createdAt,
    sourceType: post.sourceType,
    sourceId: post.sourceId,
    sourceLabel: post.sourceLabel,
    primaryUrl: post.primaryUrl,
    primaryLabel: post.primaryLabel,
    secondaryUrl: post.secondaryUrl,
    secondaryLabel: post.secondaryLabel,
    sourceTitle: post.sourceTitle,
    sourceBy: post.sourceBy,
    publishedAt: post.publishedAt,
    score: post.score,
    comments: post.comments,
    topics: post.topics,
    tags: post.tags,
  };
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

async function saveGeneratedPostFile(post: GeneratedPost): Promise<void> {
  await mkdir(postDirectory, { recursive: true });
  await writeJsonAtomic(postPath(post.id), post);
}

async function filterIndexItemsWithCompleteAssets<
  T extends GeneratedPostIndexItem,
>(items: T[]): Promise<T[]> {
  const filteredItems: T[] = [];

  for (const item of items) {
    if (await hasGeneratedPostAssets(item.id)) {
      filteredItems.push(item);
    }
  }

  return filteredItems;
}

async function hasGeneratedPostAssets(id: string): Promise<boolean> {
  return (
    (await fileExists(postPath(id))) &&
    (await fileExists(generatedPostImageDiskPath(id)))
  );
}

async function removeTemporaryFiles(directory: string): Promise<void> {
  const entries = await readDirectoryEntries(directory);

  await Promise.all(
    entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".tmp"))
      .map((entry) => removeFileIfPresent(path.join(directory, entry.name))),
  );
}

async function removeUnreferencedPostFiles(
  referencedIds: Set<string>,
): Promise<void> {
  const entries = await readDirectoryEntries(postDirectory);

  await Promise.all(
    entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
      .filter((entry) => !referencedIds.has(entry.name.replace(/\.json$/, "")))
      .map((entry) => removeFileIfPresent(path.join(postDirectory, entry.name))),
  );
}

async function removeUnreferencedImageFiles(
  referencedIds: Set<string>,
): Promise<void> {
  const entries = await readDirectoryEntries(publicImageDirectory);

  await Promise.all(
    entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".png"))
      .filter((entry) => !referencedIds.has(entry.name.replace(/\.png$/, "")))
      .map((entry) =>
        removeFileIfPresent(path.join(publicImageDirectory, entry.name)),
      ),
  );
}

async function readDirectoryEntries(
  directory: string,
): Promise<Dirent<string>[]> {
  try {
    return await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (isMissingFileError(error)) {
      return [];
    }

    throw error;
  }
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch (error) {
    if (isMissingFileError(error)) {
      return false;
    }

    throw error;
  }
}

async function removeFileIfPresent(filePath: string): Promise<void> {
  try {
    await unlink(filePath);
  } catch (error) {
    if (!isMissingFileError(error)) {
      throw error;
    }
  }
}

function hasSameIds(
  left: GeneratedPostIndexItem[],
  right: GeneratedPostIndexItem[],
): boolean {
  return (
    left.length === right.length &&
    left.every((item, index) => item.id === right[index]?.id)
  );
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const file = await readFile(filePath, "utf8");

    return JSON.parse(file) as T;
  } catch (error) {
    if (isMissingFileError(error)) {
      return fallback;
    }

    throw error;
  }
}

function mergeConsumedSourceItems(
  items: ConsumedSourceItem[],
): ConsumedSourceItem[] {
  const seenKeys = new Set<string>();
  const sortedItems = [...items].sort((a, b) =>
    b.consumedAt.localeCompare(a.consumedAt),
  );

  return sortedItems.filter((item) => {
    const key = `${item.sourceType}:${item.sourceId}`;

    if (seenKeys.has(key)) {
      return false;
    }

    seenKeys.add(key);
    return true;
  });
}

async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  const temporaryPath = temporaryFilePath(filePath);

  await writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  await rename(temporaryPath, filePath);
}

function temporaryFilePath(filePath: string): string {
  return `${filePath}.${process.pid}.${Date.now()}.tmp`;
}

function isMissingFileError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
      error.code === "ENOENT"
  );
}
