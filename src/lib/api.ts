import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";

export function apiError(status: number, error: string, code?: string): NextResponse {
  return NextResponse.json({ error, ...(code ? { code } : {}) }, { status });
}

export function apiOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

type AuthResult = { userId: string; ok: true } | { ok: false; response: NextResponse };

/**
 * Resolve the authenticated user from the server-side session and verify that the
 * cloud database is available. Never trust user ids sent by the browser.
 */
export async function requireUser(): Promise<AuthResult> {
  const session = await auth().catch(() => null);
  if (!session?.user) return { ok: false, response: apiError(401, "You must sign in to continue.", "UNAUTHENTICATED") };
  if (!isDbConfigured()) return { ok: false, response: apiError(503, "Cloud storage is not configured on this server.", "DB_NOT_CONFIGURED") };
  const userId = session.user.id;
  if (!userId || !/^[a-f0-9]{24}$/i.test(userId)) {
    return { ok: false, response: apiError(401, "Your session has expired. Sign in again to use cloud features.", "SESSION_EXPIRED") };
  }
  return { ok: true, userId };
}

export async function parseJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

interface Bucket {
  count: number;
  reset: number;
}

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

/** Simple in-process sliding-window limiter. Good enough for a single Node server / serverless warm instance. */
export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  if (now - lastSweep > 60_000) {
    lastSweep = now;
    for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k);
  }
  let b = buckets.get(key);
  if (!b || b.reset < now) {
    b = { count: 0, reset: now + windowMs };
    buckets.set(key, b);
  }
  b.count++;
  if (b.count > limit) return { ok: false, retryAfter: Math.ceil((b.reset - now) / 1000) };
  return { ok: true, retryAfter: 0 };
}

export function rateLimited(key: string, limit: number, windowMs: number): NextResponse | null {
  const r = rateLimit(key, limit, windowMs);
  if (r.ok) return null;
  const res = apiError(429, "Too many requests. Try again shortly.", "RATE_LIMITED");
  res.headers.set("Retry-After", String(r.retryAfter));
  return res;
}

export function isMongoDuplicate(err: unknown): boolean {
  return !!err && typeof err === "object" && "code" in err && (err as { code: number }).code === 11000;
}

export function logError(scope: string, err: unknown): void {
  // Log only the message, never request bodies or secrets.
  console.error(`[${scope}]`, err instanceof Error ? err.message : "Unknown error");
}
