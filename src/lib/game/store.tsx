/**
 * Client data-layer hooks. Everything the `/game` pages render flows through
 * here so there is a single source of truth tied to the authenticated wallet.
 *
 * - `useDiver()`   -> live DiverView (ticks every second; real formulas).
 * - `useDiverActions()` -> claim / upgrade / stake / raid / hunt mutations.
 * - `useGameLog()` -> append-only activity log (battles, hunts, claims…).
 *
 * Swap `source.ts` for real API calls and every consumer keeps working.
 */
import {
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  checkHuntPrereqs,
  resolveHunt,
  TRENCH_NAMES,
  TRENCH_COOLDOWN_MS,
  type TrenchName,
} from "@lib/modules/hunt-logs/logic";
import {
  checkRaidPrereqs,
  resolveRaid,
} from "@lib/modules/battle-logs/logic";
import { useAuth } from "@/components/providers/auth-provider";

import { DEMO_PROFILE, buildInitialRaw, deriveView } from "./derive";
import { loadDiver, loadLog, saveDiver, saveLog } from "./source";
import type {
  DiverView,
  GameLogEntry,
  RawDiver,
  SlotKey,
} from "./types";

export type { DiverView } from "./types";

export interface ActionResult {
  ok: boolean;
  message: string;
}

// Stable, non-volatile view used during SSR + the first client paint so
// hydration never mismatches. Live values take over after mount.
const FIXED = 1_700_000_000_000;
function staticRaw(): RawDiver {
  const base = buildInitialRaw(DEMO_PROFILE);
  return {
    ...base,
    lastregen: FIXED - 12 * 60_000,
    lastclaim: FIXED - 11 * 60_000,
    cooldown: FIXED - 3_600_000,
    last_upgrade_time: FIXED - 2 * 3_600_000,
    registrationTime: FIXED - 30 * 86_400_000,
  };
}
const STATIC_VIEW: DiverView = deriveView(staticRaw(), FIXED);

export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

function useWalletKey(): string {
  const { profile } = useAuth();
  return profile?.wallet ?? DEMO_PROFILE.wallet;
}

function useRawDiver(): RawDiver {
  const { profile } = useAuth();
  const wallet = useWalletKey();
  const { data } = useQuery({
    queryKey: ["diver", wallet],
    queryFn: () => loadDiver(wallet, profile),
    initialData: () => loadDiver(wallet, profile),
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return data;
}

export function useDiver(): DiverView {
  const hydrated = useHydrated();
  const raw = useRawDiver();
  const now = useNow(hydrated);
  return useMemo(
    () => (hydrated ? deriveView(raw, now) : STATIC_VIEW),
    [hydrated, raw, now],
  );
}

export function useDiverSnapshot() {
  return useDiver().snapshot;
}

function useMutateDiver() {
  const { profile } = useAuth();
  const wallet = useWalletKey();
  const qc = useQueryClient();
  return useCallback(
    (updater: (d: RawDiver) => RawDiver) => {
      qc.setQueryData<RawDiver>(["diver", wallet], (prev) => {
        const base = prev ?? loadDiver(wallet, profile);
        const next = updater(base);
        saveDiver(next);
        return next;
      });
    },
    [qc, wallet, profile],
  );
}

export function useGameLog() {
  const wallet = useWalletKey();
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["gamelog", wallet],
    queryFn: () => loadLog(wallet),
    initialData: () => loadLog(wallet),
    staleTime: Infinity,
    gcTime: Infinity,
  });
  const append = useCallback(
    (entry: Omit<GameLogEntry, "id" | "ts">) => {
      qc.setQueryData<GameLogEntry[]>(["gamelog", wallet], (prev) => {
        const next: GameLogEntry[] = [
          { ...entry, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, ts: Date.now() },
          ...(prev ?? []),
        ].slice(0, 100);
        saveLog(wallet, next);
        return next;
      });
    },
    [qc, wallet],
  );
  return { log: data ?? [], append };
}

export interface RaidTargetInput {
  name: string;
  damage: number;
  defense: number;
  dodge: number;
  vault: number;
}

export interface HuntTargetInput {
  id: string;
  name: string;
  minLevel: number;
  biolumenCost: number;
  index: number;
}

export function useDiverActions() {
  const view = useDiver();
  const mutate = useMutateDiver();
  const { append } = useGameLog();

  const claim = useCallback((): ActionResult => {
    if (view.claimCharges.current <= 0)
      return { ok: false, message: "No claim charges ready yet." };
    const gained = Math.floor(view.claimablePearl);
    if (gained <= 0) return { ok: false, message: "Vault is empty — let it mine first." };
    mutate((d) => ({
      ...d,
      pearlBalance: d.pearlBalance + gained,
      scrap: 0,
      cooldown: Date.now(),
      claims: Math.max(0, view.claimCharges.current - 1),
      lastclaim: Date.now(),
    }));
    append({ kind: "mining", text: `Claimed ${gained.toLocaleString()} PEARL from the vault`, amount: gained });
    return { ok: true, message: `Claimed ${gained.toLocaleString()} PEARL` };
  }, [view, mutate, append]);

  const upgradeStat = useCallback(
    (stat: "husbandry" | "tideStrength" | "shellArmor"): ActionResult => {
      const cfg = {
        husbandry: { cost: view.upgradeCost.husbandry, field: "engineering" as const, inc: 1, label: "Husbandry" },
        tideStrength: { cost: view.upgradeCost.tideStrength, field: "damage" as const, inc: 10, label: "Strength" },
        shellArmor: { cost: view.upgradeCost.shellArmor, field: "defense" as const, inc: 10, label: "Shell" },
      }[stat];
      const cost = Math.ceil(cfg.cost);
      if (view.raw.pearlBalance < cost)
        return { ok: false, message: `Need ${cost.toLocaleString()} PEARL to upgrade ${cfg.label}.` };
      mutate((d) => ({
        ...d,
        pearlBalance: d.pearlBalance - cost,
        stats: { ...d.stats, [cfg.field]: d.stats[cfg.field] + cfg.inc },
        last_upgrade_time: Date.now(),
      }));
      append({ kind: "system", text: `Upgraded ${cfg.label} (+${cfg.inc})`, amount: -cost });
      return { ok: true, message: `${cfg.label} upgraded for ${cost.toLocaleString()} PEARL` };
    },
    [view, mutate, append],
  );

  const gainBlessing = useCallback(
    (units: number): ActionResult => {
      const cost = Math.max(1, Math.floor(units));
      if (view.raw.pearlBalance < cost)
        return { ok: false, message: `Need ${cost.toLocaleString()} PEARL.` };
      mutate((d) => ({ ...d, pearlBalance: d.pearlBalance - cost, favor: d.favor + cost }));
      append({ kind: "system", text: `Gained ${cost.toLocaleString()} Blessing`, amount: -cost });
      return { ok: true, message: `+${cost.toLocaleString()} Blessing` };
    },
    [view, mutate, append],
  );

  // Vault size is a direct PEARL upgrade — every token spent raises the vault
  // cap 1:1 (cap = vault size + 1). No locking / staking, no cooldown.
  const upgradeVault = useCallback(
    (amount: number): ActionResult => {
      const amt = Math.max(1, Math.floor(amount));
      if (view.raw.pearlBalance < amt)
        return { ok: false, message: `Need ${amt.toLocaleString()} PEARL to upgrade the vault.` };
      mutate((d) => ({
        ...d,
        pearlBalance: d.pearlBalance - amt,
        hiveEngineStake: d.hiveEngineStake + amt,
      }));
      append({ kind: "system", text: `Upgraded Vault Size by ${amt.toLocaleString()}`, amount: -amt });
      return { ok: true, message: `Vault Size +${amt.toLocaleString()}` };
    },
    [view, mutate, append],
  );

  const raid = useCallback(
    (target: RaidTargetInput): ActionResult => {
      const attacker = view.raw;
      const prereq = checkRaidPrereqs({
        attacker: { stats: attacker.stats, attacks: view.attackCharges.current },
        target: {
          stats: { damage: target.damage, defense: target.defense, crit: 0, dodge: target.dodge },
        },
      });
      if (!prereq.ok) {
        const reason: Record<string, string> = {
          "no-attacks": "No attack charges left.",
          outgunned: `${target.name}'s Shell outmatches your Strength.`,
          "target-shielded": `${target.name} is shielded.`,
          "target-warded": `${target.name} is warded.`,
          "target-cooldown": `${target.name} was just raided — try later.`,
        };
        return { ok: false, message: reason[prereq.reason] ?? "Raid blocked." };
      }
      const seed = `${target.name}@${Date.now()}`;
      const res = resolveRaid({
        seed,
        attacker: { stats: attacker.stats, currentScrap: view.claimablePearl, staked: attacker.hiveEngineStake },
        target: { stats: { damage: target.damage, defense: target.defense, crit: 0, dodge: target.dodge }, currentScrap: target.vault },
        focusUsed: prereq.focusUsed,
      });
      const stolen = Math.floor(res.stolen);
      mutate((d) => ({
        ...d,
        scrap: Math.min(view.claimablePearl + stolen, view.vaultCap),
        cooldown: Date.now(),
        attacks: Math.max(0, view.attackCharges.current - 1),
        lastregen: Date.now(),
      }));
      if (res.dodged) {
        append({ kind: "battle", text: `${target.name} dodged your raid`, detail: "dodged" });
        return { ok: true, message: `${target.name} dodged — no PEARL taken.` };
      }
      append({
        kind: "battle",
        text: `Raided ${target.name} for ${stolen.toLocaleString()} PEARL`,
        amount: stolen,
        detail: `${res.stealPercent.toFixed(1)}% steal`,
      });
      return { ok: true, message: `Raided ${target.name} for ${stolen.toLocaleString()} PEARL (${res.stealPercent.toFixed(1)}%)` };
    },
    [view, mutate, append],
  );

  const hunt = useCallback(
    (target: HuntTargetInput): ActionResult => {
      const trench = (TRENCH_NAMES[target.index % TRENCH_NAMES.length] ?? TRENCH_NAMES[0]) as TrenchName;
      const lastBattle = view.raw.trenchCooldowns[target.id] ?? 0;
      if (view.raw.level < target.minLevel)
        return { ok: false, message: `Reach level ${target.minLevel} to hunt ${target.name}.` };
      const prereq = checkHuntPrereqs({
        trench,
        player: { level: view.raw.level, biolumen: view.raw.biolumen },
        trenchLastBattle: lastBattle,
      });
      if (!prereq.ok) {
        if (prereq.reason === "insufficient-biolumen")
          return { ok: false, message: `Need ${target.biolumenCost} BIOLUMEN to hunt.` };
        if (prereq.reason === "trench-cooldown")
          return { ok: false, message: `${target.name} is on cooldown.` };
        return { ok: false, message: `Level ${target.minLevel} required.` };
      }
      const outcome = resolveHunt({ seed: `${target.id}@${Date.now()}`, trench, luck: view.raw.stats.luck });
      mutate((d) => ({
        ...d,
        biolumen: Math.max(0, d.biolumen - target.biolumenCost),
        experience: d.experience + 100,
        trenchCooldowns: { ...d.trenchCooldowns, [target.id]: Date.now() },
      }));
      if (outcome.kind === "miss") {
        append({
          kind: "hunt",
          text: `Hunted ${target.name} — found ${outcome.shards} ${outcome.rarity} shards`,
          detail: `cooldown ${Math.round(TRENCH_COOLDOWN_MS / 3_600_000)}h`,
        });
        return { ok: true, message: `Found ${outcome.shards} ${outcome.rarity} shards!` };
      }
      const drop = outcome.drop;
      const label = drop.kind === "crate" ? `a ${drop.rarity} chest` : `a ${drop.rarity} ${drop.type} consumable`;
      append({ kind: "hunt", text: `Hunted ${target.name} — dropped ${label}` });
      return { ok: true, message: `Drop: ${label}!` };
    },
    [view, mutate, append],
  );

  const equip = useCallback(
    (slot: SlotKey, item: { id: string; name: string; rarity: string; bonusKey: string; bonus: string }): ActionResult => {
      mutate((d) => ({
        ...d,
        items: {
          ...d.items,
          [slot]: { id: item.id, name: item.name, rarity: item.rarity, bonusKey: item.bonusKey as never, bonus: item.bonus },
        },
      }));
      append({ kind: "system", text: `Equipped ${item.name} (#${item.id})` });
      return { ok: true, message: `Equipped ${item.name}` };
    },
    [mutate, append],
  );

  const spendPearl = useCallback(
    (amount: number, label: string): ActionResult => {
      const cost = Math.max(0, Math.floor(amount));
      if (view.raw.pearlBalance < cost) return { ok: false, message: "Not enough PEARL." };
      mutate((d) => ({ ...d, pearlBalance: d.pearlBalance - cost }));
      append({ kind: "market", text: label, amount: -cost });
      return { ok: true, message: label };
    },
    [view, mutate, append],
  );

  const collectQuest = useCallback(
    (reward: number, title: string): ActionResult => {
      const gain = Math.max(0, Math.floor(reward));
      mutate((d) => ({ ...d, pearlBalance: d.pearlBalance + gain, experience: d.experience + 50 }));
      append({ kind: "system", text: `Completed quest: ${title}`, amount: gain });
      return { ok: true, message: `Quest complete — +${gain.toLocaleString()} PEARL` };
    },
    [mutate, append],
  );

  return { claim, upgradeStat, gainBlessing, upgradeVault, raid, hunt, equip, spendPearl, collectQuest };
}
