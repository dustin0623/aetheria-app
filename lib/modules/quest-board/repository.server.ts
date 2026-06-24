/**
 * Only place that touches the quest-board collection.
 */
import { connectDatabase } from "../../config/database";
import { QuestBoardModel, type BoardSlot, type QuestBoardDoc } from "./model.server";

export async function findBoardByDate(
  date: string,
): Promise<QuestBoardDoc | null> {
  await connectDatabase();
  return QuestBoardModel.findOne({ date }).lean<QuestBoardDoc>();
}

export async function createBoard(doc: {
  date: string;
  slots: BoardSlot[];
  seed: string;
}): Promise<void> {
  await connectDatabase();
  await QuestBoardModel.create(doc);
}
