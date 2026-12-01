"use client";

import { useSyncExternalStore } from "react";
import { todayIso } from "@/lib/journal/period";

const subscribe = (onChange: () => void) => {
  // Re-check when the tab comes back, so a page left open overnight updates.
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
};

/**
 * The device's date, or null while rendering on the server. The server's
 * clock (UTC on Vercel) is a different day for part of every night in India.
 */
export function useToday(): string | null {
  return useSyncExternalStore(subscribe, todayIso, () => null);
}
