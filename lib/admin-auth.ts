import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const adminSessionCookieName = "next_dispatch_admin";
export const adminSessionMaxAgeSeconds = 60 * 60 * 12;

const sessionMessage = "next-dispatch-admin-session";

export function isAdminEnabled(): boolean {
  return readAdminToken() !== null;
}

export async function hasAdminSession(): Promise<boolean> {
  const token = readAdminToken();

  if (!token) {
    return false;
  }

  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(adminSessionCookieName)?.value;

  return isValidAdminSessionValue(cookieValue, token);
}

export function verifyAdminToken(value: string): boolean {
  const token = readAdminToken();

  return token !== null && safeEqual(value.trim(), token);
}

export function createAdminSessionValue(): string | null {
  const token = readAdminToken();

  if (!token) {
    return null;
  }

  return createSessionValue(token);
}

function readAdminToken(): string | null {
  const token = process.env.ADMIN_TOKEN?.trim();

  return token ? token : null;
}

function isValidAdminSessionValue(
  value: string | undefined,
  token: string,
): boolean {
  return typeof value === "string" && safeEqual(value, createSessionValue(token));
}

function createSessionValue(token: string): string {
  return createHmac("sha256", token).update(sessionMessage).digest("hex");
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}
