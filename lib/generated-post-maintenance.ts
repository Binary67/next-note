import { generatePost } from "./generated-post-generator";
import {
  cleanupGeneratedPostResidue,
  publishQueuedGeneratedPosts,
  readGeneratedPostMaintenanceState,
  readPostIndex,
  readQueuedPostIndex,
  saveGeneratedPostMaintenanceState,
} from "./generated-post-store";
import {
  generatedPostTopics,
  type GeneratedPostGenerationMode,
  type GeneratedPostIndexItem,
  type GeneratedPostTopic,
} from "./generated-post-types";
import { readGeneratedPostMaintenanceConfig } from "./generated-post-config";
import { readAdjacentGeneratedPostTopics } from "./generated-post-topic-policy";

export type GeneratedPostMaintenanceResult = {
  enabled: boolean;
  generatedCount: number;
  publishedPosts: GeneratedPostIndexItem[];
  queuedCount: number;
  skippedReason?: string;
};

let activeMaintenance: Promise<GeneratedPostMaintenanceResult> | null = null;
let activePublish: Promise<GeneratedPostIndexItem[]> | null = null;

export async function maintainGeneratedPosts(
  preferredTopics: GeneratedPostTopic[] = [],
): Promise<GeneratedPostMaintenanceResult> {
  if (!activeMaintenance) {
    activeMaintenance = runGeneratedPostMaintenance(preferredTopics).finally(() => {
      activeMaintenance = null;
    });
  }

  return activeMaintenance;
}

export async function publishDueGeneratedPosts(): Promise<
  GeneratedPostIndexItem[]
> {
  if (activeMaintenance) {
    return [];
  }

  if (!activePublish) {
    activePublish = runPublishDueGeneratedPosts().finally(() => {
      activePublish = null;
    });
  }

  return activePublish;
}

async function runPublishDueGeneratedPosts(): Promise<
  GeneratedPostIndexItem[]
> {
  const config = readGeneratedPostMaintenanceConfig();

  await cleanupGeneratedPostResidue();

  if (!config.enabled) {
    return [];
  }

  return publishDueQueuedPosts(config.publishIntervalMs, config.publishBatchSize);
}

async function runGeneratedPostMaintenance(
  preferredTopics: GeneratedPostTopic[],
): Promise<GeneratedPostMaintenanceResult> {
  const config = readGeneratedPostMaintenanceConfig();

  if (activePublish) {
    await activePublish;
  }

  if (!config.enabled) {
    await cleanupGeneratedPostResidue();

    return {
      enabled: false,
      generatedCount: 0,
      publishedPosts: [],
      queuedCount: (await readQueuedPostIndex()).length,
      skippedReason: "disabled",
    };
  }

  await cleanupGeneratedPostResidue();

  const publishedPosts = await publishDueQueuedPosts(
    config.publishIntervalMs,
    config.publishBatchSize,
  );
  const queuedPosts = await readQueuedPostIndex();
  const postsToGenerate = Math.min(
    config.generationBatchSize,
    Math.max(config.readyBufferTarget - queuedPosts.length, 0),
  );

  if (postsToGenerate === 0) {
    return {
      enabled: true,
      generatedCount: 0,
      publishedPosts,
      queuedCount: queuedPosts.length,
      skippedReason: "buffer_full",
    };
  }

  const state = await readGeneratedPostMaintenanceState();

  if (!canRunGeneration(state?.lastGenerationRunAt, config.maintenanceCooldownMs)) {
    return {
      enabled: true,
      generatedCount: 0,
      publishedPosts,
      queuedCount: queuedPosts.length,
      skippedReason: "cooldown",
    };
  }

  try {
    for (let index = 0; index < postsToGenerate; index += 1) {
      const generationMode = chooseGenerationMode(
        preferredTopics,
        config.preferredGenerationWeight,
        config.adjacentGenerationWeight,
        config.exploreGenerationWeight,
      );

      await generatePost(readTopicsForMode(generationMode, preferredTopics), {
        publication: "queued",
        generationMode,
      });
    }
  } catch (error) {
    await cleanupGeneratedPostResidue();
    await saveGeneratedPostMaintenanceState({
      lastError:
        error instanceof Error ? error.message : "Unable to generate posts.",
    });
    throw error;
  }

  await cleanupGeneratedPostResidue();
  await saveGeneratedPostMaintenanceState({
    lastGenerationRunAt: new Date().toISOString(),
  });

  const nextPublishedPosts =
    publishedPosts.length > 0
      ? publishedPosts
      : await publishDueQueuedPosts(
          config.publishIntervalMs,
          config.publishBatchSize,
        );

  return {
    enabled: true,
    generatedCount: postsToGenerate,
    publishedPosts: nextPublishedPosts,
    queuedCount: (await readQueuedPostIndex()).length,
  };
}

async function publishDueQueuedPosts(
  publishIntervalMs: number,
  publishBatchSize: number,
): Promise<GeneratedPostIndexItem[]> {
  const queuedPosts = await readQueuedPostIndex();

  if (queuedPosts.length === 0) {
    return [];
  }

  const publishedPosts = await readPostIndex();
  const latestPublishedPost = publishedPosts[0];

  if (
    latestPublishedPost &&
    !isOlderThan(latestPublishedPost.createdAt, publishIntervalMs)
  ) {
    return [];
  }

  return publishQueuedGeneratedPosts(publishBatchSize);
}

function canRunGeneration(
  lastGenerationRunAt: string | undefined,
  cooldownMs: number,
): boolean {
  if (!lastGenerationRunAt || cooldownMs === 0) {
    return true;
  }

  return isOlderThan(lastGenerationRunAt, cooldownMs);
}

function chooseGenerationMode(
  preferredTopics: GeneratedPostTopic[],
  preferredWeight: number,
  adjacentWeight: number,
  exploreWeight: number,
): GeneratedPostGenerationMode {
  if (preferredTopics.length === 0) {
    return "explore";
  }

  const totalWeight = preferredWeight + adjacentWeight + exploreWeight;

  if (totalWeight <= 0) {
    return "explore";
  }

  const roll = Math.random() * totalWeight;

  if (roll < preferredWeight) {
    return "preferred";
  }

  if (roll < preferredWeight + adjacentWeight) {
    return "adjacent";
  }

  return "explore";
}

function readTopicsForMode(
  generationMode: GeneratedPostGenerationMode,
  preferredTopics: GeneratedPostTopic[],
): GeneratedPostTopic[] {
  if (generationMode === "preferred") {
    return preferredTopics;
  }

  if (generationMode === "adjacent") {
    const adjacentTopics = readAdjacentGeneratedPostTopics(preferredTopics);

    return adjacentTopics.length > 0 ? adjacentTopics : [...generatedPostTopics];
  }

  return [];
}

function isOlderThan(date: string, ageMs: number): boolean {
  const time = new Date(date).getTime();

  return Number.isFinite(time) && Date.now() - time >= ageMs;
}
