export type RequiredActionDetail = {
  title: string;
  message: string;
  actionUrl?: string;
};

function text(value: unknown): string {
  return typeof value === "string" ? value.replace(/<br\s*\/?\s*>/gi, "\n").replace(/<[^>]*>/g, "").replace(/\*\*/g, "").trim() : "";
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function deliveryData(live: unknown, cached: string | null | undefined) {
  const raw = object(live);
  const current = "data" in raw ? object(raw.data) : raw;
  if (Array.isArray(current.outlets)) return current;
  try { const parsed = object(JSON.parse(cached || "{}")); return "data" in parsed ? object(parsed.data) : parsed; }
  catch { return {}; }
}

function actionUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return;
  try { const url = new URL(value); if (url.protocol === "https:" && !url.username && !url.password) return url.toString(); }
  catch { /* Invalid or relative action URLs cannot be followed safely here. */ }
}

/** Real recorded reasons only; store delays do not imply a user correction. */
export function releaseRequiredActions(input: {
  syncError?: string | null;
  reviewNotes?: string | null;
  issues?: Array<{ resolved?: boolean; title?: string | null; message?: string | null; category?: string | null }>;
  lastSubmissionError?: string | null;
  delivery?: unknown;
  cachedDeliveryJson?: string | null;
  outletNames?: Record<string, string>;
}): RequiredActionDetail[] {
  const details: RequiredActionDetail[] = [], seen = new Set<string>();
  function add(detail: RequiredActionDetail) {
    const key = `${detail.title}\n${detail.message}`.replace(/\s+/g, " ").toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key); details.push(detail);
  }
  const syncError = text(input.syncError);
  if (syncError) add({ title: "Submission issue", message: syncError });
  for (const issue of input.issues ?? []) {
    if (issue.resolved || (!text(issue.title) && !text(issue.message))) continue;
    add({ title: text(issue.title) || text(issue.category) || "Review issue", message: text(issue.message) });
  }
  const data = deliveryData(input.delivery, input.cachedDeliveryJson);
  for (const value of Array.isArray(data.outlets) ? data.outlets : []) {
    const outlet = object(value), code = text(outlet.customer_action_code), url = actionUrl(outlet.action_url);
    // document.json: only customer ownership AND both action fields imply user action.
    const customerAction = outlet.attention_owner === "customer" && code && url;
    if (outlet.state !== "action_needed" && !customerAction) continue;
    const name = text(outlet.outlet), error = text(outlet.error_code);
    add({
      title: `${input.outletNames?.[name] || name || "Store"}: ${customerAction ? "action required" : "delivery needs attention"}`,
      message: [customerAction ? `Required action: ${code.replaceAll("_", " ")}.` : "This store reports a delivery issue for RDISTRO to investigate.", error ? `Reported issue: ${error}` : "", text(outlet.recovery_state) && outlet.recovery_state !== "none" ? `Recovery status: ${text(outlet.recovery_state)}` : ""].filter(Boolean).join("\n"),
      ...(customerAction ? { actionUrl: url } : {}),
    });
  }
  if (!details.length && text(input.lastSubmissionError)) add({ title: "Last recorded submission error", message: text(input.lastSubmissionError) });
  if (text(input.reviewNotes)) add({ title: "Reviewer note", message: text(input.reviewNotes) });
  return details;
}
