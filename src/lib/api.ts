import { cookies } from "next/headers";
import type { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { kindForPath, LOCAL_DATE_HEADER } from "@/lib/activity";
import { db } from "@/lib/db";
import { isValidSession, SESSION_COOKIE } from "@/lib/session";

export function jsonError(status: number, message: string): Response {
  return Response.json({ error: message }, { status });
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

function isNotFound(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2025"
  );
}

/**
 * Wraps a route handler: rejects requests without a valid session (defence
 * in depth on top of src/proxy.ts) and turns thrown errors into JSON.
 */
export function withAuth<C>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!(await isValidSession(token))) {
      return jsonError(401, "Not logged in");
    }
    try {
      const response = await handler(req, ctx);
      if (req.method !== "GET" && response.ok) await recordActivity(req);
      return response;
    } catch (error) {
      if (isNotFound(error)) return jsonError(404, "Not found");
      console.error(error);
      return jsonError(500, "Something went wrong on the server");
    }
  };
}

type Parsed<T> = { ok: true; data: T } | { ok: false; response: Response };

export async function parseBody<S extends z.ZodType>(
  req: Request,
  schema: S,
): Promise<Parsed<z.output<S>>> {
  const raw: unknown = await req.json().catch(() => undefined);
  const result = schema.safeParse(raw);
  if (!result.success) {
    const message = result.error.issues[0]?.message ?? "Invalid request";
    return { ok: false, response: jsonError(400, message) };
  }
  return { ok: true, data: result.data };
}

const DAY_MS = 86_400_000;

/**
 * The day a write happened, by the browser's clock (its header), so late
 * evening counts for the right day. Falls back to UTC if the header is
 * missing or more than a day off.
 */
function activityDate(req: Request): string {
  const local = req.headers.get(LOCAL_DATE_HEADER) ?? "";
  const utcToday = new Date().toISOString().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(local)) {
    const gap = Math.abs(
      new Date(`${local}T00:00:00Z`).getTime() -
        new Date(`${utcToday}T00:00:00Z`).getTime(),
    );
    if (gap <= DAY_MS) return local;
  }
  return utcToday;
}

/** Marks today as active for this kind of write. Never fails the request. */
async function recordActivity(req: Request): Promise<void> {
  const kind = kindForPath(new URL(req.url).pathname);
  if (!kind) return;
  try {
    await db().$executeRaw`
      INSERT INTO activity_days (date, kinds, updated_at)
      VALUES (${activityDate(req)}::date, ${kind}, now())
      ON CONFLICT (date) DO UPDATE
      SET kinds = activity_days.kinds | EXCLUDED.kinds, updated_at = now()`;
  } catch (error) {
    console.error("Couldn't record activity", error);
  }
}
