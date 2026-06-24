# Vite + TanStack Router → Next.js App Router Migration Guide

> **Reference:** See `docs/nextjs-architecture.md` for the target architecture.  
> **Server:** The `/server` directory (WebSocket game server, worker, scheduler) is **not touched** by this migration. It continues to run as `pnpm run server:start`.

---

## What Changes, What Stays

| | Stays | Changes |
|---|---|---|
| `/lib/` (events, modules, config) | Yes — zero changes | — |
| `/server/` (ws, worker, smart contract) | Yes — zero changes | — |
| `/src/` React components | Moved to `/components` | Adapt to RSC rules |
| `/src/routes/` | Replaced by `/app/` | File-based App Router |
| `/src/providers/` | Moved to `/components/providers/` | Wrapped in `"use client"` |
| Auth `.functions.ts` files | Deleted | Replaced by Server Actions |
| Express `server/api/index.ts` | Kept for WebSocket/webhooks | Auth routes replaced by Route Handlers |
| `vite.config.ts` | Deleted | `next.config.ts` |
| `src/styles.css` | Moved to `app/globals.css` | Same Tailwind v4 tokens |
| `src/main.tsx` | Deleted | `app/layout.tsx` |
| `routeTree.gen.ts` | Deleted | Not needed |
| `APP_API_URL` env var | Removed from auth | Kept only for WebSocket client |

---

## Target Folder Structure

```
/app
├── (game)/                         # Auth-gated layout group
│   ├── layout.tsx                  # Checks session, redirects to /login
│   ├── game/
│   │   ├── page.tsx                # Game dashboard
│   │   ├── abyss/page.tsx
│   │   ├── battles/page.tsx
│   │   ├── inventory/page.tsx
│   │   ├── leaderboard/page.tsx
│   │   ├── logs/page.tsx
│   │   ├── market/page.tsx
│   │   └── quests/page.tsx
│   └── wallet/
│       └── withdraw/page.tsx
│
├── login/
│   └── page.tsx                    # Wallet connect + SIWS flow
│
├── docs/
│   └── page.tsx                    # Codex / docs page
│
├── api/
│   └── auth/
│       ├── login/route.ts          # POST — verify signature, set cookie
│       ├── claim-username/route.ts # POST — first login registration
│       ├── gate/route.ts           # POST — token balance check
│       ├── me/route.ts             # GET  — current session profile
│       └── logout/route.ts         # POST — clear cookie
│
├── globals.css                     # Tailwind v4 + Aetheria design tokens
├── layout.tsx                      # Root layout (fonts, Toaster)
└── page.tsx                        # Landing / redirect

/components
├── ui/                             # shadcn/ui primitives (unchanged)
├── shared/                         # Shared game UI components
├── game/                           # Game-specific screen components
└── providers/
    ├── auth-provider.tsx           # "use client" — AuthContext
    ├── wallet-provider.tsx         # "use client" — SolanaWalletProvider
    └── query-provider.tsx          # "use client" — ReactQueryProvider

/lib                                # Unchanged — shared server logic
/server                             # Unchanged — ws + worker + smart contract
```

---

## Step-by-Step Migration

---

### Step 1 — Scaffold Next.js alongside Vite

Install Next.js and its peer dependencies into the existing project. The Vite config and `src/` folder coexist temporarily during migration.

```bash
pnpm add next@latest react@latest react-dom@latest
pnpm add -D @types/node
```

Add Next.js scripts to `package.json` alongside the existing Vite scripts:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "dev:vite": "vite",
    "build:vite": "vite build",
    "server:start": "tsx server/index.ts",
    "server:worker": "tsx server/worker/index.ts",
    "server:api": "tsx server/aetheria-smart-contract/index.ts",
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

---

### Step 2 — Create `next.config.ts`

```ts
// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: { allowedOrigins: ["localhost:3000"] },
  },
};

export default nextConfig;
```

Delete `vite.config.ts` once Next.js is confirmed working.

---

### Step 3 — Update `tsconfig.json`

Replace the Vite-oriented tsconfig with Next.js-compatible settings:

```json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": {
      "@/*": ["./src/*"],       // keep during migration, remove after
      "@/lib/*": ["./lib/*"],   // keep — lib stays in place
      "@/components/*": ["./components/*"],
      "@/app/*": ["./app/*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules", "reference"]
}
```

---

### Step 4 — Move `styles.css` to `app/globals.css`

The Tailwind v4 `@import "tailwindcss"` and the full Aetheria `@theme inline` block move verbatim. Only the file path changes.

```bash
cp src/styles.css app/globals.css
```

Update `app/layout.tsx` to import it:

```tsx
import "./globals.css";
```

Delete `src/styles.css` after confirming `app/globals.css` is loaded.

---

### Step 5 — Create Root `app/layout.tsx`

This replaces `src/main.tsx` and `src/routes/__root.tsx`. It wraps the entire app in the wallet, auth, and query providers.

```tsx
// app/layout.tsx
import type { ReactNode } from "react";
import { Cinzel, Inter } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { WalletProvider } from "@/components/providers/wallet-provider";
import { AuthProvider } from "@/components/providers/auth-provider";
import { QueryProvider } from "@/components/providers/query-provider";
import "./globals.css";

const cinzel = Cinzel({ subsets: ["latin"], variable: "--font-cinzel" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata = {
  title: "Aetheria — Realms of the Sundered Crown",
  description: "A fantasy idle RPG across five realms. Hold $CROWN, delve the abyssal dungeons, hunt heralds, claim your tithe.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${cinzel.variable} ${inter.variable} bg-background`}>
      <body>
        <QueryProvider>
          <WalletProvider>
            <AuthProvider>
              {children}
              <Toaster position="top-right" />
            </AuthProvider>
          </WalletProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
```

---

### Step 6 — Move Providers to `/components/providers/`

Each provider from `src/providers/` must be moved and marked `"use client"` since they use React context, hooks, and browser APIs.

**Files to move:**

| From | To |
|---|---|
| `src/providers/wallet-provider.tsx` | `components/providers/wallet-provider.tsx` |
| `src/providers/auth-provider.tsx` | `components/providers/auth-provider.tsx` |

Create a new `query-provider.tsx`:

```tsx
// components/providers/query-provider.tsx
"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient());
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
```

Add `"use client"` to the top of both `wallet-provider.tsx` and `auth-provider.tsx` if not already present.

---

### Step 7 — Create Auth API Route Handlers

These replace the Express auth routes in `server/api/index.ts` **for the Next.js runtime only**. The Express server is kept for WebSocket and webhook use.

Each route handler calls the existing `lib/events/` action directly — no duplicate logic.

#### `app/api/auth/login/route.ts`

```ts
import { cookies } from "next/headers";
import { execute } from "@/lib/events/login-player/action.server";
import type { SiwsChallenge } from "@/lib/modules/auth/signature";

export async function POST(req: Request) {
  const { challenge, signatureBase58 } = await req.json() as {
    challenge: SiwsChallenge;
    signatureBase58: string;
  };

  const result = await execute({ challenge, signatureBase58 });

  if (result.status === "ok") {
    const cookieStore = await cookies();
    cookieStore.set("aetheria_session", result.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });
  }

  return Response.json(result);
}
```

#### `app/api/auth/claim-username/route.ts`

```ts
import { cookies } from "next/headers";
import { execute } from "@/lib/events/claim-username/action.server";

export async function POST(req: Request) {
  const body = await req.json();
  const result = await execute(body);

  if (result.status === "ok") {
    const cookieStore = await cookies();
    cookieStore.set("aetheria_session", result.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });
  }

  return Response.json(result);
}
```

#### `app/api/auth/gate/route.ts`

```ts
import { checkGateToken } from "@/lib/modules/auth/gate-check.server";

export async function POST(req: Request) {
  const { wallet } = await req.json();
  if (!wallet) return Response.json({ error: "wallet required" }, { status: 400 });
  const gate = await checkGateToken(wallet);
  return Response.json(gate);
}
```

#### `app/api/auth/me/route.ts`

```ts
import { cookies } from "next/headers";
import { verifySession } from "@/lib/modules/auth/session.server";
import { findPlayerByWallet } from "@/lib/modules/players/repository.server";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get("aetheria_session")?.value;
  if (!token) return Response.json({ error: "no session" }, { status: 401 });

  const claims = verifySession(token);
  if (!claims) return Response.json({ error: "invalid session" }, { status: 401 });

  const profile = await findPlayerByWallet(claims.wallet);
  if (!profile) return Response.json({ error: "player not found" }, { status: 401 });

  return Response.json(profile);
}
```

#### `app/api/auth/logout/route.ts`

```ts
import { cookies } from "next/headers";

export async function POST() {
  const cookieStore = await cookies();
  cookieStore.delete("aetheria_session");
  return Response.json({ ok: true });
}
```

---

### Step 8 — Replace Client `.functions.ts` Files with Direct Fetch

The `.functions.ts` files that called `APP_API_URL` now call Next.js Route Handlers at relative paths. Since the app and the API run in the same Next.js process, no base URL is needed.

Update all fetch calls:

| Old (`APP_API_URL/api/...`) | New (relative) |
|---|---|
| `${APP_API_URL}/api/auth/gate` | `/api/auth/gate` |
| `${APP_API_URL}/api/auth/login` | `/api/auth/login` |
| `${APP_API_URL}/api/auth/claim-username` | `/api/auth/claim-username` |
| `${APP_API_URL}/api/auth/me` | `/api/auth/me` |
| `${APP_API_URL}/api/auth/logout` | `/api/auth/logout` |

Remove `APP_API_URL` from `import.meta.env` references and `.env.example`.

> **Note:** `APP_API_URL` can also be replaced with Server Actions entirely — see optional Step 12.

---

### Step 9 — Migrate Routes to `app/` Pages

TanStack Router file-based routes map 1:1 to Next.js App Router pages.

| `src/routes/` | `app/` |
|---|---|
| `index.tsx` | `app/page.tsx` |
| `login.tsx` | `app/login/page.tsx` |
| `docs.tsx` | `app/docs/page.tsx` |
| `game/route.tsx` (layout) | `app/(game)/layout.tsx` |
| `game/index.tsx` | `app/(game)/game/page.tsx` |
| `game/abyss.tsx` | `app/(game)/game/abyss/page.tsx` |
| `game/battles.tsx` | `app/(game)/game/battles/page.tsx` |
| `game/inventory.tsx` | `app/(game)/game/inventory/page.tsx` |
| `game/leaderboard.tsx` | `app/(game)/game/leaderboard/page.tsx` |
| `game/logs.tsx` | `app/(game)/game/logs/page.tsx` |
| `game/market.tsx` | `app/(game)/game/market/page.tsx` |
| `game/quests.tsx` | `app/(game)/game/quests/page.tsx` |

**Auth guard** — `game/route.tsx` used `beforeLoad: async () => me()`. In Next.js this moves to `app/(game)/layout.tsx` as a server-side session check:

```tsx
// app/(game)/layout.tsx
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { verifySession } from "@/lib/modules/auth/session.server";

export default async function GameLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const token = cookieStore.get("aetheria_session")?.value;
  const claims = token ? verifySession(token) : null;
  if (!claims) redirect("/login");
  return <>{children}</>;
}
```

---

### Step 10 — Move Components

Move `src/components/` to `components/` (root level, matching Next.js convention).

```bash
cp -r src/components components
```

All Solana wallet adapter components (`ConnectWalletButton`, etc.) must be marked `"use client"` since they use browser APIs and React hooks.

---

### Step 11 — Move Hooks

```bash
cp -r src/hooks hooks
```

All hooks use React state/effects and must remain `"use client"` files or be imported only from client components.

---

### Step 12 — Optional: Replace Fetch Calls with Server Actions

For the cleanest architecture, replace the client-side fetch pattern in the `.functions.ts` files with true Server Actions. This eliminates the Route Handlers for auth entirely (Steps 7–8 become optional).

```ts
// lib/actions/auth.ts
"use server";
import { cookies } from "next/headers";
import { execute } from "@/lib/events/login-player/action.server";

export async function loginAction(input: LoginInput) {
  const result = await execute(input);
  if (result.status === "ok") {
    const cookieStore = await cookies();
    cookieStore.set("aetheria_session", result.token, { httpOnly: true, ... });
  }
  return result;
}
```

Then in the login page component:

```tsx
"use client";
import { loginAction } from "@/lib/actions/auth";
// call loginAction() directly — no fetch, no URL
```

---

### Step 13 — Clean Up Vite Artifacts

Once all pages are confirmed working on Next.js:

```bash
# Remove Vite-specific files
rm vite.config.ts
rm src/main.tsx
rm src/router.tsx
rm src/routeTree.gen.ts

# Remove old src/routes (now replaced by app/)
rm -rf src/routes

# Remove TanStack Router plugin (no longer needed)
pnpm remove @tanstack/router-plugin

# Remove Vite (if no longer needed)
pnpm remove vite @vitejs/plugin-react @tailwindcss/vite vite-tsconfig-paths
```

Remove Vite scripts from `package.json`:
- `dev:vite`
- `build:vite`
- `preview`

---

### Step 14 — Update `.env.example`

Remove `APP_API_URL` (no longer needed for auth — Next.js handles it internally).

Keep:
```env
MONGODB_URI=
JWT_SECRET=
TOKEN_CONTRACT_ADDRESS=
TOKEN_MINIMUM=
APP_WS_URL=ws://localhost:8788   # WebSocket server (still separate)
```

---

## Supabase

Supabase is **not used** in this project. No Supabase packages, no Supabase auth, no RLS. All authentication is JWT + MongoDB.

---

## What the `/server` Directory Does After Migration

The `/server` directory continues to run as a completely separate Node.js process (`pnpm run server:start`). Next.js does not replace it.

| Responsibility | Where |
|---|---|
| WebSocket game server | `server/aetheria-smart-contract/` |
| Worker scheduler (cron, gate sweeps) | `server/worker/` |
| Smart contract listener | `server/aetheria-smart-contract/lib/webhooks.ts` |
| Auth REST API | **Removed — replaced by Next.js Route Handlers** |

---

## Migration Checklist

- [x] Step 1 — Install Next.js, add scripts
  - `next` added via pnpm; `dev`, `build`, `start` scripts point to Next.js; Vite scripts kept as `dev:vite` / `build:vite` during transition.
- [x] Step 2 — Create `next.config.ts`
  - Created at project root with `serverActions.allowedOrigins` for localhost.
- [x] Step 3 — Update `tsconfig.json`
  - Replaced Vite-oriented config with Next.js-compatible settings. Added `@/components/*` and `@/app/*` path aliases alongside existing `@/*` (still pointing to `./src/*` during migration) and `@lib/*`.
- [x] Step 4 — Move `styles.css` → `app/globals.css`
  - Copied verbatim; updated `@source` directives to include `../app` and `../components` in addition to `../src`.
- [x] Step 5 — Create `app/layout.tsx`
  - Root layout wraps children in `QueryProvider → WalletProvider → AuthProvider`. Loads Cinzel + Inter from `next/font/google`. Added minimal `app/page.tsx` placeholder (to be replaced in Step 9).
- [x] Step 6 — Move providers to `components/providers/`
  - `components/providers/auth-provider.tsx` — rewrote imports to use relative `/api/auth/me` and `/api/auth/logout` fetches instead of TanStack `.functions.ts` files. Added `"use client"`.
  - `components/providers/wallet-provider.tsx` — replaced `import.meta.env.VITE_SOLANA_RPC_URL` with `process.env.NEXT_PUBLIC_SOLANA_RPC_URL`. Added `"use client"`.
  - `components/providers/query-provider.tsx` — new file. Added `"use client"`.
  - `components/ui/sonner.tsx` — copied from `src/components/ui/sonner.tsx` and added `"use client"` directive.
- [x] Step 7 — Create auth Route Handlers under `app/api/auth/`
  - `app/api/auth/login/route.ts` — POST: calls `loginPlayerAction`, sets session cookie, returns player JSON.
  - `app/api/auth/claim-username/route.ts` — POST: calls `claimUsernameAction`, returns updated player JSON.
  - `app/api/auth/gate/route.ts` — GET: calls `gateCheckServer`, returns `{ ok, stage }`.
  - `app/api/auth/me/route.ts` — GET: reads session cookie via `getSession`, returns player or 401.
  - `app/api/auth/logout/route.ts` — POST: delegates to `logoutServer` (clears cookie), returns 200.
- [x] Step 8 — Update client fetch calls to relative URLs
  - All five `.functions.ts` files (`-login`, `-claim-username`, `-gate`, `-me`, `-logout`) had `API_BASE = import.meta.env.APP_API_URL ?? "http://localhost:8787"` replaced with `API_BASE = ""` so all fetches are now relative-path calls.
- [x] Step 9 — Migrate all routes to `app/` pages
  - `app/page.tsx` — landing page (from `src/routes/index.tsx`): removed `createFileRoute`, TanStack `Link` → `next/link`, `useNavigate` → `useRouter`.
  - `app/login/page.tsx` — login / wallet-connect flow (from `src/routes/login.tsx`): same router swap, added `"use client"`.
  - `app/docs/page.tsx` — documentation page (from `src/routes/docs.tsx`): `"use client"`, router swapped.
  - `app/game/layout.tsx` — auth guard: server component that reads the session cookie via `getSession`; redirects to `/login` when unauthenticated.
  - `app/game/page.tsx` — main dashboard (from `src/routes/game/index.tsx`): `"use client"`, all TanStack router imports replaced.
  - `app/game/battles/page.tsx` — battles page (from `src/routes/game/battles.tsx`).
  - `app/game/leaderboard/page.tsx` — leaderboard page (from `src/routes/game/leaderboard.tsx`).
  - `app/game/logs/page.tsx` — activity logs page (from `src/routes/game/logs.tsx`).
  - `app/game/inventory/page.tsx` — inventory hub (from `src/routes/game/inventory.tsx`).
  - `app/game/quests/page.tsx` — daily missions page (from `src/routes/game/quests.tsx`).
  - `app/game/market/page.tsx` — marketplace (from `src/routes/game/market.tsx`).
  - `app/game/abyss/page.tsx` — trench boss carousel (from `src/routes/game/abyss.tsx`).
- [x] Step 10 — Move `src/components/` → `components/`
  - All `src/components/ui/*.tsx` files copied to `components/ui/` (44 files; `button.tsx` and `sonner.tsx` already present were skipped).
  - `components/game/GameShell.tsx` — rewrote `Link`/`useNavigate` from TanStack → `next/link` and `useRouter`/`usePathname` from `next/navigation`; active-link detection uses `usePathname`; `useAuth` import updated to `@/components/providers/auth-provider`; added `"use client"`.
  - `components/game/ShopDialog.tsx` — replaced Vite asset imports with `/assets/` public paths; swapped `<img>` for `next/image`; added `"use client"`.
  - `components/markdown-renderer.tsx` — copied verbatim (no router or browser APIs; server-component safe).
- [x] Step 11 — Move `src/hooks/` → `hooks/`
  - `hooks/use-mobile.tsx` — copied with `"use client"` directive added.
- [ ] Step 12 — (Optional) Replace fetch with Server Actions
- [x] Step 13 — Remove Vite artifacts
  - Deleted: `vite.config.ts`, `src/main.tsx`, `src/router.tsx`, `src/routeTree.gen.ts`.
  - Deleted: all of `src/routes/` (all pages now live in `app/`), all of `src/providers/` (now in `components/providers/`).
  - Removed `dev:vite`, `build:vite`, `preview` scripts from `package.json`.
  - Removed from `package.json` dependencies/devDependencies: `@tailwindcss/vite`, `@vitejs/plugin-react`, `vite`, `vite-tsconfig-paths`, `@tanstack/router-plugin`, `@tanstack/router-devtools`.
- [x] Step 14 — Update `.env.example`
  - Renamed copy instruction to `.env.local` (Next.js convention).
  - Replaced `VITE_SOLANA_RPC_URL` with `NEXT_PUBLIC_SOLANA_RPC_URL`.
  - Replaced `APP_WS_URL` with `NEXT_PUBLIC_WS_URL`.
  - Removed `APP_API_URL` and `API_PORT` (auth now handled by Next.js Route Handlers; no separate Express API port needed for auth).
