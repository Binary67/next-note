import {
  mkdir,
  readFile,
  rename,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { readPostIndex } from "./generated-post-store";
import {
  addPreferenceCommentSignal,
  buildLearnedPreferenceProfile,
  createEmptyPreferenceProfile,
  updatePreferenceInteraction,
} from "./user-preference-profile";
import type {
  LearnedPreferenceProfile,
  LearnedPreferenceState,
  UserProfileInteractionKey,
} from "./user-preference-types";

const dataDirectory = path.join(process.cwd(), "data");
const preferencePath = path.join(dataDirectory, "learned-user-preferences.json");

export async function readLearnedPreferenceProfile(): Promise<LearnedPreferenceProfile> {
  const posts = await readPostIndex();

  return buildLearnedPreferenceProfile(posts, await readLearnedPreferenceState());
}

export async function saveLearnedPostInteraction({
  postId,
  key,
  active,
}: {
  postId: string;
  key: UserProfileInteractionKey;
  active: boolean;
}): Promise<LearnedPreferenceProfile | null> {
  if (!(await hasGeneratedPost(postId))) {
    return null;
  }

  const state = updatePreferenceInteraction(
    await readLearnedPreferenceState(),
    postId,
    key,
    active,
    new Date().toISOString(),
  );

  await writeLearnedPreferenceState(state);

  return readLearnedPreferenceProfile();
}

export async function recordLearnedPostCommentSignal(
  postId: string,
): Promise<void> {
  if (!(await hasGeneratedPost(postId))) {
    return;
  }

  await writeLearnedPreferenceState(
    addPreferenceCommentSignal(
      await readLearnedPreferenceState(),
      postId,
      new Date().toISOString(),
    ),
  );
}

export async function resetLearnedPreferenceProfile(): Promise<LearnedPreferenceProfile> {
  await writeLearnedPreferenceState({ interactions: {} });

  return createEmptyPreferenceProfile();
}

async function readLearnedPreferenceState(): Promise<LearnedPreferenceState> {
  try {
    const file = await readFile(preferencePath, "utf8");
    const state = JSON.parse(file) as LearnedPreferenceState;

    if (state && typeof state === "object" && state.interactions) {
      return {
        interactions: state.interactions,
        updatedAt: state.updatedAt,
      };
    }
  } catch (error) {
    if (!isMissingFileError(error)) {
      throw error;
    }
  }

  return { interactions: {} };
}

async function writeLearnedPreferenceState(
  state: LearnedPreferenceState,
): Promise<void> {
  await mkdir(dataDirectory, { recursive: true });
  await writeJsonAtomic(preferencePath, state);
}

async function hasGeneratedPost(postId: string): Promise<boolean> {
  const posts = await readPostIndex();

  return posts.some((post) => post.id === postId);
}

async function writeJsonAtomic(filePath: string, value: unknown): Promise<void> {
  const temporaryPath = `${filePath}.${randomUUID()}.tmp`;

  await writeFile(temporaryPath, `${JSON.stringify(value, null, 2)}\n`);

  try {
    await rename(temporaryPath, filePath);
  } catch (error) {
    await unlink(temporaryPath).catch(() => {});
    throw error;
  }
}

function isMissingFileError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}
