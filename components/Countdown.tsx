"use client";

import { formatCountdown } from "@/lib/time";
import { useNow } from "@/lib/useNow";

/**
 * Renders a live countdown for `msUntil` ms. When `now` (and therefore msUntil)
 * is null — i.e. before mount — it shows a stable placeholder to avoid
 * hydration mismatch.
 */
export function Countdown({
  msUntil,
  size = "sm",
  className = "",
}: {
  msUntil: number | null;
  size?: "sm" | "hero";
  className?: string;
}) {
  const base = "font-mono tabular-nums";
  const sizing =
    size === "hero"
      ? "text-[clamp(3rem,12vw,6rem)] leading-none font-medium tracking-tight"
      : "text-sm";

  if (msUntil == null) {
    return (
      <span className={`${base} ${sizing} ${className} text-stone-600`}>
        {size === "hero" ? "—:—:—" : "—"}
      </span>
    );
  }

  return (
    <span
      className={`${base} ${sizing} ${className}`}
      aria-label={`Countdown ${formatCountdown(msUntil)}`}
    >
      {formatCountdown(msUntil)}
    </span>
  );
}

/** Leaf 1-second countdown tied to a target epoch ms so parent views stay idle between minutes. */
export function LiveCountdown({
  targetMs,
  size = "sm",
  className = "",
}: {
  targetMs: number | null;
  size?: "sm" | "hero";
  className?: string;
}) {
  const now = useNow();
  const msUntil =
    now == null || targetMs == null ? null : Math.max(0, targetMs - now);
  return <Countdown msUntil={msUntil} size={size} className={className} />;
}
