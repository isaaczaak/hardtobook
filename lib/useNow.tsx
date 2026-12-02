"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

/**
 * Page-level 1-second tick (`useNow`) and 1-minute bucketed tick (`useMinuteNow`).
 * Both are null until mount so time-dependent UI renders a stable placeholder on
 * the server and avoids hydration mismatches. Schedule-level views subscribe to
 * `useMinuteNow` so only leaf clock/countdown components re-render every second.
 */
const NowContext = createContext<number | null>(null);
const MinuteNowContext = createContext<number | null>(null);

function toMinuteBucket(ms: number): number {
  return Math.floor(ms / 60_000) * 60_000;
}

export function NowProvider({ children }: { children: React.ReactNode }) {
  const [now, setNow] = useState<number | null>(null);
  const [minuteNow, setMinuteNow] = useState<number | null>(null);

  useEffect(() => {
    const initial = Date.now();
    setNow(initial);
    setMinuteNow(toMinuteBucket(initial));

    const id = setInterval(() => {
      const current = Date.now();
      setNow(current);
      const bucket = toMinuteBucket(current);
      setMinuteNow((prev) => (prev === bucket ? prev : bucket));
    }, 1000);

    return () => clearInterval(id);
  }, []);

  return (
    <MinuteNowContext.Provider value={minuteNow}>
      <NowContext.Provider value={now}>{children}</NowContext.Provider>
    </MinuteNowContext.Provider>
  );
}

/** Returns the shared 1-second `now` epoch ms, or null before mount. */
export function useNow(): number | null {
  return useContext(NowContext);
}

/** Returns the shared 1-minute bucketed `now` epoch ms, or null before mount. */
export function useMinuteNow(): number | null {
  return useContext(MinuteNowContext);
}
