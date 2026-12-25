/**
 * Date helpers. "Today" is always resolved in the configured time zone
 * (default Asia/Kathmandu, UTC+05:45) rather than the device's zone.
 */
import { format } from "date-fns";
import { isValidIsoDate } from "./schemas";

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** The calendar date (`YYYY-MM-DD`) it currently is in `timeZone`. */
export function todayInZone(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function toUtcDay(iso: string): number {
  if (!isValidIsoDate(iso)) throw new Error(`Invalid date: ${iso}`);
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1) / 86_400_000;
}

/** Whole calendar days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return toUtcDay(to) - toUtcDay(from);
}

export type CountdownStatus = "upcoming" | "today" | "ongoing" | "past";
export interface Countdown {
  status: CountdownStatus;
  /** Days until the start (upcoming) or since the end (past); 0 otherwise. */
  days: number;
  label: string;
}

export function examCountdown(startDate: string, endDate: string | null, today: string): Countdown {
  const untilStart = daysBetween(today, startDate);
  const end = endDate ?? startDate;
  const sinceEnd = daysBetween(end, today);
  if (untilStart > 0) {
    return {
      status: "upcoming",
      days: untilStart,
      label: untilStart === 1 ? "Tomorrow" : `In ${untilStart} days`,
    };
  }
  if (untilStart === 0) return { status: "today", days: 0, label: "Today" };
  if (sinceEnd <= 0) return { status: "ongoing", days: 0, label: "In progress" };
  return {
    status: "past",
    days: sinceEnd,
    label: sinceEnd === 1 ? "Ended yesterday" : `Ended ${sinceEnd} days ago`,
  };
}

/** Formats a stored `YYYY-MM-DD` date for display. Returns the raw value if invalid. */
export function formatIsoDate(iso: string | null, pattern: string, numberSystem: "latn" | "deva" = "latn"): string {
  if (!iso) return "";
  if (!isValidIsoDate(iso)) return iso;
  const [y, m, d] = iso.split("-").map(Number);
  const formatted = format(new Date(y ?? 0, (m ?? 1) - 1, d ?? 1), pattern);
  return numberSystem === "deva" ? formatted.replace(/[0-9]/g, (digit) => String.fromCharCode(0x0966 + Number(digit))) : formatted;
}

/** Formats a stored UTC timestamp in the configured time zone. */
export function formatTimestamp(timestamp: string, timeZone: string, numberSystem: "latn" | "deva" = "latn"): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return timestamp;
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return numberSystem === "deva" ? formatted.replace(/[0-9]/g, (digit) => String.fromCharCode(0x0966 + Number(digit))) : formatted;
}