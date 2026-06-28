import {
  readLearnedPreferenceProfile,
  resetLearnedPreferenceProfile,
} from "@/lib/user-preference-store";

export const runtime = "nodejs";

export async function GET() {
  return Response.json({
    profile: await readLearnedPreferenceProfile(),
  });
}

export async function DELETE() {
  return Response.json({
    profile: await resetLearnedPreferenceProfile(),
  });
}
