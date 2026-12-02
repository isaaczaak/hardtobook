import { NextRequest, NextResponse } from "next/server";
import restaurantData from "@/data/restaurants.json";
import type { Restaurant } from "@/lib/types";
import {
  addDaysToInput,
  computePlan,
  etDateTimeToMs,
  parseDateInput,
  todayInputValue,
  formatEtDayAbsolute,
  type PlanBucket,
} from "@/lib/time";

// Plans are computed against an absolute `now` (a given release moment may
// already be in the past), so this runs per request and caches at the CDN
// until the next release transition or NY midnight.
export const dynamic = "force-dynamic";

const restaurants = restaurantData.restaurants as Restaurant[];

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const ERROR_HEADERS: Record<string, string> = {
  ...CORS_HEADERS,
  "Cache-Control": "public, max-age=60, s-maxage=300",
};

// The API `action` enum is the frozen contract. The PLAN view's internal bucket
// names differ, so we map them here — change the UI, not this mapping.
const ACTION_BY_BUCKET: Record<PlanBucket, PlanAction> = {
  "MARK YOUR CALENDAR": "mark-calendar",
  "BOOKABLE NOW": "bookable-now",
  "JUST SHOW UP": "walk-in",
  "CALL AHEAD": "call",
  "GOOD LUCK": "invitation-only",
};

type PlanAction =
  | "mark-calendar"
  | "bookable-now"
  | "walk-in"
  | "call"
  | "invitation-only";

export function OPTIONS(): NextResponse {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

function errorResponse(status: number, message: string): NextResponse {
  return NextResponse.json(
    {
      meta: {
        source: "hardtobook.xyz",
        version: "v1",
        disclaimer: "Always confirm with the restaurant.",
        docs: "https://www.hardtobook.xyz/llms.txt",
      },
      error: message,
    },
    { status, headers: ERROR_HEADERS }
  );
}

export function GET(request: NextRequest): NextResponse {
  const now = Date.now();
  const dateParam = request.nextUrl.searchParams.get("date");

  // Boundary validation: trust nothing from the client. Never 500 on bad input.
  if (!dateParam) {
    return errorResponse(
      400,
      "Missing required query parameter `date`. Use ?date=YYYY-MM-DD (today or later)."
    );
  }

  const parsed = parseDateInput(dateParam);
  if (!parsed) {
    return errorResponse(
      400,
      `Invalid date \`${dateParam}\`. Expected format YYYY-MM-DD, e.g. ${todayInputValue(now)}.`
    );
  }

  // Reject impossible calendar dates that still match the YYYY-MM-DD shape
  // (e.g. 2026-13-40) before they reach the date math.
  if (
    parsed.month < 1 ||
    parsed.month > 12 ||
    parsed.day < 1 ||
    parsed.day > 31
  ) {
    return errorResponse(
      400,
      `Invalid date \`${dateParam}\`. Month must be 01-12 and day 01-31.`
    );
  }

  // Must be today or later (NY calendar). Lexicographic compare is safe for
  // zero-padded YYYY-MM-DD strings.
  const today = todayInputValue(now);
  const normalized = `${parsed.year}-${String(parsed.month).padStart(2, "0")}-${String(parsed.day).padStart(2, "0")}`;
  if (normalized < today) {
    return errorResponse(
      400,
      `Date \`${normalized}\` is in the past. Use today (${today}) or a future date.`
    );
  }

  const tomorrowParsed = parseDateInput(addDaysToInput(today, 1))!;
  const nextMidnightMs = etDateTimeToMs(
    tomorrowParsed.year,
    tomorrowParsed.month,
    tomorrowParsed.day,
    0,
    0
  );
  let nextTransitionMs = nextMidnightMs;

  const plans = restaurants.map((r) => {
    const result = computePlan(r, parsed, now);
    const action = ACTION_BY_BUCKET[result.bucket];

    // advice: prefer the computed note, else fall back to the action label.
    const advice = result.note ?? result.actionLabel ?? "";

    const base = {
      id: r.id,
      name: r.name,
      action,
      platform: r.platform,
      platformUrl: r.platformUrl,
      phoneNumber: r.phoneNumber,
      advice,
    };

    // Only mark-calendar plans carry an absolute book-at moment.
    if (action === "mark-calendar" && result.bookAtMs != null) {
      if (result.bookAtMs < nextTransitionMs) {
        nextTransitionMs = result.bookAtMs;
      }
      const parsedClock = r.releaseTime;
      return {
        ...base,
        bookAtIso: new Date(result.bookAtMs).toISOString(),
        bookAtEt: `${parsedClock}, ${formatEtDayAbsolute(result.bookAtMs)}`,
        advice: result.actionLabel ?? advice,
      };
    }

    return base;
  });

  const secondsUntilTransition = Math.floor((nextTransitionMs - now) / 1000);
  const sMaxAge = Math.max(15, Math.min(3600, secondsUntilTransition));

  return NextResponse.json(
    {
      meta: {
        source: "hardtobook.xyz",
        version: "v1",
        count: plans.length,
        date: normalized,
        disclaimer: "Always confirm with the restaurant.",
        docs: "https://www.hardtobook.xyz/llms.txt",
      },
      plans,
    },
    {
      headers: {
        ...CORS_HEADERS,
        "Cache-Control": `public, s-maxage=${sMaxAge}, max-age=15, stale-while-revalidate=30`,
      },
    }
  );
}
