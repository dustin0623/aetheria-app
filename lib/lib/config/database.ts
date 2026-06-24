/**
 * Cached Mongoose connection. Repositories MUST call connectDatabase()
 * before issuing queries. Never create a second connection.
 */
import mongoose from "mongoose";
import { config } from "./config";

let cached: Promise<typeof mongoose> | null = null;

export function connectDatabase(): Promise<typeof mongoose> {
  if (cached) return cached;
  cached = mongoose.connect(config.mongodbUri, {
    serverSelectionTimeoutMS: 10_000,
  });
  return cached;
}

export async function disconnectDatabase(): Promise<void> {
  if (!cached) return;
  await mongoose.disconnect();
  cached = null;
}
