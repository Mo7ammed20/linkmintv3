"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Wrench, Link2, Copy, Check, Calculator, Megaphone, Smartphone, Monitor, Tablet } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { formatCurrency, cn } from "@/lib/utils";

const CPM_BY_DEVICE: Record<"desktop" | "mobile" | "tablet", number> = {
  desktop: 3.4,
  mobile: 2.8,
  tablet: 2.4,
};

export function ToolsClient() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Wrench className="h-6 w-6 text-primary" /> Tools
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Build campaign-tracked links and forecast your earnings before you share.
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <UtmBuilder />
        <EarningsEstimator />
      </div>
    </div>
  );
}

function UtmBuilder() {
  const [base, setBase] = React.useState("https://example.com/page");
  const [source, setSource] = React.useState("instagram");
  const [medium, setMedium] = React.useState("social");
  const [campaign, setCampaign] = React.useState("summer_launch");
  const [term, setTerm] = React.useState("");
  const [content, setContent] = React.useState("");
  const [copied, setCopied] = React.useState(false);

  const url = React.useMemo(() => {
    let root = base.trim();
    if (!root) return "";
    if (!/^https?:\/\//i.test(root)) root = "https://" + root;
    try {
      const u = new URL(root);
      const set = (k: string, v: string) => {
        if (v.trim()) u.searchParams.set(k, v.trim());
      };
      set("utm_source", source);
      set("utm_medium", medium);
      set("utm_campaign", campaign);
      set("utm_term", term);
      set("utm_content", content);
      return u.toString();
    } catch {
      return "";
    }
  }, [base, source, medium, campaign, term, content]);

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Tracked URL copied");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy");
    }
  }

  const fields: Array<{ label: string; value: string; set: (v: string) => void; placeholder: string; required?: boolean }> = [
    { label: "Destination URL", value: base, set: setBase, placeholder: "https://your-site.com/page", required: true },
    { label: "Source (utm_source)", value: source, set: setSource, placeholder: "instagram, newsletter…" },
    { label: "Medium (utm_medium)", value: medium, set: setMedium, placeholder: "social, email, cpc…" },
    { label: "Campaign (utm_campaign)", value: campaign, set: setCampaign, placeholder: "summer_launch" },
    { label: "Term (utm_term)", value: term, set: setTerm, placeholder: "optional keyword" },
    { label: "Content (utm_content)", value: content, set: setContent, placeholder: "optional variant" },
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="space-y-4 p-5">
        <div className="flex items-center gap-2">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Megaphone className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold leading-tight">UTM campaign builder</h3>
            <p className="text-xs text-muted-foreground">Tag links so analytics shows where clicks come from.</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {fields.map((f) => (
            <div key={f.label} className={cn("space-y-1.5", f.label.startsWith("Destination") && "sm:col-span-2")}>
              <Label>{f.label}</Label>
              <Input value={f.value} placeholder={f.placeholder} onChange={(e) => f.set(e.target.value)} />
            </div>
          ))}
        </div>

        <div className="space-y-2 rounded-xl border border-border/50 bg-card/40 p-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
              <Link2 className="h-3.5 w-3.5" /> Tracked URL
            </span>
            <Button size="sm" variant="glass" onClick={copy} disabled={!url}>
              {copied ? <Check className="text-success" /> : <Copy />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <p className="break-all rounded-lg bg-background/60 p-2 font-mono text-xs text-foreground/90">
            {url || "Enter a valid destination URL above."}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Paste this into the shortener on your Links page to create a tracked Linkmint link.
          </p>
        </div>
      </Card>
    </motion.div>
  );
}

function EarningsEstimator() {
  const [clicks, setClicks] = React.useState(10000);
  const [mobilePct, setMobilePct] = React.useState(60);
  const [desktopPct, setDesktopPct] = React.useState(30);

  const tabletPct = Math.max(0, 100 - mobilePct - desktopPct);

  const split = {
    mobile: (clicks * mobilePct) / 100,
    desktop: (clicks * desktopPct) / 100,
    tablet: (clicks * tabletPct) / 100,
  };

  const earnings = {
    mobile: (split.mobile / 1000) * CPM_BY_DEVICE.mobile,
    desktop: (split.desktop / 1000) * CPM_BY_DEVICE.desktop,
    tablet: (split.tablet / 1000) * CPM_BY_DEVICE.tablet,
  };
  const total = earnings.mobile + earnings.desktop + earnings.tablet;

  const rows: Array<{ key: "mobile" | "desktop" | "tablet"; label: string; icon: React.ComponentType<{ className?: string }>; pct: number }> = [
    { key: "mobile", label: "Mobile", icon: Smartphone, pct: mobilePct },
    { key: "desktop", label: "Desktop", icon: Monitor, pct: desktopPct },
    { key: "tablet", label: "Tablet", icon: Tablet, pct: tabletPct },
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
      <Card className="space-y-4 p-5">
        <div className="flex items-center gap-2">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-accent/15 text-accent">
            <Calculator className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold leading-tight">Earnings estimator</h3>
            <p className="text-xs text-muted-foreground">Uses Linkmint&apos;s live CPM by device.</p>
          </div>
        </div>

        <div className="rounded-2xl border border-border/50 bg-gradient-to-br from-primary/10 to-accent/10 p-4 text-center">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Estimated revenue</p>
          <p className="mt-1 text-4xl font-bold tabular-nums">{formatCurrency(total)}</p>
          <p className="mt-1 text-xs text-muted-foreground">for {clicks.toLocaleString("en-US")} clicks</p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label>Monthly clicks</Label>
            <Badge variant="outline" className="tabular-nums">{clicks.toLocaleString("en-US")}</Badge>
          </div>
          <Slider value={[clicks]} min={100} max={500000} step={100} onValueChange={(v) => setClicks(v[0])} />
        </div>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5"><Smartphone className="h-3.5 w-3.5" /> Mobile</span>
              <span className="tabular-nums text-muted-foreground">{mobilePct}%</span>
            </div>
            <Slider value={[mobilePct]} min={0} max={100} step={5} onValueChange={(v) => setMobilePct(Math.min(v[0], 100 - desktopPct))} />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5"><Monitor className="h-3.5 w-3.5" /> Desktop</span>
              <span className="tabular-nums text-muted-foreground">{desktopPct}%</span>
            </div>
            <Slider value={[desktopPct]} min={0} max={100} step={5} onValueChange={(v) => setDesktopPct(Math.min(v[0], 100 - mobilePct))} />
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-border/50 bg-card/40 p-3">
          {rows.map((r) => {
            const Icon = r.icon;
            return (
              <div key={r.key} className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-muted-foreground">
                  <Icon className="h-4 w-4" /> {r.label}
                  <span className="text-[11px] text-muted-foreground/60">· {CPM_BY_DEVICE[r.key].toFixed(2)} CPM · {r.pct}%</span>
                </span>
                <span className="font-medium tabular-nums">{formatCurrency(earnings[r.key])}</span>
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-muted-foreground">
          Estimates only. Actual revenue depends on geography, fill rate, and visitor engagement.
        </p>
      </Card>
    </motion.div>
  );
}
