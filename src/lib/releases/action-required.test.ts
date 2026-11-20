import assert from "node:assert/strict";
import test from "node:test";
import { releaseRequiredActions } from "./action-required";

test("includes the real sync error, unresolved review details, and reviewer note", () => {
  const result = releaseRequiredActions({
    syncError: "**Audio must be in STEREO**<br>Track: Single",
    issues: [{ title: "Rights", message: "Provide authorization" }, { title: "Old issue", message: "Already resolved", resolved: true }],
    reviewNotes: "Contact support about the affected track.",
  });
  assert.deepEqual(result.map(x => x.message), ["Audio must be in STEREO\nTrack: Single", "Provide authorization", "Contact support about the affected track."]);
});

test("uses recorded failure history when the sync error was lost; does not invent absent details", () => {
  assert.equal(releaseRequiredActions({ lastSubmissionError: "Submission limit reached" })[0].title, "Last recorded submission error");
  assert.deepEqual(releaseRequiredActions({ cachedDeliveryJson: "invalid json" }), []);
  assert.equal(releaseRequiredActions({ syncError: "Current error", lastSubmissionError: "Old error" }).length, 1);
});

test("customer action requires customer ownership, a code, and a safe action URL", () => {
  const outlet = { outlet: "applemusic", state: "action_needed", attention_owner: "customer", customer_action_code: "CONFIRM_ARTIST", action_url: "https://example.com/confirm" };
  const actions = releaseRequiredActions({ delivery: { outlets: [outlet] }, outletNames: { applemusic: "Apple Music" } });
  assert.equal(actions[0].title, "Apple Music: action required");
  assert.equal(actions[0].actionUrl, outlet.action_url);
  for (const override of [{ attention_owner: "labelgrid" }, { action_url: null }, { action_url: "javascript:alert(1)" }, { action_url: "https://user:pass@example.com" }, { customer_action_code: null }]) {
    const [detail] = releaseRequiredActions({ delivery: { outlets: [{ ...outlet, ...override }] } });
    assert.equal(detail.actionUrl, undefined);
    assert.match(detail.title, /delivery needs attention/);
  }
});

test("delivery errors retain affected stores and do not turn provider delays into user corrections", () => {
  const outlets = ["Apple", "Spotify"].map(outlet => ({ outlet, state: "action_needed", attention_owner: "none", error_code: "PROCESSING_ERROR" }));
  const result = releaseRequiredActions({ cachedDeliveryJson: JSON.stringify({ outlets }) });
  assert.equal(result.length, 2);
  assert.match(result[0].message, /PROCESSING_ERROR/);
  assert.match(result[0].message, /RDISTRO to investigate/);
  assert.equal(result[0].actionUrl, undefined);
  assert.deepEqual(releaseRequiredActions({ delivery: { outlets: [] }, cachedDeliveryJson: JSON.stringify({ outlets }) }), []);
  assert.deepEqual(releaseRequiredActions({ delivery: { outlets: [{ ...outlets[0], state: "delivered" }] } }), []);
});

test("deduplicates repeated review details", () => {
  assert.equal(releaseRequiredActions({ issues: [{ title: "Title", message: "Correct title" }, { title: "Title", message: "Correct title" }] }).length, 1);
});
