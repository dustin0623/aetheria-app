# LOVABLE_ARCHITECTURE.md

## Purpose

This document defines the required architecture for all applications generated using Lovable and TanStack Start.

The goal is to maintain a consistent architecture across all projects regardless of framework. Business logic must remain framework-agnostic and reusable.

This architecture is designed for:

- Lovable
- TanStack Start
- TypeScript
- MongoDB
- Mongoose
- Event-driven development
- AI-assisted code generation

## Core Philosophy

This architecture does **NOT** use a Service Layer. Business actions are represented by **Events**.

## Architecture Overview

TanStack Server Functions are not business logic — they are framework adapters.

Required flow:

```
TanStack Function
        ↓
      Event
        ↓
 Logic (optional)
        ↓
   Repository
        ↓
      Model
        ↓
     MongoDB
```

Worker runtime:

```
Worker → Event → Repository → Model
```

API runtime:

```
API Server → Event → Repository → Model
```

All runtimes share the same application layer.

## Technology Stack

- **Framework:** TanStack Start, React, TypeScript
- **UI:** TailwindCSS, shadcn/ui
- **Database:** MongoDB, Mongoose
- **Testing:** Vitest
- **Runtime:** Node.js

## Folder Structure

```
/src
├── routes
├── components
├── hooks
├── providers
└── styles

/lib
├── config
│    ├── config.ts
│    └── database.ts
├── modules
│    ├── users
│    │    ├── user.model.ts
│    │    ├── user.repository.ts
│    │    ├── user.logic.ts
│    │    ├── user.types.ts
│    │    └── user.test.ts
│    ├── products
│    ├── orders
│    └── payments
├── events
│    ├── register-user
│    │    ├── action.ts
│    │    └── test.ts
│    ├── login-user
│    ├── create-order
│    ├── cancel-order
│    └── create-product
├── utils
└── types

/server
├── worker
│    ├── index.ts
│    ├── jobs
│    └── scheduler
└── api
     ├── index.ts
     ├── routes
     └── middleware

/tests
```

## Runtime Architecture

### TanStack Runtime
Routes, pages, components, server functions. `npm run dev` / `npm run start`.

### Worker Runtime (optional)
Queue processing, scheduled jobs, email delivery, report generation, data sync, background processing. `npm run server:worker`.

### API Runtime (optional)
WebSockets, Socket.IO, realtime, streaming APIs, webhook processing. `npm run server:api`.

All runtimes share `/lib/config`, `/lib/modules`, `/lib/events`. Business logic must never be duplicated.

## Configuration Layer (`/lib/config`)

### config.ts
- Reads and validates environment variables
- Exports typed configuration
- **Only `config.ts` may access `process.env`**

```ts
export const config = {
  mongoUri: process.env.MONGO_URI!,
  jwtSecret: process.env.JWT_SECRET!,
};
```

### database.ts
- MongoDB connection management
- Caches and reuses connections
- Repositories MUST use this connection; duplicate connections are forbidden.

## Module Architecture (`/lib/modules`)

Every domain has its own module:

```
user.model.ts        — Mongoose schemas & models (no queries, no business logic)
user.repository.ts   — Only place that accesses MongoDB / Mongoose models
user.logic.ts        — Pure business logic (no DB, no API, no side effects)
user.types.ts        — DTOs, interfaces, request/response types
user.test.ts         — Vitest tests
```

Example repository:

```ts
export async function findUserByEmail(email: string) {
  await connectDatabase();
  return UserModel.findOne({ email });
}
```

## Event Architecture (`/lib/events`)

Events represent use-cases: `register-user`, `login-user`, `create-order`, `cancel-order`, etc.

```
register-user
├── action.ts
└── test.ts
```

Example `action.ts`:

```ts
import { findUserByEmail, createUser } from "@/lib/modules/users/user.repository";

export async function execute(input) {
  const existing = await findUserByEmail(input.email);
  if (existing) throw new Error("User already exists");
  return createUser(input);
}
```

Events coordinate repositories and logic. This is the application's use-case layer.

## TanStack Server Function Rules

Server Functions are adapters only — NOT business logic.

**Correct:**

```ts
import { createServerFn } from "@tanstack/react-start";
import { execute } from "@/lib/events/register-user/action";

export const registerUser = createServerFn()
  .handler(async ({ data }) => execute(data));
```

**Forbidden:**

```ts
export const registerUser = createServerFn()
  .handler(async ({ data }) => {
    const existing = await UserModel.findOne({ email: data.email });
    return UserModel.create(data);
  });
```

Server functions live next to routes: `/src/routes/auth/register.functions.ts`. They only validate input, call events, return results.

## Worker / API Runtime Rules

Workers and API runtimes MUST call Events, never repositories or models directly.

## React Component Rules

Components must never access repositories, models, or implement business workflows. Components are presentation only.

## Dependency Rules

**Allowed:**
- Event → Repository → Model
- Event → Logic
- Repository → Model

**Forbidden:**
- Component → Repository / Model
- Function → Repository / Model
- Logic → Repository / Model

## Testing Standards

- Framework: Vitest
- Test events, logic, and repositories where necessary
- Every important business workflow should have tests

## Package Scripts

```json
{
  "scripts": {
    "dev": "vinxi dev",
    "build": "vinxi build",
    "start": "vinxi start",
    "server:worker": "tsx server/worker/index.ts",
    "server:api": "tsx server/api/index.ts",
    "test": "vitest"
  }
}
```

## AI Generation Rules

1. Use TanStack Start
2. Use TypeScript
3. Use TailwindCSS
4. Use shadcn/ui
5. Use MongoDB with Mongoose
6. Use Events as use-cases
7. Never create `service.ts` files
8. Never place business logic inside `.functions.ts` files
9. Never access MongoDB outside repositories
10. Never access Mongoose models outside repositories
11. Never access `process.env` outside `config.ts`
12. Keep Server Functions thin
13. Keep Workers thin
14. Keep API Runtime thin
15. Use Vitest

## Design Philosophy

```
Models → Repositories → Events → Runtimes
```

Models define data. Repositories access data. Events implement business actions. Runtimes execute those actions. The framework is only an adapter — the business layer must remain framework-agnostic and reusable.
