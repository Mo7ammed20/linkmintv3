#!/usr/bin/env node
// scripts/with-placeholder-env.mjs
//
// Runs a command (e.g. `prisma generate`) after making sure a DATABASE_URL
// exists. On Vercel the real DATABASE_URL is used; locally/CI without a DB a
// harmless placeholder is injected so `prisma generate` can run.
//
// Usage: node scripts/with-placeholder-env.mjs prisma generate

import { spawn } from "node:child_process";

const PLACEHOLDER_DB =
  "postgresql://placeholder:placeholder@localhost:5432/placeholder";

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error("Usage: node scripts/with-placeholder-env.mjs <command> [...args]");
  process.exit(1);
}

const env = { ...process.env };
if (!env.DATABASE_URL || env.DATABASE_URL.trim() === "") {
  env.DATABASE_URL = PLACEHOLDER_DB;
  console.log("[with-placeholder-env] DATABASE_URL not set, using placeholder for this command.");
}

const [command, ...rest] = args;
const child = spawn(command, rest, {
  stdio: "inherit",
  env,
  shell: process.platform === "win32",
});

child.on("error", (err) => {
  console.error(`[with-placeholder-env] Failed to start "${command}":`, err.message);
  process.exit(1);
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
