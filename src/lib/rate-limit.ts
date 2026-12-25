import { prisma } from "./prisma"

// Fixed-window rate limiter backed by Postgres, so limits hold across
// serverless invocations and multiple app instances.

/**
 * Returns true if the call identified by `key` is allowed,
 * false if the limit has been exceeded for the current window.
 * Fails open on database errors so an outage never locks users out.
 */
export async function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<boolean> {
  const now = new Date()
  const windowStart = new Date(now.getTime() - windowMs)

  try {
    // Occasionally purge stale windows so the table stays small
    if (Math.random() < 0.05) {
      await prisma.rateLimit.deleteMany({
        where: { windowStart: { lt: windowStart } },
      })
    }

    const existing = await prisma.rateLimit.findUnique({ where: { key } })

    if (!existing || existing.windowStart < windowStart) {
      await prisma.rateLimit.upsert({
        where: { key },
        create: { key, count: 1, windowStart: now },
        update: { count: 1, windowStart: now },
      })
      return true
    }

    if (existing.count >= limit) return false

    await prisma.rateLimit.update({
      where: { key },
      data: { count: { increment: 1 } },
    })
    return true
  } catch {
    return true
  }
}

/** Extracts the client IP from proxy headers, falling back to "unknown". */
export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for")
  if (fwd) return fwd.split(",")[0].trim()
  return req.headers.get("x-real-ip") ?? "unknown"
}
