# Events (use-case layer)

Each event is a directory:

```
<event-name>/
├── action.ts   # execute(input) — orchestrates repositories + logic
└── test.ts     # vitest coverage of the event
```

Events are the **only** thing TanStack server functions, workers, or the
API runtime are allowed to invoke. Never call repositories or models from
a server function directly.

Planned for Phase 1+:
- login-player
- claim-username
- credit-deposit
- withdraw / compensate-withdraw
- revoke-access / restore-access
- claim-pearl
- raid-player
- upgrade-stat / contribute-depth
- abyssal-hunt
- buy-chest / open-chest
- equip-item / unequip-item / salvage-item / forge-item
- stake-pearl / unstake-pearl
- list-item / delist-item / buy-item
- use-ward / use-focus
- start-quest / collect-quest
- distribute-leaderboard-rewards
