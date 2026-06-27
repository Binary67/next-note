import {
  adminSessionCookieName,
  adminSessionMaxAgeSeconds,
  createAdminSessionValue,
  isAdminEnabled,
  verifyAdminToken,
} from "@/lib/admin-auth";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type AdminSessionRequest = {
  token?: unknown;
};

export async function POST(request: Request) {
  if (!isAdminEnabled()) {
    return new NextResponse(null, { status: 404 });
  }

  const token = await readToken(request);

  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: "Invalid admin token." }, { status: 401 });
  }

  const sessionValue = createAdminSessionValue();

  if (!sessionValue) {
    return new NextResponse(null, { status: 404 });
  }

  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(adminSessionCookieName, sessionValue, {
    httpOnly: true,
    maxAge: adminSessionMaxAgeSeconds,
    path: "/admin",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  return response;
}

export async function DELETE() {
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(adminSessionCookieName, "", {
    httpOnly: true,
    maxAge: 0,
    path: "/admin",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  return response;
}

async function readToken(request: Request): Promise<string> {
  try {
    const body = (await request.json()) as AdminSessionRequest;

    return typeof body.token === "string" ? body.token : "";
  } catch {
    return "";
  }
}
