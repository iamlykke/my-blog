"use client";

import { useSyncExternalStore } from "react";

/** Today's date in the visitor's local time zone, as YYYY-MM-DD. */
function localToday(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/**
 * Notifies at the next local midnight, and whenever the tab comes back into view
 * (a laptop that slept through midnight won't have fired the timer).
 */
function subscribeDay(cb: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  const schedule = () => {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    timer = setTimeout(() => {
      cb();
      schedule();
    }, midnight.getTime() - now.getTime() + 1000);
  };
  const onWake = () => {
    if (document.visibilityState === "visible") cb();
  };
  schedule();
  document.addEventListener("visibilitychange", onWake);
  window.addEventListener("focus", onWake);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onWake);
    window.removeEventListener("focus", onWake);
  };
}

/**
 * Current local day, updated live in the browser. `serverToday` is what the
 * prerendered HTML was built with; it is used for SSR and hydration, then the
 * browser's own date takes over — so a static page never shows a stale "next show".
 */
export function useLocalToday(serverToday: string): string {
  return useSyncExternalStore(subscribeDay, localToday, () => serverToday);
}
