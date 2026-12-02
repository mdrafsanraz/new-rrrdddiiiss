import assert from "node:assert/strict";
import test from "node:test";
import { automaticallyConfirmPreflight, canAutoConfirmPreflight } from "./preflight-auto-confirm";
import type { QcIssue, QcReportSnapshot } from "./quality-report";

const ready: QcReportSnapshot = {
  enabled: true, status: "passed", stale: false, checksInProgress: false, hold: true,
  generatedAt: "2026-12-02T10:00:00Z", reviewStatus: "pending_customer_review",
  profile: null, issues: [], raw: {},
};
function fixture(report = ready) {
  const state = { confirmations: [] as string[], finalized: 0, report, release: {
    labelgridId: "42", status: "labelgrid_preflight", permanentlyLocked: false, manualTakenDown: false,
    user: { suspended: false, terminated: false },
  } };
  const deps: Parameters<typeof automaticallyConfirmPreflight>[0] = {
    withLock: async work => ({ ok: true, result: await work() }),
    loadRelease: async () => state.release,
    loadReport: async () => ({ ok: true, report: state.report }),
    confirm: async (_id, key) => { state.confirmations.push(key); return { review_status: "to_review" }; },
    onConfirmed: async () => { state.finalized++; },
  };
  return { state, deps };
}

test("automatically confirms both passed reports and nonblocking warnings", async () => {
  for (const report of [ready, { ...ready, status: "warning", issues: [{ isBlocking: false } as QcIssue] }]) {
    const { state, deps } = fixture(report);
    assert.equal((await automaticallyConfirmPreflight(deps)).confirmed, true);
    assert.equal(state.confirmations.length, 1);
    assert.equal(state.finalized, 1);
  }
});

test("fresh-report eligibility blocks stale, pending, disabled, missing, and blocking reports", async () => {
  for (const override of [
    { stale: true }, { checksInProgress: true }, { enabled: false }, { hold: false }, { generatedAt: null },
    { generatedAt: "invalid" }, { status: "review_required" }, { reviewStatus: "draft" },
    { issues: [{ isBlocking: true } as QcIssue] },
  ]) {
    const report = { ...ready, ...override }, { state, deps } = fixture(report);
    assert.equal(canAutoConfirmPreflight(report), false);
    assert.equal((await automaticallyConfirmPreflight(deps)).confirmed, false);
    assert.equal(state.confirmations.length, 0);
  }
});

test("does not bypass internal approval, local holds, takedowns, locks, or banned accounts", async () => {
  for (const override of [
    { status: "pending_internal_review" }, { status: "on_hold" }, { status: "internal_rejected" },
    { status: "draft" }, { status: "live" }, { status: "internal_changes_required" },
    { permanentlyLocked: true }, { manualTakenDown: true },
    { user: { suspended: true, terminated: false } }, { user: { suspended: false, terminated: true } },
  ]) {
    const { state, deps } = fixture(); Object.assign(state.release, override);
    assert.equal((await automaticallyConfirmPreflight(deps)).confirmed, false);
    assert.equal(state.confirmations.length, 0);
  }
});

test("rechecks the report under lock and ignores duplicate completed events", async () => {
  const { state, deps } = fixture();
  state.report = { ...ready, stale: true };
  assert.equal((await automaticallyConfirmPreflight(deps)).confirmed, false);
  state.report = ready;
  deps.onConfirmed = async () => { state.report = { ...ready, hold: false, status: "not_held" }; };
  assert.equal((await automaticallyConfirmPreflight(deps)).confirmed, true);
  assert.equal((await automaticallyConfirmPreflight(deps)).confirmed, false);
  assert.equal(state.confirmations.length, 1);
});

test("concurrent confirmations use one release lock", async () => {
  const { state, deps } = fixture(); let held = false;
  deps.withLock = async work => {
    if (held) return { ok: false };
    held = true;
    try { return { ok: true, result: await work() }; } finally { held = false; }
  };
  const results = await Promise.all([automaticallyConfirmPreflight(deps), automaticallyConfirmPreflight(deps)]);
  assert.equal(results.filter(x => x.confirmed).length, 1);
  assert.equal(state.confirmations.length, 1);
});

test("provider failure is retryable using the same analysis idempotency key", async () => {
  const { state, deps } = fixture();
  const confirm = deps.confirm; let fail = true;
  deps.confirm = async (id, key) => { await confirm(id, key); if (fail) { fail = false; throw Error("Connection timeout"); } };
  assert.equal((await automaticallyConfirmPreflight(deps)).error, "Connection timeout");
  assert.equal(state.finalized, 0);
  assert.equal((await automaticallyConfirmPreflight(deps)).confirmed, true);
  assert.equal(state.confirmations[0], state.confirmations[1]);
});

test("a follow-up failure does not turn accepted confirmation into failed submission", async () => {
  const { state, deps } = fixture(); deps.onConfirmed = async () => { throw Error("Database unavailable"); };
  const result = await automaticallyConfirmPreflight(deps);
  assert.equal(result.confirmed, true);
  assert.equal(result.followUpError, "Database unavailable");
  assert.equal(result.error, undefined);
  assert.equal(state.confirmations.length, 1);
});

test("missing mapping or a failed fresh-report read cannot trigger confirmation", async () => {
  const { state, deps } = fixture();
  deps.loadRelease = async () => null;
  assert.equal((await automaticallyConfirmPreflight(deps)).confirmed, false);
  deps.loadRelease = async () => state.release;
  deps.loadReport = async () => ({ ok: false, error: "Report unavailable" });
  assert.equal((await automaticallyConfirmPreflight(deps)).error, "Report unavailable");
  assert.equal(state.confirmations.length, 0);
});

test("a hold applied while the fresh report loads prevents automatic submission", async () => {
  const { state, deps } = fixture();
  deps.loadReport = async () => { state.release.status = "on_hold"; return { ok: true, report: ready }; };
  assert.equal((await automaticallyConfirmPreflight(deps)).confirmed, false);
  assert.equal(state.confirmations.length, 0);
});
