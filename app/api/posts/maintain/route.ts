import { maintainGeneratedPosts } from "@/lib/generated-post-maintenance";
import {
  generatedPostTopics,
  type GeneratedPostTopic,
} from "@/lib/generated-post-types";
import { timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 120;

const maintenanceTokenHeader = "x-maintenance-token";

export async function POST(request: Request) {
  if (!verifyMaintenanceToken(request.headers.get(maintenanceTokenHeader))) {
    return Response.json({ error: "Invalid maintenance token." }, { status: 401 });
  }

  try {
    const result = await maintainGeneratedPosts(await readPreferredTopics(request));

    return Response.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to maintain posts.";

    return Response.json({ error: message }, { status: 500 });
  }
}

function verifyMaintenanceToken(value: string | null): boolean {
  const token = process.env.NEXT_DISPATCH_MAINTENANCE_TOKEN?.trim();

  return Boolean(token && value && safeEqual(value.trim(), token));
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

async function readPreferredTopics(
  request: Request,
): Promise<GeneratedPostTopic[]> {
  try {
    const body = (await request.json()) as { topics?: unknown };

    if (!Array.isArray(body.topics)) {
      return [];
    }

    return body.topics.filter(isGeneratedPostTopic);
  } catch {
    return [];
  }
}

function isGeneratedPostTopic(value: unknown): value is GeneratedPostTopic {
  return (
    typeof value === "string" &&
    (generatedPostTopics as readonly string[]).includes(value)
  );
}
