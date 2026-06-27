import { readGeneratedPostMaintenanceConfig } from "./generated-post-config";
import {
  readGeneratedPostMaintenanceState,
  readPostIndex,
  readQueuedPostIndex,
} from "./generated-post-store";
import type { GeneratedPostTopic } from "./generated-post-types";

export type AdminQueueStatusTone =
  | "neutral"
  | "success"
  | "warning"
  | "danger";

export type AdminQueueSnapshot = {
  generatedAt: string;
  status: {
    label: string;
    tone: AdminQueueStatusTone;
    detail: string;
  };
  nextPublishAt: string | null;
  queuedCount: number;
  publishedCount: number;
  readyBufferTarget: number;
  publishIntervalMinutes: number;
  publishBatchSize: number;
  lastPublishedAt: string | null;
  lastGenerationRunAt: string | null;
  lastError: string | null;
  queue: AdminQueuedPost[];
};

export type AdminQueuedPost = {
  id: string;
  title: string;
  sourceTitle: string;
  sourceLabel: string;
  primaryUrl: string;
  queuedAt: string;
  scheduledPublishAt: string | null;
  topics: GeneratedPostTopic[];
  tags: string[];
};

export async function readAdminQueueSnapshot(): Promise<AdminQueueSnapshot> {
  const [queuedPosts, publishedPosts, maintenanceState] = await Promise.all([
    readQueuedPostIndex(),
    readPostIndex(),
    readGeneratedPostMaintenanceState(),
  ]);
  const config = readGeneratedPostMaintenanceConfig();
  const generatedAt = new Date();
  const latestPublishedPost = publishedPosts[0];
  const nextPublishAt = getNextPublishAt({
    enabled: config.enabled,
    latestPublishedAt: latestPublishedPost?.createdAt,
    now: generatedAt,
    publishBatchSize: config.publishBatchSize,
    publishIntervalMs: config.publishIntervalMs,
    queuedCount: queuedPosts.length,
  });

  return {
    generatedAt: generatedAt.toISOString(),
    status: getQueueStatus({
      enabled: config.enabled,
      lastError: maintenanceState?.lastError,
      nextPublishAt,
      now: generatedAt,
      publishBatchSize: config.publishBatchSize,
      queuedCount: queuedPosts.length,
    }),
    nextPublishAt: nextPublishAt?.toISOString() ?? null,
    queuedCount: queuedPosts.length,
    publishedCount: publishedPosts.length,
    readyBufferTarget: config.readyBufferTarget,
    publishIntervalMinutes: Math.round(config.publishIntervalMs / 60000),
    publishBatchSize: config.publishBatchSize,
    lastPublishedAt: latestPublishedPost?.createdAt ?? null,
    lastGenerationRunAt: maintenanceState?.lastGenerationRunAt ?? null,
    lastError: maintenanceState?.lastError ?? null,
    queue: queuedPosts.map((post, index) => ({
      id: post.id,
      title: post.title,
      sourceTitle: post.sourceTitle,
      sourceLabel: post.sourceLabel,
      primaryUrl: post.primaryUrl,
      queuedAt: post.queuedAt,
      scheduledPublishAt: getScheduledPublishAt({
        index,
        nextPublishAt,
        publishBatchSize: config.publishBatchSize,
        publishIntervalMs: config.publishIntervalMs,
      })?.toISOString() ?? null,
      topics: post.topics,
      tags: post.tags,
    })),
  };
}

function getNextPublishAt({
  enabled,
  latestPublishedAt,
  now,
  publishBatchSize,
  publishIntervalMs,
  queuedCount,
}: {
  enabled: boolean;
  latestPublishedAt: string | undefined;
  now: Date;
  publishBatchSize: number;
  publishIntervalMs: number;
  queuedCount: number;
}): Date | null {
  if (!enabled || queuedCount === 0 || publishBatchSize <= 0) {
    return null;
  }

  if (!latestPublishedAt) {
    return now;
  }

  const latestPublishedTime = new Date(latestPublishedAt).getTime();

  if (!Number.isFinite(latestPublishedTime)) {
    return now;
  }

  return new Date(Math.max(latestPublishedTime + publishIntervalMs, now.getTime()));
}

function getScheduledPublishAt({
  index,
  nextPublishAt,
  publishBatchSize,
  publishIntervalMs,
}: {
  index: number;
  nextPublishAt: Date | null;
  publishBatchSize: number;
  publishIntervalMs: number;
}): Date | null {
  if (!nextPublishAt || publishBatchSize <= 0) {
    return null;
  }

  const batchIndex = Math.floor(index / publishBatchSize);

  return new Date(nextPublishAt.getTime() + batchIndex * publishIntervalMs);
}

function getQueueStatus({
  enabled,
  lastError,
  nextPublishAt,
  now,
  publishBatchSize,
  queuedCount,
}: {
  enabled: boolean;
  lastError: string | undefined;
  nextPublishAt: Date | null;
  now: Date;
  publishBatchSize: number;
  queuedCount: number;
}): AdminQueueSnapshot["status"] {
  if (!enabled) {
    return {
      label: "Disabled",
      tone: "neutral",
      detail: "Automatic generation is disabled.",
    };
  }

  if (lastError) {
    return {
      label: "Error",
      tone: "danger",
      detail: "The last maintenance run failed.",
    };
  }

  if (queuedCount === 0) {
    return {
      label: "Idle",
      tone: "neutral",
      detail: "No posts are waiting to publish.",
    };
  }

  if (publishBatchSize <= 0) {
    return {
      label: "Paused",
      tone: "warning",
      detail: "Publishing is paused because the batch size is 0.",
    };
  }

  if (nextPublishAt && nextPublishAt.getTime() <= now.getTime()) {
    return {
      label: "Ready",
      tone: "success",
      detail: "The next queued post can publish now.",
    };
  }

  return {
    label: "Scheduled",
    tone: "success",
    detail: "The queue has posts waiting for the next publish window.",
  };
}
