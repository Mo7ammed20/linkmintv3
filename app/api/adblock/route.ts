import { z } from "zod";
import { handleError, ok } from "@/lib/api";
import { getSetting, setSetting } from "@/lib/app-settings";
import {
  ADBLOCK_CONFIG_KEY,
  ADBLOCK_STATS_KEY,
  DEFAULT_ADBLOCK_CONFIG,
  EMPTY_ADBLOCK_STATS,
  normalizeConfig,
  dayKey,
  type AdblockStats,
} from "@/lib/adblock";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { value } = await getSetting(ADBLOCK_CONFIG_KEY, DEFAULT_ADBLOCK_CONFIG);
    const config = normalizeConfig(value);
    return ok({
      mode: config.mode,
      allowBypass: config.allowBypass,
      bypassLimit: config.bypassLimit,
      recheckSeconds: config.recheckSeconds,
      title: config.title,
      message: config.message,
      bypassLabel: config.bypassLabel,
    });
  } catch (e) {
    return handleError(e);
  }
}

const eventSchema = z.object({
  kind: z.enum(["check", "bypass", "recovered"]).default("check"),
  blocked: z.boolean().default(false),
  score: z.number().int().min(0).max(5).default(0),
});

function trimByDay(byDay: AdblockStats["byDay"]): AdblockStats["byDay"] {
  const keys = Object.keys(byDay).sort();
  if (keys.length <= 120) return byDay;
  const keep = keys.slice(keys.length - 120);
  const next: AdblockStats["byDay"] = {};
  for (const k of keep) next[k] = byDay[k];
  return next;
}

export async function POST(req: Request) {
  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      body = {};
    }
    const parsed = eventSchema.safeParse(body);
    const data = parsed.success ? parsed.data : eventSchema.parse({});

    const { value, missingTable } = await getSetting(ADBLOCK_STATS_KEY, EMPTY_ADBLOCK_STATS);
    if (missingTable) {
      return ok({ ok: true, recorded: false });
    }
    const stats: AdblockStats = { ...EMPTY_ADBLOCK_STATS, ...(value as AdblockStats) };
    stats.byDay = { ...(stats.byDay ?? {}) };
    const today = dayKey();
    if (!stats.byDay[today]) stats.byDay[today] = { blocked: 0, clean: 0 };

    if (data.kind === "bypass") {
      stats.bypasses += 1;
    } else if (data.kind === "recovered") {
      stats.recovered += 1;
    } else {
      stats.totalChecks += 1;
      if (data.blocked) {
        stats.blockedChecks += 1;
        stats.byDay[today].blocked += 1;
      } else {
        stats.cleanChecks += 1;
        stats.byDay[today].clean += 1;
      }
    }
    stats.byDay = trimByDay(stats.byDay);
    stats.updatedAt = Date.now();

    await setSetting(ADBLOCK_STATS_KEY, stats);
    return ok({ ok: true, recorded: true });
  } catch (e) {
    return handleError(e);
  }
}
