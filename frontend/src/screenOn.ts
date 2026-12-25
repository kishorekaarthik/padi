import { useEffect } from "react";

const STAY_ON_MS = 120_000; // after this long with nothing happening, the phone may sleep

let lock: WakeLockSentinel | null = null;
let asking = false;
let timer: ReturnType<typeof setTimeout> | undefined;

async function keepOn() {
  clearTimeout(timer);
  timer = setTimeout(() => void lock?.release().catch(() => undefined), STAY_ON_MS);
  if (asking || (lock && !lock.released) || !("wakeLock" in navigator)) return;
  asking = true;
  // The phone can say no, for example when the battery is low. Padi still works then.
  lock = await navigator.wakeLock.request("screen").catch(() => null);
  asking = false;
}

/** Keeps the screen on while things are happening. Each change starts the time again. */
export function useScreenOn(...activity: unknown[]): void {
  useEffect(() => void keepOn(), activity);

  useEffect(() => {
    // The phone drops the lock when Padi is hidden, so ask again when they come back.
    const back = () => void (document.visibilityState === "visible" && keepOn());
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
}
