import { createHash, createHmac, timingSafeEqual } from "node:crypto";

function appSecret(): string {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 16) throw new Error("APP_SECRET must be set (at least 16 characters)");
  return s;
}

export const hmac = (value: string) => createHmac("sha256", appSecret()).update(value).digest("hex");

/** Salted hash so we can rate-limit by IP without storing raw IPs. */
export const hashIp = (ip: string) => hmac(`ip:${ip}`);

export function safeEqual(a: string, b: string): boolean {
  // Hash first so the comparison is constant-time regardless of input length.
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}
