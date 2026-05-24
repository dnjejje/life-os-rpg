import { clsx, type ClassValue } from "clsx";
import { format, isToday, parseISO } from "date-fns";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function todayKey(date = new Date()) {
  return format(date, "yyyy-MM-dd");
}

export function prettyDate(value: string | null | undefined) {
  if (!value) return "No deadline";
  const date = value.includes("T") ? parseISO(value) : parseISO(`${value}T00:00:00`);
  if (isToday(date)) return "Today";
  return format(date, "MMM d");
}

export function prettyDateTime(value: string | null | undefined) {
  if (!value) return "No time";
  return format(parseISO(value), "MMM d, h:mm a");
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function safeJsonParse<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
