/** Catch up already-completed Preflight reports and retry transient confirmation failures. */
const secret = process.env.CRON_SECRET?.trim();
if (!secret) throw Error("CRON_SECRET is required for the Preflight worker");
const origin = `http://127.0.0.1:${process.env.PORT || "3000"}`;
for (;;) {
  try {
    const response = await fetch(`${origin}/api/cron/preflight`, {
      method: "POST", headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(300_000),
    });
    const result = await response.json();
    if (!response.ok) console.error("[preflight-worker] request failed", response.status);
    else if (result.processed) console.log(`[preflight-worker] checked ${result.processed}; confirmed ${result.confirmed}`);
  } catch (error) { console.error("[preflight-worker]", error instanceof Error ? error.message : "Poll failed"); }
  await new Promise(resolve => setTimeout(resolve, 60_000));
}
