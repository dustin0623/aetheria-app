#!/usr/bin/env node
/**
 * Architecture lint — measures violations of the canonical architecture
 * defined in docs/nextjs-architecture.md.
 *
 * It does NOT fail the build (yet). It walks the source tree and prints a
 * count for each forbidden pattern so progress through the remediation plan
 * (docs/architecture-fix-plan.md) is measurable.
 *
 * Categories:
 *   1. process.env read outside lib/config/config.ts
 *   2. model imports (*model.server / *models.server) outside repository.server.ts
 *   3. repository imports inside app/, components/, server/
 *   4. stale lib/modules/auth/ imports (auth was moved to lib/shared/auth/ in Phase 4)
 *   5. imports from deleted legacy multi-collection folders (nft/, quests/, marketplace/)
 *      that were split into single-collection modules in Phase 3
 *
 * Usage:  node scripts/arch-lint.mjs
 * Exit code is always 0 unless --strict is passed, in which case a non-zero
 * total fails the process (useful as a CI guard once counts reach 0).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..");
const STRICT = process.argv.includes("--strict");

const SCAN_DIRS = ["app", "components", "lib", "server"];
const IGNORE_DIRS = new Set(["node_modules", ".next", "dist", ".git"]);
const SOURCE_EXT = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".mjs", ".jsx"]);

/** Recursively collect source files under the scan dirs. */
function collect(dir, out) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      collect(full, out);
    } else {
      const dot = entry.lastIndexOf(".");
      if (dot !== -1 && SOURCE_EXT.has(entry.slice(dot))) out.push(full);
    }
  }
  return out;
}

const files = [];
for (const d of SCAN_DIRS) collect(join(ROOT, d), files);

const toRel = (f) => relative(ROOT, f).split(sep).join("/");

// ── Category 1: process.env outside config.ts ──────────────────────────────
const CONFIG_FILE = "lib/config/config.ts";
const envHits = [];
// ── Category 2: model imports outside repository.server.ts ─────────────────
const modelImportHits = [];
const MODEL_IMPORT_RE = /from\s+['"][^'"]*models?\.server['"]/;
// ── Category 3: repository imports inside app/, components/, server/ ────────
const repoImportHits = [];
const REPO_IMPORT_RE = /from\s+['"][^'"]*repository\.server['"]/;
const CALLER_PREFIXES = ["app/", "components/", "server/"];
// ── Category 4: stale lib/modules/auth/ imports (moved to lib/shared/auth/) ─
const staleAuthHits = [];
const STALE_AUTH_RE = /from\s+['"][^'"]*(?:modules\/auth|@lib\/modules\/auth)[^'"]*['"]/;
// ── Category 5: imports from deleted legacy multi-collection folders ─────────
//    nft/, quests/, marketplace/ were split into single-collection modules in
//    Phase 3 and their root model/repository files deleted in Phase 6.
const legacyFolderHits = [];
const LEGACY_FOLDER_RE =
  /from\s+['"][^'"]*modules\/(?:nft|quests|marketplace)\/(?:models?|repository)\.server['"]/;

for (const file of files) {
  const rel = toRel(file);
  const text = readFileSync(file, "utf8");
  const lines = text.split("\n");

  lines.forEach((line, i) => {
    const ln = i + 1;

    // 1. process.env (skip the one allowed file).
    //    Exception: `NEXT_PUBLIC_*` reads are build-time-inlined client
    //    constants. They cannot be routed through the server-only config.ts
    //    (which references secrets + uses throwing getters), so a client
    //    component reading a NEXT_PUBLIC_ var is the documented, allowed
    //    Next.js mechanism — not a violation.
    if (
      rel !== CONFIG_FILE &&
      /process\.env/.test(line) &&
      !/process\.env\.NEXT_PUBLIC_/.test(line)
    ) {
      envHits.push(`${rel}:${ln}`);
    }

    // 2. model imports (allowed only inside repository.server.ts and the model file itself)
    if (
      MODEL_IMPORT_RE.test(line) &&
      !rel.endsWith("repository.server.ts") &&
      !/models?\.server\.ts$/.test(rel)
    ) {
      modelImportHits.push(`${rel}:${ln}`);
    }

    // 3. repository imports inside caller layers
    if (REPO_IMPORT_RE.test(line) && CALLER_PREFIXES.some((p) => rel.startsWith(p))) {
      repoImportHits.push(`${rel}:${ln}`);
    }

    // 4. stale modules/auth/ imports (auth relocated to shared/auth/ in Phase 4)
    if (STALE_AUTH_RE.test(line)) {
      staleAuthHits.push(`${rel}:${ln}`);
    }

    // 5. imports from deleted legacy multi-collection root files
    if (LEGACY_FOLDER_RE.test(line)) {
      legacyFolderHits.push(`${rel}:${ln}`);
    }
  });
}

function report(title, hits) {
  console.log(`\n${title}: ${hits.length}`);
  for (const h of hits) console.log(`  - ${h}`);
}

console.log("════════════════════════════════════════════════════════");
console.log(" Architecture lint  (docs/architecture-fix-plan.md)");
console.log("════════════════════════════════════════════════════════");

report("1. process.env outside config.ts", envHits);
report("2. model imports outside repository.server.ts", modelImportHits);
report("3. repository imports in app/ components/ server/", repoImportHits);
report("4. stale lib/modules/auth/ imports (use lib/shared/auth/)", staleAuthHits);
report("5. imports from deleted legacy nft/quests/marketplace/ root files", legacyFolderHits);

const total =
  envHits.length +
  modelImportHits.length +
  repoImportHits.length +
  staleAuthHits.length +
  legacyFolderHits.length;
console.log("\n────────────────────────────────────────────────────────");
console.log(` TOTAL violations: ${total}`);
console.log("────────────────────────────────────────────────────────");

if (STRICT && total > 0) process.exit(1);
