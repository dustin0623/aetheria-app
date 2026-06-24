# Modules (domain layer)

Each module owns one domain. Standard layout:

```
<module>/
├── model.ts        # Mongoose schema (no queries, no logic)
├── repository.ts   # ONLY place that touches Mongo / SPL
├── logic.ts        # pure functions (no IO, no side effects)
├── types.ts        # DTOs and interfaces
└── *.test.ts       # vitest coverage
```

Phase 0 ships:
- `rng/` — deterministic dice (seedrandom)
- `mining/` — PEARL mine-rate + decay math

Coming in later phases:
players, items, crates, consumables, shards, quests, battle-logs,
transactions, price-feed, stats, tokens (SPL), nft (Metaplex/Bubblegum),
treasury.
