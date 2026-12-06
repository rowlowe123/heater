import { cookies } from "next/headers";
import { ADMIN_COOKIE } from "./config";
import { hmac, safeEqual } from "./secrets";

const SESSION_HOURS = 12;

/**
 * Minimal single-admin auth: a password from the environment and a signed,
 * expiring cookie. Replace with real accounts when user submissions arrive.
 */
export function checkAdminPassword(password: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  return safeEqual(password, expected);
}

export async function startAdminSession() {
  const expires = Date.now() + SESSION_HOURS * 3600_000;
  (await cookies()).set(ADMIN_COOKIE, `${expires}.${hmac(`admin:${expires}`)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function endAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const value = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!value) return false;
  const [expires, sig] = value.split(".");
  if (!expires || !sig || Number(expires) < Date.now()) return false;
  return safeEqual(sig, hmac(`admin:${expires}`));
}
