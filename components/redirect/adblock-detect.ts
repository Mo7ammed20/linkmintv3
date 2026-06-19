"use client";

export interface AdblockSignals {
  bait: boolean;
  network: boolean;
  script: boolean;
}

export interface AdblockResult {
  blocked: boolean;
  score: number;
  signals: AdblockSignals;
}

const BAIT_CLASSES = [
  "adsbox",
  "ad-banner",
  "ad-placement",
  "ad-zone",
  "sponsorship",
  "banner_ad",
  "pub_300x250",
  "text-ad",
  "doubleclick",
];

const PROBE_URLS = [
  "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js",
  "https://www3.doubleclick.net/pagead/show_ads.js",
];

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const t = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, ms);
    promise.then(
      (v) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(t);
          resolve(v);
        }
      },
      () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(t);
          resolve(fallback);
        }
      },
    );
  });
}

export function baitProbe(): boolean {
  if (typeof document === "undefined") return false;
  const bait = document.createElement("div");
  bait.className = BAIT_CLASSES.join(" ");
  bait.setAttribute("aria-hidden", "true");
  bait.style.cssText =
    "position:absolute;left:-9999px;top:-9999px;width:10px;height:10px;pointer-events:none;";
  bait.innerHTML = "&nbsp;";
  document.body.appendChild(bait);

  let hidden = false;
  try {
    const cs = window.getComputedStyle(bait);
    hidden =
      bait.offsetParent === null ||
      bait.offsetHeight === 0 ||
      bait.clientHeight === 0 ||
      bait.offsetWidth === 0 ||
      cs.display === "none" ||
      cs.visibility === "hidden" ||
      cs.opacity === "0";
  } catch {
    hidden = false;
  } finally {
    bait.remove();
  }
  return hidden;
}

async function networkProbe(): Promise<boolean> {
  if (typeof fetch === "undefined") return false;
  for (const url of PROBE_URLS) {
    const controller = new AbortController();
    const t = window.setTimeout(() => controller.abort(), 2200);
    try {
      await fetch(url, {
        method: "HEAD",
        mode: "no-cors",
        cache: "no-store",
        signal: controller.signal,
        redirect: "manual",
      });
      window.clearTimeout(t);
      return false;
    } catch {
      window.clearTimeout(t);
    }
  }
  return true;
}

function scriptProbe(): Promise<boolean> {
  if (typeof document === "undefined") return Promise.resolve(false);
  return new Promise<boolean>((resolve) => {
    const s = document.createElement("script");
    s.src = PROBE_URLS[0] + "?_=" + Date.now();
    s.async = true;
    let done = false;
    const finish = (blocked: boolean) => {
      if (done) return;
      done = true;
      s.remove();
      resolve(blocked);
    };
    s.onload = () => finish(false);
    s.onerror = () => finish(true);
    document.head.appendChild(s);
    window.setTimeout(() => finish(true), 2400);
  });
}

export async function detectAdblock(): Promise<AdblockResult> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { blocked: false, score: 0, signals: { bait: false, network: false, script: false } };
  }

  const bait = baitProbe();
  const [network, script] = await Promise.all([
    withTimeout(networkProbe(), 2600, false),
    withTimeout(scriptProbe(), 2600, false),
  ]);

  const signals: AdblockSignals = { bait, network, script };
  const score = (bait ? 1 : 0) + (network ? 1 : 0) + (script ? 1 : 0);
  const blocked = bait || score >= 2;

  return { blocked, score, signals };
}
