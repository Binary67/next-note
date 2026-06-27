import "dotenv/config";
import { spawn } from "node:child_process";
import path from "node:path";

const maintenanceUrl = "http://localhost:3000/api/posts/maintain";
const maintenanceIntervalMs = 60_000;
const retryIntervalMs = 5_000;
const initialDelayMs = 8_000;
const maintenanceTokenHeader = "x-maintenance-token";
const maintenanceToken = process.env.NEXT_DISPATCH_MAINTENANCE_TOKEN?.trim();
const nextBinary = path.join(
  process.cwd(),
  "node_modules",
  ".bin",
  process.platform === "win32" ? "next.cmd" : "next",
);

let timer = null;
let stopping = false;
let loggedServerWait = false;
let loggedMissingToken = false;

const nextDev = spawn(nextBinary, ["dev"], {
  env: process.env,
  stdio: "inherit",
});

scheduleMaintenance(initialDelayMs);

nextDev.on("exit", (code, signal) => {
  stopping = true;
  clearMaintenanceTimer();
  process.exit(code ?? signalExitCode(signal));
});

process.on("SIGINT", () => stop("SIGINT"));
process.on("SIGTERM", () => stop("SIGTERM"));

function stop(signal) {
  if (stopping) {
    return;
  }

  stopping = true;
  clearMaintenanceTimer();
  nextDev.kill(signal);

  const timeout = setTimeout(() => {
    process.exit(signalExitCode(signal));
  }, 5000);
  timeout.unref();
}

function scheduleMaintenance(delayMs) {
  clearMaintenanceTimer();

  if (stopping) {
    return;
  }

  timer = setTimeout(() => {
    void runMaintenance();
  }, delayMs);
}

function clearMaintenanceTimer() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
}

async function runMaintenance() {
  if (stopping) {
    return;
  }

  if (!maintenanceToken) {
    if (!loggedMissingToken) {
      console.warn(
        "[queue] NEXT_DISPATCH_MAINTENANCE_TOKEN is not set; maintenance is skipped.",
      );
      loggedMissingToken = true;
    }

    scheduleMaintenance(maintenanceIntervalMs);
    return;
  }

  try {
    const response = await fetch(maintenanceUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        [maintenanceTokenHeader]: maintenanceToken,
      },
      body: JSON.stringify({ topics: [] }),
    });

    if (!response.ok) {
      console.warn(
        `[queue] maintenance failed with ${response.status}: ${truncate(
          await response.text(),
        )}`,
      );
      scheduleMaintenance(maintenanceIntervalMs);
      return;
    }

    loggedServerWait = false;
    logMaintenanceResult(await response.json());
    scheduleMaintenance(maintenanceIntervalMs);
  } catch {
    if (!loggedServerWait) {
      console.log("[queue] waiting for Next dev server before maintenance starts.");
      loggedServerWait = true;
    }

    scheduleMaintenance(retryIntervalMs);
  }
}

function logMaintenanceResult(payload) {
  if (!isRecord(payload)) {
    console.log("[queue] maintenance completed.");
    return;
  }

  const generatedCount =
    typeof payload.generatedCount === "number" ? payload.generatedCount : 0;
  const queuedCount =
    typeof payload.queuedCount === "number" ? payload.queuedCount : null;
  const publishedCount = Array.isArray(payload.publishedPosts)
    ? payload.publishedPosts.length
    : 0;
  const skippedReason =
    typeof payload.skippedReason === "string" ? payload.skippedReason : null;
  const parts = [`generated ${generatedCount}`];

  if (publishedCount > 0) {
    parts.push(`published ${publishedCount}`);
  }

  if (queuedCount !== null) {
    parts.push(`queued ${queuedCount}`);
  }

  if (skippedReason) {
    parts.push(`skipped ${skippedReason}`);
  }

  console.log(`[queue] maintenance: ${parts.join(", ")}.`);
}

function isRecord(value) {
  return typeof value === "object" && value !== null;
}

function truncate(value) {
  return value.replace(/\s+/g, " ").trim().slice(0, 200) || "No response body";
}

function signalExitCode(signal) {
  if (signal === "SIGINT") {
    return 130;
  }

  if (signal === "SIGTERM") {
    return 143;
  }

  return 1;
}
