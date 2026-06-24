/**
 * Only place that touches the marketplace-logs collection.
 */
import { connectDatabase } from "../../config/database";
import type { ListingKind } from "../marketplace-logs/logic";
import { MarketplaceLogModel } from "./models.server";

export async function insertMarketplaceLog(doc: {
  requestId: string;
  action: "list" | "delist" | "buy";
  kind: ListingKind;
  refId: string;
  seller: string;
  buyer: string | null;
  unitPrice: number;
  qty: number;
  total: number;
  fee: number;
  time: Date;
}): Promise<void> {
  await connectDatabase();
  await MarketplaceLogModel.create(doc).catch((err: { code?: number }) => {
    if (err?.code !== 11000) throw err;
  });
}
