/**
 * Only place that touches the item-templates collection.
 */
import { connectDatabase } from "../../config/database";
import type { ItemType } from "../crates/logic";
import { ItemTemplateModel, type ItemTemplateDoc } from "./model.server";

export async function findItemTemplateById(
  id: number,
): Promise<Pick<
  ItemTemplateDoc,
  "id" | "name" | "description" | "image" | "edition" | "max_supply"
> | null> {
  await connectDatabase();
  return ItemTemplateModel.findOne({ id }).lean<
    Pick<
      ItemTemplateDoc,
      "id" | "name" | "description" | "image" | "edition" | "max_supply"
    >
  >();
}

export async function countItemTemplates(): Promise<number> {
  await connectDatabase();
  return ItemTemplateModel.estimatedDocumentCount();
}

export async function upsertItemTemplates(
  templates: Array<{
    id: number;
    name: string;
    type: ItemType;
    edition: string;
    max_supply: number;
    description: string;
    image: string | null;
  }>,
): Promise<{ upserted: number }> {
  await connectDatabase();
  const ops = templates.map((tpl) => ({
    updateOne: {
      filter: { id: tpl.id },
      update: {
        $set: {
          name: tpl.name,
          type: tpl.type,
          edition: tpl.edition,
          max_supply: tpl.max_supply,
          description: tpl.description,
          image: tpl.image,
        },
        $setOnInsert: {
          id: tpl.id,
          attributes: {
            damage: 0,
            defense: 0,
            engineering: 0,
            dodge: 0,
            crit: 0,
            luck: 0,
          },
        },
      },
      upsert: true,
    },
  }));
  const res = await ItemTemplateModel.bulkWrite(ops, { ordered: false });
  return { upserted: res.upsertedCount ?? 0 };
}
