"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldAlert, RefreshCcw, Loader2, CheckCircle2, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { detectAdblock } from "@/components/redirect/adblock-detect";
import {
  DEFAULT_ADBLOCK_CONFIG,
  type AdblockConfig,
  type AdblockMode,
} from "@/lib/adblock";

type Phase = "checking" | "ok" | "blocked";

const BYPASS_KEY = "linkmint.adblock.bypasses";

function reportEvent(kind: "check" | "bypass" | "recovered", blocked = false, score = 0): void {
  void fetch("/api/adblock", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ kind, blocked, score }),
    keepalive: true,
  }).catch(() => {});
}

function readBypassCount(): number {
  if (typeof window === "undefined") return 0;
  const raw = window.sessionStorage.getItem(BYPASS_KEY);
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function AdblockShield({
  children,
  onBlockedChange,
}: {
  children: React.ReactNode;
  onBlockedChange?: (blocked: boolean) => void;
}) {
  const [config, setConfig] = React.useState<AdblockConfig>(DEFAULT_ADBLOCK_CONFIG);
  const [phase, setPhase] = React.useState<Phase>("checking");
  const [rechecking, setRechecking] = React.useState(false);
  const [bypasses, setBypasses] = React.useState<number>(() => readBypassCount());
  const startedRef = React.useRef(false);
  const modeRef = React.useRef<AdblockMode>(DEFAULT_ADBLOCK_CONFIG.mode);

  const emitBlocked = React.useCallback(
    (blocked: boolean) => {
      onBlockedChange?.(blocked);
    },
    [onBlockedChange],
  );

  const runCheck = React.useCallback(
    async (isRecheck: boolean) => {
      const mode = modeRef.current;
      const result = await detectAdblock();
      reportEvent("check", result.blocked, result.score);

      if (mode === "off" || mode === "monitor") {
        setPhase("ok");
        emitBlocked(false);
        return;
      }

      if (result.blocked) {
        setPhase("blocked");
        emitBlocked(true);
      } else {
        if (isRecheck) reportEvent("recovered");
        setPhase("ok");
        emitBlocked(false);
      }
    },
    [emitBlocked],
  );

  React.useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    if (typeof window === "undefined") return;

    let cancelled = false;
    (async () => {
      let cfg = DEFAULT_ADBLOCK_CONFIG;
      try {
        const res = await fetch("/api/adblock", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as Partial<AdblockConfig>;
          cfg = { ...DEFAULT_ADBLOCK_CONFIG, ...data };
        }
      } catch {
        // fall back to defaults
      }
      if (cancelled) return;
      modeRef.current = cfg.mode;
      setConfig(cfg);

      if (cfg.mode === "off") {
        setPhase("ok");
        emitBlocked(false);
        return;
      }
      window.setTimeout(() => {
        if (!cancelled) void runCheck(false);
      }, 600);
    })();

    return () => {
      cancelled = true;
    };
  }, [runCheck, emitBlocked]);

  React.useEffect(() => {
    if (phase !== "blocked") return;
    const interval = window.setInterval(() => {
      void runCheck(true);
    }, config.recheckSeconds * 1000);
    return () => window.clearInterval(interval);
  }, [phase, config.recheckSeconds, runCheck]);

  async function handleRecheck() {
    setRechecking(true);
    await runCheck(true);
    setRechecking(false);
  }

  function handleBypass() {
    const next = bypasses + 1;
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(BYPASS_KEY, String(next));
    }
    setBypasses(next);
    reportEvent("bypass");
    setPhase("ok");
    emitBlocked(false);
  }

  const bypassAvailable =
    config.allowBypass && (config.bypassLimit === 0 || bypasses < config.bypassLimit);

  return (
    <>
      {children}
      <AnimatePresence>
        {phase === "blocked" ? (
          <motion.div
            key="shield"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-xl"
            style={{ background: "color-mix(in oklch, var(--background) 78%, transparent)" }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="adblock-title"
          >
            <div
              className="pointer-events-none absolute inset-0 -z-10 opacity-70"
              style={{
                background:
                  "radial-gradient(60% 50% at 50% 0%, var(--aurora-1), transparent), radial-gradient(50% 50% at 100% 100%, var(--aurora-3), transparent)",
              }}
            />
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="glass w-full max-w-lg overflow-hidden rounded-3xl border border-border/60 p-6 shadow-2xl sm:p-8"
            >
              <div className="mb-5 flex items-center justify-between">
                <Logo />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/30 bg-warning/10 px-2.5 py-1 text-[11px] font-medium text-warning">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Ad blocker
                </span>
              </div>

              <div className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/25 to-accent/25 text-primary">
                <ShieldAlert className="h-7 w-7" />
              </div>

              <h2 id="adblock-title" className="text-balance text-2xl font-bold leading-tight tracking-tight">
                {config.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{config.message}</p>

              <div className="mt-5 space-y-2.5 rounded-2xl border border-border/50 bg-card/40 p-4 text-sm">
                <Step n={1} text="Click your ad blocker icon in the browser toolbar." />
                <Step n={2} text="Choose “Pause on this site” or add Linkmint to the allowlist." />
                <Step n={3} text="Press the button below — we’ll re-check automatically." />
              </div>

              <div className="mt-6 flex flex-col gap-2.5">
                <Button size="lg" variant="gradient" onClick={handleRecheck} disabled={rechecking}>
                  {rechecking ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Re-checking…
                    </>
                  ) : (
                    <>
                      <RefreshCcw className="h-4 w-4" /> I&apos;ve disabled it — continue
                    </>
                  )}
                </Button>
                {bypassAvailable ? (
                  <button
                    onClick={handleBypass}
                    className="text-xs text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
                  >
                    {config.bypassLabel}
                  </button>
                ) : null}
              </div>

              <p className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                <Heart className="h-3 w-3 text-accent" />
                Ads here are clearly labeled and never tracked across sites.
              </p>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

function Step({ n, text }: { n: number; text: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary">
        {n}
      </span>
      <span className="text-muted-foreground">{text}</span>
    </div>
  );
}

export function AdblockRecoveredToast() {
  return (
    <span className="inline-flex items-center gap-1.5 text-success">
      <CheckCircle2 className="h-4 w-4" /> Thanks for your support!
    </span>
  );
}
