import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { handleError, ok, readJson } from "@/lib/api";
import { getSetting, setSetting } from "@/lib/app-settings";
import {
  ADBLOCK_CONFIG_KEY,
  ADBLOCK_STATS_KEY,
  DEFAULT_ADBLOCK_CONFIG,
  EMPTY_ADBLOCK_STATS,
  normalizeConfig,
  type AdblockStats,
} from "@/lib/adblock";

export const dynamic = "force-dynamic";

function migrationNotice() {
  return Response.json(
    {
      error:
        "AppSetting table is not in the database yet. Run `npx prisma migrate deploy` (production) or `npx prisma migrate dev` (local), then refresh.",
    },
    { status: 503 },
  );
}

export async function GET() {
  try {
    await requireAdmin();
    const cfg = await getSetting(ADBLOCK_CONFIG_KEY, DEFAULT_ADBLOCK_CONFIG);
    if (cfg.missingTable) return migrationNotice();
    const stats = await getSetting(ADBLOCK_STATS_KEY, EMPTY_ADBLOCK_STATS);
    const config = normalizeConfig(cfg.value);
    const s: AdblockStats = { ...EMPTY_ADBLOCK_STATS, ...(stats.value as AdblockStats) };
    const blockRate = s.totalChecks > 0 ? s.blockedChecks / s.totalChecks : 0;
    return ok({ config, stats: s, blockRate, needsMigration: false });
  } catch (e) {
    return handleError(e);
  }
}

const schema = z.object({
  mode: z.enum(["off", "monitor", "nag", "strict"]),
  allowBypass: z.boolean(),
  bypassLimit: z.number().int().min(0).max(10),
  recheckSeconds: z.number().int().min(3).max(60),
  title: z.string().max(160),
  message: z.string().max(1000),
  bypassLabel: z.string().max(80),
});

export async function PUT(req: Request) {
  try {
    await requireAdmin();
    const parsed = await readJson(req, schema);
    if (!parsed.ok) return parsed.res;
    const config = normalizeConfig(parsed.data);
    const res = await setSetting(ADBLOCK_CONFIG_KEY, config);
    if (res.missingTable) return migrationNotice();
    return ok({ config });
  } catch (e) {
    return handleError(e);
  }
}
