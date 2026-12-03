import assert from "node:assert/strict";
import { test } from "node:test";
import { notifyReleaseReviewAction, notifyReleaseStatusChanged } from "./index";

test("temporary pause suppresses only In Review emails and can be reversed", async (t) => {
  const originalKey = process.env.RESEND_API_KEY;
  const originalFlag = process.env.RELEASE_IN_REVIEW_EMAILS_ENABLED;
  process.env.RESEND_API_KEY = "re_test_no_network";
  delete process.env.RELEASE_IN_REVIEW_EMAILS_ENABLED;
  const messages: string[] = [];
  t.mock.method(globalThis, "fetch", async (_url: unknown, init?: RequestInit) => {
    messages.push(String(init?.body));
    return new Response(JSON.stringify({ id: "test-email" }), {
      headers: { "content-type": "application/json" },
    });
  });
  const input = {
    to: "artist@example.com", name: "Artist", releaseId: "release-test",
    releaseTitle: "Test release", statusDescription: "Test status update",
  };
  try {
    await notifyReleaseStatusChanged({ ...input, statusLabel: "In Review" });
    assert.equal(messages.length, 0);
    process.env.RELEASE_IN_REVIEW_EMAILS_ENABLED = "false";
    await notifyReleaseStatusChanged({ ...input, statusLabel: "In Review" });
    assert.equal(messages.length, 0);

    await notifyReleaseStatusChanged({ ...input, statusLabel: "Changes Required" });
    await notifyReleaseReviewAction({
      to: input.to, releaseTitle: input.releaseTitle,
      releaseUrl: "https://rdistro.net/dashboard/releases/release-test",
      kind: "changes_required", message: "Please correct the credits.",
    });
    await notifyReleaseStatusChanged({ ...input, statusLabel: "Live" });
    assert.equal(messages.length, 3);
    assert.match(messages[0], /Changes Required/);
    assert.match(messages[1], /Please correct the credits/);
    assert.match(messages[2], /Live/);

    process.env.RELEASE_IN_REVIEW_EMAILS_ENABLED = "true";
    await notifyReleaseStatusChanged({ ...input, statusLabel: "In Review" });
    assert.equal(messages.length, 4);
    assert.match(messages[3], /In Review/);
  } finally {
    if (originalKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalKey;
    if (originalFlag === undefined) delete process.env.RELEASE_IN_REVIEW_EMAILS_ENABLED;
    else process.env.RELEASE_IN_REVIEW_EMAILS_ENABLED = originalFlag;
  }
});
