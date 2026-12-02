import { createHash } from "node:crypto";
import { qcConfirmationError } from "./qc-state";
import type { QcReportSnapshot } from "./quality-report";

export const AUTO_PREFLIGHT_STATUSES = ["internal_approved", "submitting_to_labelgrid", "labelgrid_preflight", "labelgrid_in_review"] as const;
export type AutomaticConfirmation = { confirmed: boolean; error?: string; followUpError?: string };
type Release = { labelgridId: string | null; status: string; permanentlyLocked: boolean; manualTakenDown: boolean; user: { suspended: boolean; terminated: boolean } };

function eligibleRelease(release: Release | null): release is Release & { labelgridId: string } {
  return Boolean(release?.labelgridId && !release.permanentlyLocked && !release.manualTakenDown
    && !release.user.suspended && !release.user.terminated
    && AUTO_PREFLIGHT_STATUSES.some(status => status === release.status));
}

export function canAutoConfirmPreflight(report: QcReportSnapshot): boolean {
  return ["passed", "warning"].includes(report.status) && !qcConfirmationError(report)
    && Number.isFinite(Date.parse(report.generatedAt!))
    && (!report.reviewStatus || report.reviewStatus === "pending_customer_review")
    && !report.issues.some(issue => issue.isBlocking);
}

export async function automaticallyConfirmPreflight(deps: {
  withLock: (work: () => Promise<AutomaticConfirmation>) => Promise<{ ok: true; result: AutomaticConfirmation } | { ok: false }>;
  loadRelease: () => Promise<Release | null>;
  loadReport: () => Promise<{ ok: boolean; report?: QcReportSnapshot; error?: string }>;
  confirm: (providerId: string, idempotencyKey: string) => Promise<unknown>;
  onConfirmed: (report: QcReportSnapshot, receipt: unknown) => Promise<void>;
}): Promise<AutomaticConfirmation> {
  try {
    const locked = await deps.withLock(async () => {
      const release = await deps.loadRelease();
      if (!eligibleRelease(release)) return { confirmed: false };
      // Recheck inside the same lock used by edits and manual confirmation.
      const fresh = await deps.loadReport();
      if (!fresh.ok || !fresh.report) return { confirmed: false, error: fresh.error || "Could not fetch a fresh QC report." };
      if (!canAutoConfirmPreflight(fresh.report)) return { confirmed: false };
      const current = await deps.loadRelease();
      if (!eligibleRelease(current) || current.labelgridId !== release.labelgridId) return { confirmed: false };
      const key = "preflight-" + createHash("sha256").update(`${release.labelgridId}:${fresh.report.generatedAt}`).digest("hex");
      const receipt = await deps.confirm(release.labelgridId, key);
      // Confirmation succeeded; follow-up failures must not imply a failed submit.
      try { await deps.onConfirmed(fresh.report, receipt); }
      catch (error) { return { confirmed: true, followUpError: error instanceof Error ? error.message : "Confirmation follow-up failed." }; }
      return { confirmed: true };
    });
    return locked.ok ? locked.result : { confirmed: false };
  } catch (error) { return { confirmed: false, error: error instanceof Error ? error.message : "Automatic Preflight confirmation failed." }; }
}
