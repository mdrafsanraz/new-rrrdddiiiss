import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/admin";
import { submitLabelGridDraftForReview } from "@/lib/labelgrid/sync-submit";
import { prisma } from "@/lib/db";
import { reconcileLabelGridReleaseStatus } from "@/lib/labelgrid/status-sync";
import { syncReleaseQualityReport } from "@/lib/labelgrid/quality-report";
import { logReleaseActivity } from "@/lib/releases/activity";
import { writeAuditLog } from "@/lib/admin/audit";
import {
  canAdminDecide,
  normalizeReleaseStatus,
} from "@/lib/releases/status";
import { reviewSubmissionFailureUpdate, type ReviewSubmissionClaim } from "@/lib/releases/review-submission-failure";

const schema = z.object({
  notes: z.string().max(2000).optional(),
});

type Params = { params: Promise<{ id: string }> };

/**
 * Admin approve → submit the EXISTING LabelGrid sandbox draft for LabelGrid review
 * (POST /releases/{id}/distribute). Idempotent: already in LG review → no-op success.
 */
export async function POST(request: Request, { params }: Params) {
  const gate = await requireAdminApi();
  if ("error" in gate) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const { id } = await params;
  let claim: ReviewSubmissionClaim | null = null;
  let providerAccepted = false;

  try {
    const body = schema.parse(await request.json().catch(() => ({})));

    const release = await prisma.release.findUnique({
      where: { id },
      include: { tracks: { orderBy: { trackNumber: "asc" } }, artist: true },
    });
    if (!release) {
      return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }
    if (release.permanentlyLocked) {
      return NextResponse.json(
        { error: "This release is permanently rejected and locked." },
        { status: 400 }
      );
    }

    const normalized = normalizeReleaseStatus(release.status);

    // Idempotent: already past distribute.
    if (
      normalized === "labelgrid_in_review" ||
      normalized === "labelgrid_preflight" ||
      normalized === "labelgrid_approved" ||
      normalized === "delivering" ||
      normalized === "live"
    ) {
      return NextResponse.json({
        release,
        labelgrid: {
          submittedForReview: normalized !== "labelgrid_preflight",
          preflightHold: normalized === "labelgrid_preflight",
          releaseId: release.labelgridId
            ? Number(release.labelgridId)
            : undefined,
          idempotent: true,
        },
      });
    }

    if (!canAdminDecide(release.status, release.permanentlyLocked)) {
      return NextResponse.json(
        { error: `Cannot approve release in status "${release.status}"` },
        { status: 400 }
      );
    }

    // Cover art and audio already live on LabelGrid — uploaded straight
    // there as the user worked through the wizard. Readiness is verified
    // inside submitLabelGridDraftForReview via getLabelGridMediaStatus.

    const now = new Date();
    claim = { release, claimedAt: now, adminId: gate.admin.id };

    // Claim the transition under a status guard (double-click safe).
    const claimed = await prisma.release.updateMany({
      where: {
        id,
        permanentlyLocked: false,
        status: {
          in: [
            "pending_internal_review",
            "submitted",
            "in_review",
            "sync_error",
            "error",
            "internal_approved",
            "on_hold",
          ],
        },
      },
      data: {
        status: "submitting_to_labelgrid",
        reviewedAt: now,
        reviewedById: gate.admin.id,
        reviewNotes: body.notes?.trim() || release.reviewNotes,
        syncError: null,
      },
    });

    if (claimed.count === 0) {
      const fresh = await prisma.release.findUnique({ where: { id } });
      return NextResponse.json({
        release: fresh,
        labelgrid: { submittedForReview: true, idempotent: true },
      });
    }

    await logReleaseActivity({
      releaseId: id,
      type: "internal_approved",
      title: "Approved by RDISTRO",
      description: body.notes?.trim() || null,
      actorUserId: gate.admin.id,
    });

    const forSync = await prisma.release.findUnique({
      where: { id },
      include: { tracks: { orderBy: { trackNumber: "asc" } }, artist: true },
    });
    if (!forSync) {
      return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }

    await logReleaseActivity({
      releaseId: id,
      type: "submitting_labelgrid",
      title: "Sending to LabelGrid for processing",
      actorUserId: gate.admin.id,
    });

    const result = await submitLabelGridDraftForReview({
      release: forSync,
      artwork: null,
      audios: [],
    });

    if (!result.ok) {
      await prisma.release.updateMany(reviewSubmissionFailureUpdate(claim, result.error));
      claim = null;
      await logReleaseActivity({
        releaseId: id,
        type: "sync_error",
        title: "Distribution submit failed",
        description: result.error.slice(0, 500),
        actorUserId: gate.admin.id,
      });
      return NextResponse.json(
        { error: result.error, labelgrid: { submittedForReview: false } },
        { status: 502 }
      );
    }
    providerAccepted = true;

    let fresh = await prisma.release.update({
      where: { id },
      data: {
        status: "submitting_to_labelgrid",
        labelgridId: String(result.releaseId),
        syncError: null,
      },
      include: { tracks: true, artist: true, user: true },
    });

    // Distribute may enter a Preflight hold. Never assume it entered review.
    try {
      await reconcileLabelGridReleaseStatus(id, { deep: false });
      await syncReleaseQualityReport(id);
    } catch (error) { console.error("[admin/approve] submitted; status refresh failed", id, error); }
    fresh = await prisma.release.findUniqueOrThrow({ where: { id }, include: { tracks: true, artist: true, user: true } });
    const preflightHold = fresh.labelgridReviewStatus === "pending_customer_review";

    await logReleaseActivity({
      releaseId: id,
      type: "submitting_labelgrid",
      title: preflightHold ? "Awaiting Preflight QC review" : "Sent to LabelGrid",
      actorUserId: gate.admin.id,
      metadata: { labelgridReleaseId: result.releaseId },
    });

    await writeAuditLog({
      actorUserId: gate.admin.id,
      action: "release_approved",
      targetType: "release",
      targetId: id,
      summary: `Approved ${forSync.title} → ${preflightHold ? "Preflight QC hold" : "LabelGrid"}`,
      metadata: { labelgridReleaseId: result.releaseId },
    });

    return NextResponse.json({
      release: fresh,
      labelgrid: {
        submittedForReview: fresh.status === "labelgrid_in_review",
        preflightHold,
        releaseId: result.releaseId,
        trackIds: result.trackIds,
      },
    });
  } catch (error) {
    if (claim && !providerAccepted) {
      try {
        await prisma.release.updateMany(reviewSubmissionFailureUpdate(claim, error instanceof Error ? error.message : "Review submission failed"));
      } catch (restoreError) { console.error("[admin/approve] could not restore review status", id, restoreError); }
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }
    console.error("[admin/releases/approve]", error);
    return NextResponse.json({ error: "Approve failed" }, { status: 500 });
  }
}
