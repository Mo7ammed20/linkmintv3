"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  Save,
  RefreshCcw,
  Eye,
  Ban,
  Activity,
  TrendingDown,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  Megaphone,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  DEFAULT_ADBLOCK_CONFIG,
  EMPTY_ADBLOCK_STATS,
  type AdblockConfig,
  type AdblockMode,
  type AdblockStats,
} from "@/lib/adblock";

const AVG_VALUE_PER_VISIT = 0.0028;

const MODE_INFO: Record<AdblockMode, { label: string; desc: string; tone: string }> = {
  off: { label: "Off", desc: "Detection disabled. Ads load normally, no prompt is ever shown.", tone: "text-muted-foreground" },
  monitor: { label: "Monitor", desc: "Silently detect and log for analytics. Visitors are never interrupted.", tone: "text-chart-2" },
  nag: { label: "Nag", desc: "Show a dismissible prompt, but visitors can still continue.", tone: "text-warning" },
  strict: { label: "Strict", desc: "Block the redirect until the ad blocker is disabled. Best for revenue.", tone: "text-success" },
};

const MODES: AdblockMode[] = ["off", "monitor", "nag", "strict"];

function fmtInt(n: number): string {
  return new Intl.NumberFormat("en-US").format(n);
}

function fmtMoney(n: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
}

export function AdminAdblock() {
  const [config, setConfig] = React.useState<AdblockConfig>(DEFAULT_ADBLOCK_CONFIG);
  const [stats, setStats] = React.useState<AdblockStats>(EMPTY_ADBLOCK_STATS);
  const [blockRate, setBlockRate] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [needsMigration, setNeedsMigration] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/adblock", { cache: "no-store" });
      if (res.status === 503) {
        setNeedsMigration(true);
        return;
      }
      if (!res.ok) throw new Error(`Failed (${res.status})`);
      const data = (await res.json()) as {
        config: AdblockConfig;
        stats: AdblockStats;
        blockRate: number;
      };
      setNeedsMigration(false);
      setConfig({ ...DEFAULT_ADBLOCK_CONFIG, ...data.config });
      setStats({ ...EMPTY_ADBLOCK_STATS, ...data.stats });
      setBlockRate(data.blockRate ?? 0);
    } catch (e) {
      toast.error("Could not load anti-adblock settings", {
        description: e instanceof Error ? e.message : "Unknown error",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const id = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(id);
  }, [load]);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/adblock", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(config),
      });
      if (res.status === 503) {
        setNeedsMigration(true);
        throw new Error("Database table missing — run the migration first.");
      }
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(d.error || `Save failed (${res.status})`);
      }
      toast.success("Anti-adblock settings saved", {
        description: `Mode is now “${MODE_INFO[config.mode].label}”. Live on /r/[code] immediately.`,
      });
    } catch (e) {
      toast.error("Save failed", { description: e instanceof Error ? e.message : "Unknown error" });
    } finally {
      setSaving(false);
    }
  }

  const revenueAtRisk = stats.blockedChecks * AVG_VALUE_PER_VISIT;
  const recovered = stats.recovered;
  const days = Object.keys(stats.byDay).sort().slice(-14);
  const maxDay = Math.max(1, ...days.map((d) => stats.byDay[d].blocked + stats.byDay[d].clean));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 text-primary">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold leading-tight">Anti-AdBlock</h2>
            <p className="text-xs text-muted-foreground">
              Protect ad revenue on the redirect page with configurable detection.
            </p>
          </div>
        </div>
        <Button variant="glass" size="sm" onClick={() => void load()} disabled={loading}>
          {loading ? <Loader2 className="animate-spin" /> : <RefreshCcw />}
          Refresh
        </Button>
      </div>

      {needsMigration ? (
        <Card className="border-warning/40 bg-warning/5 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            <div className="min-w-0 text-sm">
              <p className="font-medium">One-time database setup required</p>
              <p className="mt-1 text-muted-foreground">
                The <code className="rounded bg-card/60 px-1">AppSetting</code> table is not in your database yet. Run{" "}
                <code className="rounded bg-card/60 px-1">npx prisma migrate deploy</code> (production) or{" "}
                <code className="rounded bg-card/60 px-1">npx prisma migrate dev</code> (local), then click Refresh.
              </p>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Activity} label="Total checks" value={fmtInt(stats.totalChecks)} tone="text-chart-2" />
        <StatCard
          icon={TrendingDown}
          label="Block rate"
          value={`${(blockRate * 100).toFixed(1)}%`}
          tone="text-warning"
        />
        <StatCard icon={Ban} label="Blocked visits" value={fmtInt(stats.blockedChecks)} tone="text-destructive" />
        <StatCard
          icon={CheckCircle2}
          label="Recovered"
          value={fmtInt(recovered)}
          tone="text-success"
          hint="Disabled blocker after prompt"
        />
      </div>

      <Card className="overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b border-border/50 px-4 py-3">
          <TrendingDown className="h-4 w-4 text-warning" />
          <p className="text-sm font-medium">Estimated revenue at risk</p>
          <Badge variant="outline" className="ml-auto text-[10px]">
            est. @ {fmtMoney(AVG_VALUE_PER_VISIT)}/visit
          </Badge>
        </div>
        <div className="grid gap-4 p-4 sm:grid-cols-[200px_1fr] sm:items-center">
          <div>
            <p className="text-3xl font-bold tabular-nums text-warning">{fmtMoney(revenueAtRisk)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Across {fmtInt(stats.blockedChecks)} blocked visits. Strict mode recovers most of this.
            </p>
          </div>
          <div>
            {days.length === 0 ? (
              <p className="text-xs text-muted-foreground">No detection data yet.</p>
            ) : (
              <div className="flex h-20 items-end gap-1">
                {days.map((d) => {
                  const day = stats.byDay[d];
                  const total = day.blocked + day.clean;
                  return (
                    <div key={d} className="group flex flex-1 flex-col items-center gap-1" title={`${d}: ${day.blocked} blocked / ${day.clean} clean`}>
                      <div className="flex h-16 w-full flex-col justify-end overflow-hidden rounded-sm bg-card/50">
                        <div
                          className="w-full bg-destructive/70"
                          style={{ height: `${(day.blocked / maxDay) * 100}%` }}
                        />
                        <div
                          className="w-full bg-success/60"
                          style={{ height: `${(day.clean / maxDay) * 100}%` }}
                        />
                      </div>
                      <span className="text-[8px] tabular-nums text-muted-foreground/60">{total}</span>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="mt-2 flex items-center gap-4 text-[10px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-destructive/70" /> Blocked
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-success/60" /> Clean
              </span>
            </div>
          </div>
        </div>
      </Card>

      <Card className="space-y-5 p-5">
        <div className="space-y-2">
          <Label>Detection mode</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {MODES.map((m) => {
              const active = config.mode === m;
              return (
                <button
                  key={m}
                  onClick={() => setConfig((c) => ({ ...c, mode: m }))}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-all",
                    active
                      ? "border-primary/60 bg-primary/5 shadow-[0_0_0_3px_color-mix(in_oklch,var(--primary)_10%,transparent)]"
                      : "border-border/50 bg-card/30 hover:border-border",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className={cn("text-sm font-semibold", MODE_INFO[m].tone)}>{MODE_INFO[m].label}</span>
                    {active ? <ShieldCheck className="h-4 w-4 text-primary" /> : null}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{MODE_INFO[m].desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-xl border border-border/50 bg-card/30 p-3 sm:col-span-1">
            <div className="min-w-0">
              <p className="text-sm font-medium">Allow bypass</p>
              <p className="text-[11px] text-muted-foreground">Let visitors continue anyway.</p>
            </div>
            <Switch
              checked={config.allowBypass}
              onCheckedChange={(v) => setConfig((c) => ({ ...c, allowBypass: v }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bypassLimit">Bypass limit / session</Label>
            <Input
              id="bypassLimit"
              type="number"
              min={0}
              max={10}
              value={config.bypassLimit}
              disabled={!config.allowBypass}
              onChange={(e) => setConfig((c) => ({ ...c, bypassLimit: Number(e.target.value) || 0 }))}
            />
            <p className="text-[10px] text-muted-foreground">0 = unlimited</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="recheck">Re-check every (s)</Label>
            <Input
              id="recheck"
              type="number"
              min={3}
              max={60}
              value={config.recheckSeconds}
              onChange={(e) => setConfig((c) => ({ ...c, recheckSeconds: Number(e.target.value) || 8 }))}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="title">Prompt title</Label>
            <Input
              id="title"
              value={config.title}
              maxLength={160}
              onChange={(e) => setConfig((c) => ({ ...c, title: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bypassLabel">Bypass button label</Label>
            <Input
              id="bypassLabel"
              value={config.bypassLabel}
              maxLength={80}
              onChange={(e) => setConfig((c) => ({ ...c, bypassLabel: e.target.value }))}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="message">Prompt message</Label>
          <Textarea
            id="message"
            rows={3}
            value={config.message}
            maxLength={1000}
            onChange={(e) => setConfig((c) => ({ ...c, message: e.target.value }))}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="gradient" onClick={() => void save()} disabled={saving || needsMigration}>
            {saving ? <Loader2 className="animate-spin" /> : <Save />}
            Save settings
          </Button>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Megaphone className="h-3.5 w-3.5" />
            Current mode:
            <Badge variant="outline" className={cn("ml-1", MODE_INFO[config.mode].tone)}>
              {MODE_INFO[config.mode].label}
            </Badge>
          </span>
        </div>
      </Card>

      <Card className="flex items-start gap-3 border-border/50 bg-card/30 p-4">
        <Eye className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <p className="text-xs leading-relaxed text-muted-foreground">
          Detection uses three independent signals (a bait element, a network probe to a known ad host, and a script
          probe). A visitor is flagged only when the evidence is strong, which keeps false positives low. The redirect
          destination is always protected server-side, so this layer focuses on recovering ad impressions.
        </p>
      </Card>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  tone: string;
  hint?: string;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="p-4">
        <div className="flex items-center gap-2">
          <Icon className={cn("h-4 w-4", tone)} />
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
        <p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>
        {hint ? <p className="mt-0.5 text-[10px] text-muted-foreground/70">{hint}</p> : null}
      </Card>
    </motion.div>
  );
}
