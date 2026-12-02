import type { Prisma, Release } from "@prisma/client";

export type ReviewSubmissionClaim = {
  release: Pick<Release, "id" | "status" | "reviewNotes" | "reviewedAt" | "reviewedById">;
  claimedAt: Date;
  adminId: string;
};

/** Restore only this approval attempt; a webhook or newer operation may have advanced it. */
export function reviewSubmissionFailureUpdate(claim: ReviewSubmissionClaim, error: string): Prisma.ReleaseUpdateManyArgs {
  const { release, claimedAt, adminId } = claim;
  return {
    where: { id: release.id, status: "submitting_to_labelgrid", permanentlyLocked: false, reviewedAt: claimedAt, reviewedById: adminId },
    data: {
      status: release.status,
      reviewNotes: release.reviewNotes,
      reviewedAt: release.reviewedAt,
      reviewedById: release.reviewedById,
      syncError: error.slice(0, 2000),
    },
  };
}
