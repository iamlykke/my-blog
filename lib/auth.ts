import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "admin_session";
export const STATE_COOKIE = "admin_oauth_state";
export const SESSION_TTL = 60 * 60 * 24 * 30; // 30 days

/** Locally (`next dev`) the admin works without login and writes to files. */
export const isLocal = () => process.env.NODE_ENV === "development";

const secret = () => {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set (32+ chars)");
  return s;
};

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function allowedIds(): string[] {
  return (process.env.ADMIN_GITHUB_ID ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

export function createSessionValue(githubId: string) {
  const payload = Buffer.from(JSON.stringify({ id: githubId, exp: Date.now() + SESSION_TTL * 1000 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function verifySessionValue(value: string | undefined): string | null {
  if (!value) return null;
  const [payload, sig] = value.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const { id, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof exp !== "number" || exp < Date.now()) return null;
    return allowedIds().includes(String(id)) ? String(id) : null;
  } catch {
    return null;
  }
}

/** True when the current request may use the admin. */
export async function isAuthorized(): Promise<boolean> {
  if (isLocal()) return true;
  const store = await cookies();
  return verifySessionValue(store.get(SESSION_COOKIE)?.value) !== null;
}

export const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: !isLocal(),
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});
