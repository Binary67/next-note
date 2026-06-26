export type GeneratedPostMaintenanceConfig = {
  enabled: boolean;
  readyBufferTarget: number;
  generationBatchSize: number;
  publishIntervalMs: number;
  publishBatchSize: number;
  maintenanceCooldownMs: number;
  preferredGenerationWeight: number;
  adjacentGenerationWeight: number;
  exploreGenerationWeight: number;
};

export function readGeneratedPostMaintenanceConfig(): GeneratedPostMaintenanceConfig {
  return {
    enabled: readBooleanEnv("NEXT_DISPATCH_AUTO_GENERATION_ENABLED", true),
    readyBufferTarget: readIntegerEnv("NEXT_DISPATCH_READY_BUFFER_TARGET", 24),
    generationBatchSize: readIntegerEnv("NEXT_DISPATCH_GENERATION_BATCH_SIZE", 1),
    publishIntervalMs:
      readIntegerEnv("NEXT_DISPATCH_PUBLISH_INTERVAL_MINUTES", 30) * 60000,
    publishBatchSize: readIntegerEnv("NEXT_DISPATCH_PUBLISH_BATCH_SIZE", 1),
    maintenanceCooldownMs:
      readIntegerEnv("NEXT_DISPATCH_MAINTENANCE_COOLDOWN_MINUTES", 10) *
      60000,
    preferredGenerationWeight: readIntegerEnv(
      "NEXT_DISPATCH_PREFERRED_GENERATION_WEIGHT",
      70,
    ),
    adjacentGenerationWeight: readIntegerEnv(
      "NEXT_DISPATCH_ADJACENT_GENERATION_WEIGHT",
      20,
    ),
    exploreGenerationWeight: readIntegerEnv(
      "NEXT_DISPATCH_EXPLORE_GENERATION_WEIGHT",
      10,
    ),
  };
}

function readBooleanEnv(key: string, fallback: boolean): boolean {
  const value = process.env[key]?.trim().toLowerCase();

  if (!value) {
    return fallback;
  }

  return value === "1" || value === "true" || value === "yes";
}

function readIntegerEnv(key: string, fallback: number): number {
  const value = Number.parseInt(process.env[key] ?? "", 10);

  if (!Number.isFinite(value) || value < 0) {
    return fallback;
  }

  return value;
}
