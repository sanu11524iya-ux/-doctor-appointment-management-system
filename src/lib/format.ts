import { differenceInYears, format, parseISO } from "date-fns";

import type { AppointmentStatus } from "./schemas";

export function formatDate(date: string, pattern = "EEE, d MMM yyyy") {
  return format(parseISO(date), pattern);
}

export function formatTime(time: string) {
  const [h = "0", m = "00"] = time.split(":");
  const hour = Number(h);
  return `${hour % 12 === 0 ? 12 : hour % 12}:${m} ${hour < 12 ? "AM" : "PM"}`;
}

export function shiftDate(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function ageFrom(dateOfBirth: string | null, today: string) {
  if (!dateOfBirth) return null;
  return differenceInYears(parseISO(today), parseISO(dateOfBirth));
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}

export function genderLabel(gender: string | null) {
  if (!gender) return "Not specified";
  return gender.charAt(0).toUpperCase() + gender.slice(1);
}

export const STATUS_META: Record<AppointmentStatus, { label: string; className: string; dot: string }> = {
  pending: {
    label: "Pending",
    className: "bg-warning-soft text-warning-strong",
    dot: "bg-warning",
  },
  confirmed: {
    label: "Confirmed",
    className: "bg-success-soft text-success-strong",
    dot: "bg-success",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-danger-soft text-danger-strong",
    dot: "bg-destructive",
  },
  completed: {
    label: "Completed",
    className: "bg-info-soft text-info-strong",
    dot: "bg-primary",
  },
};
