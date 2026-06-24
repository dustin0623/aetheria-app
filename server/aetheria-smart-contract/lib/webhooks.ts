/**
 * Discord / external webhook fan-out. Mirrors
 * `services/smart-contract/lib/webhooks.js`.
 *
 * Existing event handlers already post their own webhooks; this file
 * exists so future WS-only flows have a single place to hang Discord
 * calls.
 */
export interface WebhookPayload {
  channel: "boss" | "market" | "raid" | "quest" | "system";
  title: string;
  description?: string;
  fields?: Record<string, string | number>;
}

export async function notify(payload: WebhookPayload): Promise<void> {
  // TODO Phase E: route by `payload.channel` to the webhook URL from env.
  void payload;
}