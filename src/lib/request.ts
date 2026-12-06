import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { VOTER_COOKIE } from "./config";
import { hashIp } from "./secrets";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Anonymous voter identity: a random id in an httpOnly cookie. Must be called from a
 * Route Handler or Server Function (it may set a cookie).
 */
export async function getOrCreateVoterId(): Promise<string> {
  const store = await cookies();
  const existing = store.get(VOTER_COOKIE)?.value;
  if (existing && UUID_RE.test(existing)) return existing;

  const id = randomUUID();
  store.set(VOTER_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return id;
}

export async function getVoterId(): Promise<string | null> {
  const value = (await cookies()).get(VOTER_COOKIE)?.value;
  return value && UUID_RE.test(value) ? value : null;
}

export async function getIpHash(): Promise<string | null> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip");
  return ip ? hashIp(ip) : null;
}
