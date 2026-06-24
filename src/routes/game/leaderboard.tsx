/**
 * Leaderboard — Aetheria-inspired ranked table.
 *
 * Columns: Rank / Player / Level / Engineering / Damage / Defense /
 *          Blessing / Vault / Experience / Rewards
 */
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import {
  GameShell,
  GhostButton,
  Panel,
  fmt,
} from "@/components/game/GameShell";
import { useDiver } from "@/lib/game/store";

export const Route = createFileRoute("/game/leaderboard")({
  component: LeaderboardPage,
});

interface Row {
  rank: number;
  player: string;
  level: number;
  engineering: number;
  damage: number;
  defense: number;
  blessing: number;
  vault: number;
  experience: number;
  rewards: number;
}

const ROWS: Row[] = [
  { rank: 1, player: "edsulivan", level: 278, engineering: 530_796, damage: 3_205_731, defense: 4_031_586, blessing: 2_900_000_000, vault: 0, experience: 77_252_047, rewards: 1_415.36 },
  { rank: 2, player: "acidyo", level: 231, engineering: 424, damage: 3_460, defense: 3_470, blessing: 111_111_442, vault: 0, experience: 53_178_541, rewards: 1_270.97 },
  { rank: 3, player: "herman-german", level: 141, engineering: 261_555, damage: 2_388_520, defense: 3_157_044, blessing: 6_020_000, vault: 4_013_972, experience: 19_681_504, rewards: 1_134.97 },
  { rank: 4, player: "affliction", level: 125, engineering: 255_663, damage: 2_290, defense: 2_591_435, blessing: 4_000_000, vault: 1_925_771, experience: 15_414_859, rewards: 1_007.26 },
  { rank: 5, player: "palacio", level: 125, engineering: 156_202, damage: 1_634_753, defense: 3_465_487, blessing: 120_000_000, vault: 0, experience: 15_393_497, rewards: 887.71 },
  { rank: 6, player: "c0ff33a", level: 115, engineering: 290_584, damage: 1_482_505, defense: 2_540_346, blessing: 12_100_000, vault: 0, experience: 13_220_018, rewards: 776.23 },
  { rank: 7, player: "fesc", level: 113, engineering: 125_478, damage: 1_159_997, defense: 3_315_784, blessing: 180_000_000, vault: 0, experience: 12_756_819, rewards: 672.72 },
  { rank: 8, player: "deathwing", level: 110, engineering: 280_697, damage: 2_053_942, defense: 2_483_909, blessing: 10_000_000, vault: 0, experience: 12_054_123, rewards: 577.06 },
  { rank: 9, player: "saboin", level: 109, engineering: 99_826, damage: 2_919_072, defense: 2_243_085, blessing: 150_000_000, vault: 0, experience: 11_874_100, rewards: 489.15 },
  { rank: 10, player: "crypt0gnome", level: 107, engineering: 188_586, damage: 1_912_081, defense: 2_885_907, blessing: 104_000_010, vault: 0, experience: 11_362_533, rewards: 408.88 },
  { rank: 11, player: "gezellig", level: 106, engineering: 176, damage: 2_700, defense: 2_000, blessing: 90_000_000, vault: 1_265_453, experience: 11_088_845, rewards: 336.15 },
  { rank: 12, player: "minhchang", level: 100, engineering: 168, damage: 2_380, defense: 1_930, blessing: 39_901_095, vault: 0, experience: 9_892_971, rewards: 270.85 },
  { rank: 13, player: "mirafun", level: 100, engineering: 288_214, damage: 242_698, defense: 2_291_775, blessing: 1_001_000, vault: 0, experience: 9_885_710, rewards: 212.87 },
  { rank: 14, player: "openparlay", level: 78, engineering: 186, damage: 1_650, defense: 1_920, blessing: 4_000_000, vault: 0, experience: 5_969_121, rewards: 162.11 },
  { rank: 15, player: "scraptrader", level: 74, engineering: 177_628, damage: 1_830_835, defense: 1_791_858, blessing: 15_000_000, vault: 0, experience: 5_436_397, rewards: 118.47 },
];

type SortKey = keyof Omit<Row, "player">;

function LeaderboardPage() {
  const view = useDiver();
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const pageSize = 200;

  const me: Row = {
    rank: 19,
    player: view.raw.username,
    level: view.raw.level,
    engineering: view.raw.stats.engineering,
    damage: view.raw.stats.damage,
    defense: view.raw.stats.defense,
    blessing: view.raw.favor,
    vault: Math.floor(view.claimablePearl),
    experience: view.raw.experience,
    rewards: 12.88,
  };

  const sorted = useMemo(() => {
    const out = [...ROWS, me];
    out.sort((a, b) => (sortDir === "asc" ? a[sortKey] - b[sortKey] : b[sortKey] - a[sortKey]));
    return out;
  }, [sortKey, sortDir, me]);

  function toggleSort(k: SortKey) {
    if (sortKey === k) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortKey(k); setSortDir("desc"); }
  }

  const columns: { key: SortKey | "player"; label: string; align?: "right"; tone?: string }[] = [
    { key: "rank", label: "Rank" },
    { key: "player", label: "Player" },
    { key: "level", label: "Level", align: "right" },
    { key: "engineering", label: "Husbandry", align: "right" },
    { key: "damage", label: "Strength", align: "right" },
    { key: "defense", label: "Shell", align: "right" },
    { key: "blessing", label: "Blessing", align: "right" },
    { key: "vault", label: "Vault", align: "right" },
    { key: "experience", label: "Experience", align: "right" },
    { key: "rewards", label: "Rewards", align: "right" },
  ];

  return (
    <GameShell hideSidebar>
      <div className="space-y-4">
        <Panel
          eyebrow="◆ Standings"
          title="Leaderboard"
          action={
            <div className="flex items-center gap-3">
              <span className="rounded-md border border-glow/40 bg-glow/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-glow">
                Rewards: 10,208 CROWN in 23h 57m 15s
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  {(page - 1) * pageSize + 1} – {page * pageSize}
                </span>
                <GhostButton onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</GhostButton>
                <GhostButton onClick={() => setPage((p) => p + 1)}>Next</GhostButton>
              </div>
            </div>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[80rem] text-xs">
              <thead>
                <tr className="border-b border-border/40 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                  {columns.map((c) => (
                    <th
                      key={c.key}
                      className={`px-3 py-2 font-semibold ${c.align === "right" ? "text-right" : ""}`}
                    >
                      {c.key === "player" ? (
                        <span>{c.label}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleSort(c.key as SortKey)}
                          className="inline-flex items-center gap-1 hover:text-glow"
                        >
                          {c.label}
                          {sortKey === c.key && <span className="text-glow">{sortDir === "asc" ? "▲" : "▼"}</span>}
                        </button>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sorted.map((r) => (
                  <tr
                    key={`${r.rank}-${r.player}`}
                    className={`border-b border-border/30 last:border-0 hover:bg-abyss-deep/40 ${
                      r.player === view.raw.username ? "bg-glow/5" : ""
                    }`}
                  >
                    <td className="px-3 py-2.5 font-display text-sm font-bold text-glow">#{r.rank}</td>
                    <td className="px-3 py-2.5 font-semibold text-foreground">{r.player}</td>
                    <td className="px-3 py-2.5 text-right">
                      <span className="rounded bg-glow/15 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-glow">★ {r.level}</span>
                    </td>
                    <Cell value={r.engineering} />
                    <Cell value={r.damage} />
                    <Cell value={r.defense} />
                    <Cell value={r.blessing} tone="pearl" />
                    <Cell value={r.vault} />
                    <Cell value={r.experience} />
                    <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-coral">
                      {r.rewards.toFixed(2)} ◆
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </GameShell>
  );
}

function Cell({ value, tone = "foreground" }: { value: number; tone?: "foreground" | "pearl" }) {
  const cls = tone === "pearl" ? "text-pearl" : "text-foreground";
  return (
    <td className={`px-3 py-2.5 text-right tabular-nums ${cls}`}>{fmt(value)}</td>
  );
}
