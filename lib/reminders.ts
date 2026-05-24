import { addDays, addMinutes, addMonths, format, isAfter, parseISO, set } from "date-fns";
import type { ReminderSchedule } from "@/lib/types";

function atTime(base: Date, time = "09:00") {
  const [hours, minutes] = time.split(":").map((part) => Number(part));
  return set(base, {
    hours: Number.isFinite(hours) ? hours : 9,
    minutes: Number.isFinite(minutes) ? minutes : 0,
    seconds: 0,
    milliseconds: 0
  });
}

export function nextReminderFire(schedule: ReminderSchedule, from = new Date()) {
  if (schedule.type === "once") {
    if (!schedule.date) return null;
    const once = schedule.at ? atTime(parseISO(schedule.date), schedule.at) : parseISO(schedule.date);
    return isAfter(once, from) ? once : null;
  }

  if (schedule.type === "interval") {
    return addMinutes(from, Math.max(5, schedule.intervalMinutes || 60));
  }

  if (schedule.type === "monthly") {
    let candidate = atTime(from, schedule.at);
    if (!isAfter(candidate, from)) candidate = addMonths(candidate, 1);
    return candidate;
  }

  if (schedule.type === "weekly") {
    const days = schedule.days?.length ? schedule.days : [from.getDay()];
    for (let offset = 0; offset < 14; offset += 1) {
      const candidateDay = addDays(from, offset);
      if (!days.includes(candidateDay.getDay())) continue;
      const candidate = atTime(candidateDay, schedule.at);
      if (isAfter(candidate, from)) return candidate;
    }
  }

  let daily = atTime(from, schedule.at);
  if (!isAfter(daily, from)) daily = addDays(daily, 1);
  return daily;
}

export function nextReminderIso(schedule: ReminderSchedule, from = new Date()) {
  const next = nextReminderFire(schedule, from);
  return next ? next.toISOString() : null;
}

export function humanReminderSchedule(schedule: ReminderSchedule) {
  if (schedule.type === "once") {
    return schedule.date ? `${schedule.date}${schedule.at ? ` at ${schedule.at}` : ""}` : "One time";
  }
  if (schedule.type === "interval") return `Every ${schedule.intervalMinutes || 60} minutes`;
  if (schedule.type === "weekly") {
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const days = schedule.days?.map((day) => dayNames[day]).join(", ") || "weekly";
    return `${days} at ${schedule.at || "09:00"}`;
  }
  if (schedule.type === "monthly") return `Monthly at ${schedule.at || "09:00"}`;
  return `Daily at ${schedule.at || "09:00"}`;
}

export function dateInputValue(date = new Date()) {
  return format(date, "yyyy-MM-dd");
}
