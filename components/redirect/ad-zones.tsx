"use client";

import * as React from "react";
import { Megaphone, Eye, EyeOff, RefreshCcw, Code2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AdZone {
  id: string;
  label: string;
  width: number;
  height: number;
  position?: string;
  global?: boolean;
}

export const AD_ZONES: AdZone[] = [
  { id: "zone1", label: "Leaderboard", width: 728, height: 90, position: "Top banner" },
  { id: "zone2", label: "Large Rectangle", width: 336, height: 280, position: "Right column · top" },
  { id: "zone3", label: "Medium Rectangle", width: 300, height: 250, position: "Left column · under countdown" },
  { id: "zone4", label: "Half Page", width: 300, height: 600, position: "Right column · bottom" },
  { id: "zone5", label: "Mobile Banner", width: 320, height: 50, position: "Bottom strip · mobile only" },
  { id: "zone6", label: "Wide Skyscraper", width: 160, height: 600, position: "Sidebar · alternate" },
  { id: "zone7", label: "Pop-under", width: 0, height: 0, position: "Global · fires on redirect", global: true },
  { id: "zone8", label: "Social Bar", width: 0, height: 0, position: "Global · top/bottom bar", global: true },
];

const IFRAME_SANDBOX =
  "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-top-navigation-by-user-activation";

interface PlacementData {
  code: string;
  active: boolean;
}

let placementPromise: Promise<Record<string, PlacementData>> | null = null;
const placementCache = new Map<string, PlacementData>();

async function loadAllPlacements(): Promise<Record<string, PlacementData>> {
  if (!placementPromise) {
    placementPromise = (async () => {
      try {
        const res = await fetch(`/api/ads/placements`, { cache: "no-store" });
        if (!res.ok) return {};
        const data = (await res.json()) as {
          zones?: Record<string, { code: string; active: boolean }>;
        };
        const all = data.zones ?? {};
        const out: Record<string, PlacementData> = {};
        for (const id of Object.keys(all)) {
          out[id] = { code: all[id].code, active: all[id].active };
          placementCache.set(id, out[id]);
        }
        return out;
      } catch {
        return {};
      }
    })();
  }
  return placementPromise;
}

async function fetchPlacement(zoneId: string): Promise<PlacementData> {
  if (placementCache.has(zoneId)) return placementCache.get(zoneId)!;
  const all = await loadAllPlacements();
  const found = all[zoneId] ?? { code: "", active: false };
  placementCache.set(zoneId, found);
  return found;
}

export function clearAdPlacementCache(): void {
  placementCache.clear();
  placementPromise = null;
}

function buildSrcDoc(code: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer-when-downgrade"><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}body{display:flex;align-items:center;justify-content:center}</style></head><body>${code}</body></html>`;
}

export function AdZoneById({ id, step }: { id: string; step: number }) {
  const zone = AD_ZONES.find((z) => z.id === id);
  if (!zone) return null;
  if (zone.global) return <GlobalAdSlot zone={zone} step={step} />;
  return <AdSlot zone={zone} step={step} />;
}

export function AdZones({ step }: { step: number }) {
  return (
    <div className="space-y-4">
      <AdSlot zone={AD_ZONES[0]} step={step} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto]">
        <AdSlot zone={AD_ZONES[1]} step={step} />
        <div className="space-y-4">
          <AdSlot zone={AD_ZONES[2]} step={step} />
          <AdSlot zone={AD_ZONES[3]} step={step} />
        </div>
      </div>
      <AdSlot zone={AD_ZONES[4]} step={step} />
    </div>
  );
}

export function AdSlot({ zone, step }: { zone: AdZone; step: number }) {
  const [placement, setPlacement] = React.useState<PlacementData | null>(null);
  const [status, setStatus] = React.useState<"loading" | "loaded" | "empty">("loading");

  React.useEffect(() => {
    let cancelled = false;
    const id = window.setTimeout(async () => {
      const data = await fetchPlacement(zone.id);
      if (cancelled) return;
      setPlacement(data);
      setStatus(data.active && data.code.trim() ? "loaded" : "empty");
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [zone.id]);

  const showAd = status === "loaded" && Boolean(placement?.code.trim());
  const srcDoc = showAd ? buildSrcDoc(placement!.code) : undefined;

  return (
    <div
      id={`ad-step${step + 1}-${zone.id}`}
      data-step={step + 1}
      data-zone={zone.id}
      data-size={`${zone.width}x${zone.height}`}
      data-status={status}
      data-ad-loaded={showAd ? "1" : "0"}
      className={cn(
        "group relative mx-auto w-full overflow-hidden rounded-2xl border bg-card/30 backdrop-blur-sm transition-colors",
        showAd ? "border-border/40" : "border-dashed border-primary/30",
      )}
      style={{
        maxWidth: zone.width || undefined,
        height: zone.height || undefined,
        minHeight: zone.height || 90,
      }}
      aria-label={`Advertisement: ${zone.label}`}
    >
      <div className="pointer-events-none absolute left-2 top-2 z-10 inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/70 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wider text-muted-foreground backdrop-blur-sm">
        <Megaphone className="h-2.5 w-2.5" />
        Ad · {zone.width ? `${zone.width}×${zone.height}` : "Global"}
        {status === "loaded" ? (
          <span className="ml-0.5 inline-flex items-center gap-0.5 text-success">
            <Eye className="h-2.5 w-2.5" /> live
          </span>
        ) : status === "empty" ? (
          <span className="ml-0.5 inline-flex items-center gap-0.5 text-warning">
            <EyeOff className="h-2.5 w-2.5" /> empty
          </span>
        ) : (
          <span className="ml-0.5 inline-flex items-center gap-0.5 text-muted-foreground">
            <RefreshCcw className="h-2.5 w-2.5 animate-spin" /> loading
          </span>
        )}
      </div>

      {showAd ? (
        <iframe
          key={`${zone.id}-${placement!.code.length}`}
          title={`ad-${zone.id}`}
          srcDoc={srcDoc}
          sandbox={IFRAME_SANDBOX}
          scrolling="no"
          loading="eager"
          className="h-full w-full border-0"
          style={{ width: "100%", height: "100%", display: "block" }}
          onLoad={(e) => {
            e.currentTarget.parentElement?.setAttribute("data-ad-loaded", "1");
          }}
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-4 text-center">
          {status === "loading" ? (
            <p className="text-xs font-medium text-muted-foreground">Loading ad placement…</p>
          ) : (
            <>
              <Code2 className="h-4 w-4 text-muted-foreground/50" />
              <p className="text-[11px] font-medium text-muted-foreground">No ad configured</p>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60">
                {zone.width ? `${zone.width} × ${zone.height}` : "Global"} · {zone.label}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function GlobalAdSlot({ zone, step }: { zone: AdZone; step: number }) {
  const [code, setCode] = React.useState("");
  const hostRef = React.useRef<HTMLDivElement>(null);
  const injectedRef = React.useRef(false);

  React.useEffect(() => {
    let cancelled = false;
    const id = window.setTimeout(async () => {
      const data = await fetchPlacement(zone.id);
      if (cancelled) return;
      if (data.active && data.code.trim()) setCode(data.code);
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [zone.id]);

  React.useEffect(() => {
    if (!code || injectedRef.current) return;
    const host = hostRef.current;
    if (!host) return;
    injectedRef.current = true;
    const wrapper = document.createElement("div");
    wrapper.innerHTML = code;
    const scripts = Array.from(wrapper.querySelectorAll("script"));
    scripts.forEach((old) => old.remove());
    host.appendChild(wrapper);
    scripts.forEach((old) => {
      const fresh = document.createElement("script");
      for (const attr of Array.from(old.attributes)) {
        fresh.setAttribute(attr.name, attr.value);
      }
      if (!old.src && old.textContent) fresh.text = old.textContent;
      document.body.appendChild(fresh);
    });
  }, [code]);

  return (
    <div
      id={`ad-step${step + 1}-${zone.id}`}
      data-zone={zone.id}
      data-size="global"
      data-ad-loaded={code ? "1" : "0"}
      className="hidden"
      aria-hidden="true"
    >
      <div ref={hostRef} />
    </div>
  );
}

export function GlobalAdSlots({ step }: { step: number }) {
  return (
    <>
      <GlobalAdSlot zone={AD_ZONES[6]} step={step} />
      <GlobalAdSlot zone={AD_ZONES[7]} step={step} />
    </>
  );
}
