import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { syncReleaseQualityReport } from "@/lib/labelgrid/quality-report";
import { AUTO_PREFLIGHT_STATUSES } from "@/lib/labelgrid/preflight-auto-confirm";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const authorization = request.headers.get("authorization") || "";
  const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!secret || !supplied || Buffer.byteLength(secret) !== Buffer.byteLength(supplied)
    || !timingSafeEqual(Buffer.from(secret), Buffer.from(supplied))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Catch up completed reports, and retry failed confirmations without tight polling.
  const due = await prisma.release.findMany({
    where: {
      status: { in: [...AUTO_PREFLIGHT_STATUSES] }, labelgridId: { not: null },
      permanentlyLocked: false, manualTakenDown: false,
      user: { suspended: false, terminated: false },
      qcEnabled: true, qcStatus: { in: ["passed", "warning"] },
      qcStale: false, qcChecksInProgress: false,
      OR: [{ qcFetchedAt: null }, { qcFetchedAt: { lt: new Date(Date.now() - 120_000) } }],
    }, orderBy: { qcFetchedAt: "asc" }, take: 3, select: { id: true },
  });
  let confirmed = 0;
  for (const release of due) {
    const result = await syncReleaseQualityReport(release.id);
    if (result.autoConfirmation?.confirmed) confirmed++;
  }
  return NextResponse.json({ processed: due.length, confirmed });
}
