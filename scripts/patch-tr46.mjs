#!/usr/bin/env node
// tr46 ships `require("punycode/")` (trailing slash). Rolldown's Cloudflare/nitro
// build can't resolve that specifier (unenv shim maps it to a path-as-directory).
// Rewrite both nested copies to plain `"punycode"` so the build is durable
// across reinstalls. Safe no-op if already patched.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const targets = [
  "node_modules/tr46/index.js",
  "node_modules/mongodb-connection-string-url/node_modules/whatwg-url/node_modules/tr46/index.js",
];

for (const file of targets) {
  if (!existsSync(file)) continue;
  const src = readFileSync(file, "utf8");
  if (!src.includes('require("punycode/")')) continue;
  writeFileSync(file, src.replace(/require\("punycode\/"\)/g, 'require("punycode")'));
  console.log(`[patch-tr46] patched ${file}`);
}