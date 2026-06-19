export type AdblockMode = "off" | "monitor" | "nag" | "strict";

export interface AdblockConfig {
  mode: AdblockMode;
  allowBypass: boolean;
  bypassLimit: number;
  recheckSeconds: number;
  title: string;
  message: string;
  bypassLabel: string;
}

export const ADBLOCK_CONFIG_KEY = "adblock.config";
export const ADBLOCK_STATS_KEY = "adblock.stats";

export const DEFAULT_ADBLOCK_CONFIG: AdblockConfig = {
  mode: "strict",
  allowBypass: false,
  bypassLimit: 0,
  recheckSeconds: 8,
  title: "Ad blocker detected",
  message:
    "Linkmint stays free thanks to a few non-intrusive ads on this page. They fund the creators whose links you follow. Please disable your ad blocker (or pause it for this site) to continue — it only takes a second.",
  bypassLabel: "Continue without supporting",
};

export interface AdblockStats {
  totalChecks: number;
  blockedChecks: number;
  cleanChecks: number;
  bypasses: number;
  recovered: number;
  byDay: Record<string, { blocked: number; clean: number }>;
  updatedAt: number;
}

export const EMPTY_ADBLOCK_STATS: AdblockStats = {
  totalChecks: 0,
  blockedChecks: 0,
  cleanChecks: 0,
  bypasses: 0,
  recovered: 0,
  byDay: {},
  updatedAt: 0,
};

export function normalizeConfig(input: unknown): AdblockConfig {
  const base = { ...DEFAULT_ADBLOCK_CONFIG };
  if (!input || typeof input !== "object") return base;
  const o = input as Record<string, unknown>;
  const modes: AdblockMode[] = ["off", "monitor", "nag", "strict"];
  if (typeof o.mode === "string" && modes.includes(o.mode as AdblockMode)) {
    base.mode = o.mode as AdblockMode;
  }
  if (typeof o.allowBypass === "boolean") base.allowBypass = o.allowBypass;
  if (typeof o.bypassLimit === "number" && Number.isFinite(o.bypassLimit)) {
    base.bypassLimit = Math.max(0, Math.min(10, Math.floor(o.bypassLimit)));
  }
  if (typeof o.recheckSeconds === "number" && Number.isFinite(o.recheckSeconds)) {
    base.recheckSeconds = Math.max(3, Math.min(60, Math.floor(o.recheckSeconds)));
  }
  if (typeof o.title === "string" && o.title.trim()) base.title = o.title.slice(0, 160);
  if (typeof o.message === "string" && o.message.trim()) base.message = o.message.slice(0, 1000);
  if (typeof o.bypassLabel === "string" && o.bypassLabel.trim()) {
    base.bypassLabel = o.bypassLabel.slice(0, 80);
  }
  return base;
}

export function dayKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}
