/**
 * Server-Function Event Dispatcher.
 *
 * Every server function ends by calling `dispatch(event, requestId, payload)`.
 * The dispatcher:
 *   1. Reserves an `event-log` row keyed by (requestId, event). If one
 *      already exists, the cached result is returned and the handler is
 *      NOT re-run — this is the idempotency guarantee documented in the
 *      implementation plan.
 *   2. Looks up the registered handler. Unknown events fail closed.
 *   3. Runs the handler, then writes the final status + result back to
 *      the event-log row.
 *
 * Canonical event file: `lib/events/<event>/action.server.ts` (Phase 6
 * naming convention). Each handler exports a single `execute(input)`
 * function. Handlers are registered lazily (dynamic import) so this
 * module stays import-cheap for the Cloudflare Worker SSR bundle.
 */
import {
  completeEvent,
  reserveEvent,
} from "../modules/event-log/repository.server";

export type EventName =
  | "login-player"
  | "claim-username"
  | "credit-deposit"
  | "withdraw"
  | "compensate-withdraw"
  | "revoke-access"
  | "restore-access"
  | "upgrade-stat"
  | "raid-player"
  | "hunt-boss"
  | "buy-chest"
  | "open-chest"
  | "salvage-item"
  | "equip-item"
  | "unequip-item"
  | "start-quest"
  | "collect-quest"
  | "stake"
  | "unstake"
  | "claim-rewards"
  | "list-item"
  | "delist-item"
  | "buy-item"
  | "use-consumable"
  | "forge-chest";

type HandlerLoader = () => Promise<{
  execute: (input: unknown) => Promise<unknown>;
}>;

/**
 * Registry of every dispatchable event. New phases append to this map.
 */
const REGISTRY: Record<EventName, HandlerLoader> = {
  "login-player": () =>
    import("./login-player/action.server") as unknown as ReturnType<HandlerLoader>,
  "claim-username": () =>
    import("./claim-username/action.server") as unknown as ReturnType<HandlerLoader>,
  "credit-deposit": () =>
    import("./credit-deposit/action.server") as unknown as ReturnType<HandlerLoader>,
  withdraw: () =>
    import("./withdraw/action.server") as unknown as ReturnType<HandlerLoader>,
  "compensate-withdraw": () =>
    import("./compensate-withdraw/action.server") as unknown as ReturnType<HandlerLoader>,
  "revoke-access": () =>
    import("./revoke-access/action.server") as unknown as ReturnType<HandlerLoader>,
  "restore-access": () =>
    import("./restore-access/action.server") as unknown as ReturnType<HandlerLoader>,
  "upgrade-stat": () =>
    import("./upgrade-stat/action.server") as unknown as ReturnType<HandlerLoader>,
  "raid-player": () =>
    import("./raid-player/action.server") as unknown as ReturnType<HandlerLoader>,
  "hunt-boss": () =>
    import("./hunt-boss/action.server") as unknown as ReturnType<HandlerLoader>,
  "buy-chest": () =>
    import("./buy-chest/action.server") as unknown as ReturnType<HandlerLoader>,
  "open-chest": () =>
    import("./open-chest/action.server") as unknown as ReturnType<HandlerLoader>,
  "salvage-item": () =>
    import("./salvage-item/action.server") as unknown as ReturnType<HandlerLoader>,
  "equip-item": () =>
    import("./equip-item/action.server") as unknown as ReturnType<HandlerLoader>,
  "unequip-item": () =>
    import("./unequip-item/action.server") as unknown as ReturnType<HandlerLoader>,
  "start-quest": () =>
    import("./start-quest/action.server") as unknown as ReturnType<HandlerLoader>,
  "collect-quest": () =>
    import("./collect-quest/action.server") as unknown as ReturnType<HandlerLoader>,
  stake: () =>
    import("./stake/action.server") as unknown as ReturnType<HandlerLoader>,
  unstake: () =>
    import("./unstake/action.server") as unknown as ReturnType<HandlerLoader>,
  "claim-rewards": () =>
    import("./claim-rewards/action.server") as unknown as ReturnType<HandlerLoader>,
  "list-item": () =>
    import("./list-item/action.server") as unknown as ReturnType<HandlerLoader>,
  "delist-item": () =>
    import("./delist-item/action.server") as unknown as ReturnType<HandlerLoader>,
  "buy-item": () =>
    import("./buy-item/action.server") as unknown as ReturnType<HandlerLoader>,
  "use-consumable": () =>
    import("./use-consumable/action.server") as unknown as ReturnType<HandlerLoader>,
  "forge-chest": () =>
    import("./forge-chest/action.server") as unknown as ReturnType<HandlerLoader>,
};

export interface DispatchInput<P = unknown> {
  event: EventName;
  requestId: string;
  wallet?: string;
  payload: P;
}

export type DispatchResult<R = unknown> =
  | { status: "ok"; replayed: boolean; result: R }
  | { status: "unknown-event" }
  | { status: "error"; error: string };

export async function dispatch<R = unknown>(
  input: DispatchInput,
): Promise<DispatchResult<R>> {
  const loader = REGISTRY[input.event];
  if (!loader) return { status: "unknown-event" };

  const reservation = await reserveEvent({
    requestId: input.requestId,
    event: input.event,
    wallet: input.wallet,
  });

  if (!reservation.reserved) {
    return {
      status: "ok",
      replayed: true,
      result: (reservation.existing?.result ?? null) as R,
    };
  }

  try {
    const mod = await loader();
    const result = await mod.execute(input.payload);
    await completeEvent({
      requestId: input.requestId,
      event: input.event,
      status: "ok",
      result,
    });
    return { status: "ok", replayed: false, result: result as R };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    await completeEvent({
      requestId: input.requestId,
      event: input.event,
      status: "error",
      result: { error: msg },
    });
    return { status: "error", error: msg };
  }
}
