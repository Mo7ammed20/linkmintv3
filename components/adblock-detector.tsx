"use client";

import * as React from "react";
import { ShieldAlert, RefreshCcw, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUIStore } from "@/stores/ui-store";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { detectAdblock } from "@/components/redirect/adblock-detect";

const STORAGE_KEY = "linkmint.adblock.dismissed";

export function AdBlockDetector() {
  const [detected, setDetected] = React.useState(false);
  const [rechecking, setRechecking] = React.useState(false);
  const setAdblock = useUIStore((s) => s.setAdblock);
  const startedRef = React.useRef(false);

  const check = React.useCallback(
    async (markDismissedOnClean: boolean) => {
      const { blocked } = await detectAdblock();
      setAdblock(blocked);
      if (blocked) {
        const dismissed = window.sessionStorage.getItem(STORAGE_KEY) === "1";
        if (!dismissed) setDetected(true);
      } else {
        setDetected(false);
        if (markDismissedOnClean) {
          window.sessionStorage.removeItem(STORAGE_KEY);
        }
      }
      return blocked;
    },
    [setAdblock],
  );

  React.useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    if (typeof window === "undefined") return;
    const id = window.setTimeout(() => void check(false), 1200);
    const interval = window.setInterval(() => {
      if (window.sessionStorage.getItem(STORAGE_KEY) !== "1") void check(false);
    }, 30000);
    return () => {
      window.clearTimeout(id);
      window.clearInterval(interval);
    };
  }, [check]);

  function dismiss() {
    setDetected(false);
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(STORAGE_KEY, "1");
    }
  }

  async function recheck() {
    setRechecking(true);
    const stillBlocked = await check(true);
    setRechecking(false);
    if (!stillBlocked) setDetected(false);
  }

  return (
    <Dialog open={detected} onOpenChange={(v) => !v && dismiss()}>
      <DialogContent className="max-w-md">
        <div className="flex items-start gap-3">
          <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold">We noticed an ad blocker</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Linkmint stays free because of non-intrusive ads shown to visitors on the redirect page. Disabling your
              ad blocker helps fund the creators you follow &mdash; at no cost to you.
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-muted-foreground">
              <li className="flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-muted-foreground/60" />
                No data is sold to third parties
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-muted-foreground/60" />
                Ads are clearly marked and never on the dashboard
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-muted-foreground/60" />
                You can dismiss this message at any time
              </li>
            </ul>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
              <Button variant="ghost" size="sm" onClick={dismiss}>
                Continue with ad blocker
              </Button>
              <Button variant="gradient" size="sm" onClick={recheck} disabled={rechecking}>
                {rechecking ? <Loader2 className="animate-spin" /> : <RefreshCcw />}
                {rechecking ? "Re-checking…" : "I've disabled it — try again"}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
