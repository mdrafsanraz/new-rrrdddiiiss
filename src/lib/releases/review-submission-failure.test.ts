import assert from "node:assert/strict";
import test from "node:test";
import { reviewSubmissionFailureUpdate, type ReviewSubmissionClaim } from "./review-submission-failure";

function claim(status: ReviewSubmissionClaim["release"]["status"]): ReviewSubmissionClaim {
  return {
    release: { id: "release-1", status, reviewNotes: "Original review feedback", reviewedAt: new Date("2026-12-01T10:00:00Z"), reviewedById: "original-reviewer" },
    claimedAt: new Date("2026-12-02T10:00:00Z"), adminId: "admin-1",
  };
}

test("failed submission keeps the release in its original review workflow with original feedback", () => {
  for (const status of ["pending_internal_review", "internal_approved", "internal_changes_required", "labelgrid_changes_required", "on_hold"] as const) {
    const original = claim(status), update = reviewSubmissionFailureUpdate(original, "Weekly release submission limit reached");
    assert.equal(update.data.status, status);
    assert.equal(update.data.reviewNotes, original.release.reviewNotes);
    assert.equal(update.data.reviewedAt, original.release.reviewedAt);
    assert.equal(update.data.reviewedById, original.release.reviewedById);
    assert.equal(update.data.syncError, "Weekly release submission limit reached");
  }
});

test("failure recovery cannot overwrite an advanced, locked, or newer approval operation", () => {
  const original = claim("pending_internal_review"), update = reviewSubmissionFailureUpdate(original, "Submission failed");
  assert.deepEqual(update.where, { id: "release-1", status: "submitting_to_labelgrid", permanentlyLocked: false, reviewedAt: original.claimedAt, reviewedById: original.adminId });
  for (const status of ["labelgrid_preflight", "labelgrid_in_review", "live", "internal_rejected"]) assert.notEqual(update.where?.status, status);
  assert.notEqual(update.where?.reviewedAt, new Date("2026-12-02T11:00:00Z"));
});

test("retains bounded admin error details without using an error release status", () => {
  const update = reviewSubmissionFailureUpdate(claim("pending_internal_review"), "x".repeat(5000));
  assert.equal((update.data.syncError as string).length, 2000);
  assert.equal(update.data.status, "pending_internal_review");
});
