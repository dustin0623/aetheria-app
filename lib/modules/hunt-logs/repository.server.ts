/**
 * Only place that touches the hunt_logs collection.
 */
import { connectDatabase } from "../../config/database";
import { HuntLogModel, type HuntLogDoc } from "./model.server";

type InsertHuntLogInput = Omit<HuntLogDoc, "createdAt" | "updatedAt">;

/** Appends an immutable Abyssal Hunt audit row (one per requestId). */
export async function insertHuntLog(
  input: InsertHuntLogInput,
): Promise<void> {
  await connectDatabase();
  await HuntLogModel.create(input);
}
