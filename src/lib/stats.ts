import { format, parseISO, startOfWeek } from "date-fns";

import { shiftDate } from "./format";
import type { Appointment, AppointmentStatus } from "./schemas";

export type StatusCounts = Record<AppointmentStatus, number> & { total: number };

export function countByStatus(appointments: Pick<Appointment, "status">[]): StatusCounts {
  const counts: StatusCounts = { pending: 0, confirmed: 0, cancelled: 0, completed: 0, total: 0 };
  for (const a of appointments) {
    counts[a.status] += 1;
    counts.total += 1;
  }
  return counts;
}

export type ReportPeriod = "daily" | "weekly" | "monthly";
export type ReportRow = StatusCounts & { key: string; label: string };

function bucketKey(date: string, period: ReportPeriod) {
  if (period === "daily") return date;
  if (period === "monthly") return date.slice(0, 7);
  return format(startOfWeek(parseISO(date), { weekStartsOn: 1 }), "yyyy-MM-dd");
}

function bucketLabel(key: string, period: ReportPeriod) {
  if (period === "daily") return format(parseISO(key), "EEE d MMM");
  if (period === "monthly") return format(parseISO(`${key}-01`), "MMM yyyy");
  return `Week of ${format(parseISO(key), "d MMM")}`;
}

/** Appointment counts per day (last 14 days), week (last 8) or month (last 6), oldest first. */
export function buildReport(
  appointments: Pick<Appointment, "status" | "date">[],
  period: ReportPeriod,
  today: string,
): ReportRow[] {
  const keys: string[] = [];
  if (period === "daily") {
    for (let i = 13; i >= 0; i--) keys.push(shiftDate(today, -i));
  } else if (period === "weekly") {
    const thisWeek = bucketKey(today, "weekly");
    for (let i = 7; i >= 0; i--) keys.push(shiftDate(thisWeek, -7 * i));
  } else {
    const d = parseISO(`${today.slice(0, 7)}-01`);
    for (let i = 5; i >= 0; i--) {
      keys.push(format(new Date(d.getFullYear(), d.getMonth() - i, 1), "yyyy-MM"));
    }
  }
  const rows = new Map<string, ReportRow>(
    keys.map((key) => [
      key,
      {
        key,
        label: bucketLabel(key, period),
        pending: 0,
        confirmed: 0,
        cancelled: 0,
        completed: 0,
        total: 0,
      },
    ]),
  );
  for (const a of appointments) {
    const row = rows.get(bucketKey(a.date, period));
    if (!row) continue;
    row[a.status] += 1;
    row.total += 1;
  }
  return [...rows.values()];
}
