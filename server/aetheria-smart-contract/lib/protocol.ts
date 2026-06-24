/**
 * Wire-protocol schemas. Imported by both client SDK and server so the
 * frames are validated identically on each side.
 */
import { z } from "zod";

export const IntentFrame = z.object({
  type: z.literal("intent"),
  requestId: z.string().uuid(),
  event: z.string().min(1),
  payload: z.unknown(),
});

export const SubscribeFrame = z.object({
  type: z.literal("subscribe"),
  scope: z.enum(["player", "room", "global"]),
  roomId: z.string().optional(),
});

export const ResumeFrame = z.object({
  type: z.literal("resume"),
  lastTick: z.number().int().nonnegative(),
});

export const PongFrame = z.object({ type: z.literal("pong") });

export const ClientFrame = z.discriminatedUnion("type", [
  IntentFrame,
  SubscribeFrame,
  ResumeFrame,
  PongFrame,
]);
export type ClientFrame = z.infer<typeof ClientFrame>;

export type ServerFrame =
  | { type: "ack"; requestId: string; tick: number }
  | {
      type: "event.applied";
      tick: number;
      event: string;
      result: unknown;
    }
  | {
      type: "state.update";
      scope: "player" | "room" | "global";
      patch: unknown;
    }
  | {
      type: "error";
      requestId?: string;
      code: string;
      message: string;
    }
  | { type: "ping" };

export const MAX_FRAME_BYTES = 16 * 1024;