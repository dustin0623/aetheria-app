/**
 * Event: upgrade-stat (Phase 4)
 *
 * Validates the player has enough in-game PEARL (`players.scrap`), then
 * atomically debits `scrap`, bumps the chosen stat, grants experience,
 * and resets the mining-decay clock — all in a single Mongo update
 * guarded by `scrap >= cost` so concurrent upgrades can't overspend.
 *
 * No on-chain call: PEARL never leaves Mongo for an upgrade.
 */
import { connectDatabase } from "../../config/database";
import { PlayerModel } from "../../modules/players/model.server";
import { findPlayerByWallet } from "../../modules/players/repository.server";
import { quoteUpgrade, type UpgradeStat } from "../../modules/upgrades/logic";

export interface UpgradeStatInput {
  wallet: string;
  stat: UpgradeStat;
  /** Only used for `depth-blessing` (1 PEARL = 1 favor). */
  qty?: number;
}

export type UpgradeStatResult =
  | {
      status: "ok";
      cost: number;
      newStatValue: number;
      newScrap: number;
    }
  | { status: "unknown-player" }
  | { status: "access-revoked" }
  | { status: "insufficient-balance"; required: number; have: number }
  | { status: "invalid-input" };

function readStatCurrent(
  player: Awaited<ReturnType<typeof findPlayerByWallet>>,
  stat: UpgradeStat,
): number {
  if (!player) return 0;
  switch (stat) {
    case "husbandry":
      return player.stats?.engineering ?? 0;
    case "tide-strength":
      return player.stats?.damage ?? 0;
    case "shell-armor":
      return player.stats?.defense ?? 0;
    case "depth-blessing":
      return player.favor ?? 0;
  }
}

export async function execute(
  input: UpgradeStatInput,
): Promise<UpgradeStatResult> {
  if (
    input.stat !== "husbandry" &&
    input.stat !== "tide-strength" &&
    input.stat !== "shell-armor" &&
    input.stat !== "depth-blessing"
  ) {
    return { status: "invalid-input" };
  }

  const player = await findPlayerByWallet(input.wallet);
  if (!player) return { status: "unknown-player" };
  if (player.accessRevoked) return { status: "access-revoked" };

  const current = readStatCurrent(player, input.stat);
  const quote = quoteUpgrade(input.stat, current, input.qty ?? 1);

  if (!(quote.cost > 0)) return { status: "invalid-input" };
  if ((player.scrap ?? 0) < quote.cost) {
    return {
      status: "insufficient-balance",
      required: quote.cost,
      have: player.scrap ?? 0,
    };
  }

  await connectDatabase();
  const now = Date.now();
  const res = await PlayerModel.findOneAndUpdate(
    { wallet: input.wallet, scrap: { $gte: quote.cost } },
    {
      $inc: {
        scrap: -quote.cost,
        experience: quote.cost,
        [quote.statField]: quote.increment,
      },
      $set: { last_upgrade_time: now },
    },
    { new: true },
  ).lean<{ scrap: number; stats: Record<string, number>; favor: number }>();

  if (!res) {
    return {
      status: "insufficient-balance",
      required: quote.cost,
      have: player.scrap ?? 0,
    };
  }

  const newStatValue =
    quote.statField === "favor"
      ? res.favor
      : (res.stats as Record<string, number>)[
          quote.statField.split(".")[1]
        ];

  return {
    status: "ok",
    cost: quote.cost,
    newStatValue,
    newScrap: res.scrap,
  };
}
