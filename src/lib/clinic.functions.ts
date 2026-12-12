import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { TablesUpdate } from "@/integrations/supabase/types";
import {
  blockedDateSchema,
  canTransition,
  createAppointmentSchema,
  dateSchema,
  hoursSchema,
  idSchema,
  patientSchema,
  practiceUpdateSchema,
  rescheduleSchema,
  statusSchema,
  type Appointment,
  type NotificationItem,
  type Patient,
} from "./schemas";

const SLOT_TAKEN = "That time slot is already booked. Please choose another.";

function check(error: { message: string; code?: string } | null, message: string) {
  if (!error) return;
  console.error(message, error);
  throw new Error(error.code === "23505" ? SLOT_TAKEN : message);
}

function todayIn(timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const APPOINTMENT_COLUMNS =
  "id, appointment_date, appointment_time, reason, status, source, created_at, patient:patients(id, full_name, phone, email)";

type AppointmentRow = {
  id: string;
  appointment_date: string;
  appointment_time: string;
  reason: string;
  status: Appointment["status"];
  source: string;
  created_at: string;
  patient: { id: string; full_name: string; phone: string; email: string | null } | null;
};

function toAppointment(r: AppointmentRow): Appointment {
  return {
    id: r.id,
    date: r.appointment_date,
    time: r.appointment_time.slice(0, 5),
    reason: r.reason,
    status: r.status,
    source: r.source,
    createdAt: r.created_at,
    patient: {
      id: r.patient?.id ?? "",
      name: r.patient?.full_name ?? "Unknown patient",
      phone: r.patient?.phone ?? "",
      email: r.patient?.email ?? null,
    },
  };
}

type PatientRow = {
  id: string;
  full_name: string;
  date_of_birth: string | null;
  gender: string | null;
  phone: string;
  email: string | null;
  created_at: string;
};

function toPatient(r: PatientRow): Patient {
  return {
    id: r.id,
    fullName: r.full_name,
    dateOfBirth: r.date_of_birth,
    gender: r.gender,
    phone: r.phone,
    email: r.email,
    createdAt: r.created_at,
  };
}

const PATIENT_COLUMNS = "id, full_name, date_of_birth, gender, phone, email, created_at";

/** Whether the signed-in account has the doctor role. */
export const getAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "doctor",
    });
    if (error) console.error("Role check failed", error);
    return { isDoctor: data === true };
  });

export const getShell = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: practice, error } = await context.supabase
      .from("practice")
      .select(
        "doctor_name, specialty, clinic_name, timezone, notify_new_requests, notify_confirmations, notify_cancellations",
      )
      .maybeSingle();
    check(error, "Could not load the clinic details.");
    const types = [
      ...(practice?.notify_new_requests === false ? [] : ["new_request"]),
      ...(practice?.notify_confirmations === false ? [] : ["confirmed"]),
      ...(practice?.notify_cancellations === false ? [] : ["cancelled"]),
    ];
    const { count } = await context.supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("is_read", false)
      .in("type", types);
    return {
      doctorName: practice?.doctor_name ?? "",
      specialty: practice?.specialty ?? "",
      clinicName: practice?.clinic_name ?? "",
      unread: count ?? 0,
    };
  });

export const listAppointments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [practice, appts, patients] = await Promise.all([
      context.supabase.from("practice").select("timezone").maybeSingle(),
      context.supabase
        .from("appointments")
        .select(APPOINTMENT_COLUMNS)
        .order("appointment_date", { ascending: false })
        .order("appointment_time", { ascending: true })
        .limit(1000),
      context.supabase.from("patients").select("id", { count: "exact", head: true }),
    ]);
    check(appts.error, "Could not load appointments.");
    return {
      today: todayIn(practice.data?.timezone ?? "Asia/Kolkata"),
      appointments: ((appts.data ?? []) as AppointmentRow[]).map(toAppointment),
      patientCount: patients.count ?? 0,
    };
  });

export const listPatients = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("patients")
      .select(PATIENT_COLUMNS)
      .order("full_name")
      .limit(1000);
    check(error, "Could not load patients.");
    return (data ?? []).map(toPatient);
  });

export const getPatient = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => idSchema.parse(d))
  .handler(async ({ data, context }) => {
    const [patient, appts, practice] = await Promise.all([
      context.supabase
        .from("patients")
        .select(`${PATIENT_COLUMNS}, medical_notes`)
        .eq("id", data.id)
        .maybeSingle(),
      context.supabase
        .from("appointments")
        .select(APPOINTMENT_COLUMNS)
        .eq("patient_id", data.id)
        .order("appointment_date", { ascending: false })
        .order("appointment_time", { ascending: false }),
      context.supabase.from("practice").select("timezone").maybeSingle(),
    ]);
    check(patient.error, "Could not load this patient.");
    check(appts.error, "Could not load this patient's appointments.");
    if (!patient.data) return null;
    return {
      today: todayIn(practice.data?.timezone ?? "Asia/Kolkata"),
      patient: { ...toPatient(patient.data), medicalNotes: patient.data.medical_notes },
      appointments: ((appts.data ?? []) as AppointmentRow[]).map(toAppointment),
    };
  });

export const savePatient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => patientSchema.parse(d))
  .handler(async ({ data, context }) => {
    const row = {
      full_name: data.fullName,
      date_of_birth: data.dateOfBirth === "" ? null : data.dateOfBirth,
      gender: data.gender === "" ? null : data.gender,
      phone: data.phone,
      email: data.email === "" ? null : data.email.toLowerCase(),
      medical_notes: data.medicalNotes,
    };
    if (data.id) {
      const { data: updated, error } = await context.supabase
        .from("patients")
        .update(row)
        .eq("id", data.id)
        .select("id");
      check(error, "Could not save the patient.");
      if (!updated?.length) throw new Error("Could not save the patient.");
      return { id: data.id };
    }
    const { data: created, error } = await context.supabase
      .from("patients")
      .insert(row)
      .select("id")
      .single();
    check(error, "Could not add the patient.");
    if (!created) throw new Error("Could not add the patient.");
    return { id: created.id };
  });

export const getSlots = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => dateSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.rpc("public_available_slots", {
      _date: data.date,
    });
    check(error, "Could not load available times.");
    return (rows ?? []).map((r) => r.slot.slice(0, 5));
  });

export const createAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => createAppointmentSchema.parse(d))
  .handler(async ({ data, context }) => {
    const slots = await context.supabase.rpc("public_available_slots", { _date: data.date });
    check(slots.error, "Could not check that time slot.");
    if (!(slots.data ?? []).some((s) => s.slot.slice(0, 5) === data.time)) {
      throw new Error(SLOT_TAKEN);
    }
    const { error } = await context.supabase.from("appointments").insert({
      patient_id: data.patientId,
      appointment_date: data.date,
      appointment_time: data.time,
      reason: data.reason,
      status: "confirmed",
      source: "clinic",
    });
    check(error, "Could not create the appointment.");
    return { ok: true };
  });

export const rescheduleAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => rescheduleSchema.parse(d))
  .handler(async ({ data, context }) => {
    const current = await context.supabase
      .from("appointments")
      .select("status")
      .eq("id", data.id)
      .maybeSingle();
    check(current.error, "Could not find that appointment.");
    if (!current.data) throw new Error("Could not find that appointment.");
    if (current.data.status === "cancelled" || current.data.status === "completed") {
      throw new Error("Only pending or confirmed appointments can be rescheduled.");
    }
    const slots = await context.supabase.rpc("public_available_slots", { _date: data.date });
    check(slots.error, "Could not check that time slot.");
    if (!(slots.data ?? []).some((s) => s.slot.slice(0, 5) === data.time)) {
      throw new Error(SLOT_TAKEN);
    }
    const { error } = await context.supabase
      .from("appointments")
      .update({ appointment_date: data.date, appointment_time: data.time })
      .eq("id", data.id);
    check(error, "Could not reschedule the appointment.");
    return { ok: true };
  });

export const setAppointmentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => statusSchema.parse(d))
  .handler(async ({ data, context }) => {
    const current = await context.supabase
      .from("appointments")
      .select("status")
      .eq("id", data.id)
      .maybeSingle();
    check(current.error, "Could not find that appointment.");
    if (!current.data) throw new Error("Could not find that appointment.");
    if (!canTransition(current.data.status, data.status)) {
      throw new Error(`A ${current.data.status} appointment cannot be marked ${data.status}.`);
    }
    const { error } = await context.supabase
      .from("appointments")
      .update({ status: data.status })
      .eq("id", data.id);
    check(error, "Could not update the appointment.");
    return { ok: true };
  });

export const getAvailability = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [practice, hours, blocked] = await Promise.all([
      context.supabase
        .from("practice")
        .select("slot_minutes, booking_window_days, timezone")
        .maybeSingle(),
      context.supabase.from("working_hours").select("*").order("day_of_week"),
      context.supabase.from("blocked_dates").select("id, blocked_date, reason").order("blocked_date"),
    ]);
    check(practice.error, "Could not load availability.");
    check(hours.error, "Could not load working hours.");
    check(blocked.error, "Could not load blocked dates.");
    const today = todayIn(practice.data?.timezone ?? "Asia/Kolkata");
    const byDay = new Map((hours.data ?? []).map((h) => [h.day_of_week, h]));
    return {
      today,
      slotMinutes: practice.data?.slot_minutes ?? 30,
      bookingWindowDays: practice.data?.booking_window_days ?? 30,
      days: [0, 1, 2, 3, 4, 5, 6].map((day) => {
        const h = byDay.get(day);
        return {
          day,
          isWorking: h?.is_working ?? false,
          start: (h?.start_time ?? "09:00").slice(0, 5),
          end: (h?.end_time ?? "17:00").slice(0, 5),
          breakStart: h?.break_start?.slice(0, 5) ?? "",
          breakEnd: h?.break_end?.slice(0, 5) ?? "",
        };
      }),
      blocked: (blocked.data ?? [])
        .filter((b) => b.blocked_date >= today)
        .map((b) => ({ id: b.id, date: b.blocked_date, reason: b.reason })),
    };
  });

export const saveHours = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => hoursSchema.parse(d))
  .handler(async ({ data, context }) => {
    const hours = await context.supabase.from("working_hours").upsert(
      data.days.map((d) => ({
        day_of_week: d.day,
        is_working: d.isWorking,
        start_time: d.start,
        end_time: d.end,
        break_start: d.breakStart === "" ? null : d.breakStart,
        break_end: d.breakEnd === "" ? null : d.breakEnd,
      })),
    );
    check(hours.error, "Could not save working hours.");
    const practice = await context.supabase
      .from("practice")
      .update({ slot_minutes: data.slotMinutes, booking_window_days: data.bookingWindowDays })
      .eq("id", true);
    check(practice.error, "Could not save appointment settings.");
    return { ok: true };
  });

export const addBlockedDate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => blockedDateSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("blocked_dates")
      .upsert({ blocked_date: data.date, reason: data.reason }, { onConflict: "blocked_date" });
    check(error, "Could not block that date.");
    return { ok: true };
  });

export const removeBlockedDate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => idSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("blocked_dates").delete().eq("id", data.id);
    check(error, "Could not remove that date.");
    return { ok: true };
  });

export const getPractice = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("practice").select("*").maybeSingle();
    check(error, "Could not load your details.");
    if (!data) throw new Error("Could not load your details.");
    return {
      doctor_name: data.doctor_name,
      specialty: data.specialty,
      qualifications: data.qualifications,
      bio: data.bio,
      clinic_name: data.clinic_name,
      phone: data.phone,
      email: data.email,
      address: data.address,
      notify_new_requests: data.notify_new_requests,
      notify_confirmations: data.notify_confirmations,
      notify_cancellations: data.notify_cancellations,
      notify_upcoming: data.notify_upcoming,
    };
  });

export const savePractice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => practiceUpdateSchema.parse(d))
  .handler(async ({ data, context }) => {
    const changes = Object.fromEntries(
      Object.entries(data).filter(([, v]) => v !== undefined),
    ) as TablesUpdate<"practice">;
    if (Object.keys(changes).length === 0) return { ok: true };
    const { data: updated, error } = await context.supabase
      .from("practice")
      .update(changes)
      .eq("id", true)
      .select("id");
    check(error, "Could not save your changes.");
    if (!updated?.length) throw new Error("Could not save your changes.");
    return { ok: true };
  });

export const getNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const practice = await context.supabase
      .from("practice")
      .select(
        "timezone, notify_new_requests, notify_confirmations, notify_cancellations, notify_upcoming",
      )
      .maybeSingle();
    check(practice.error, "Could not load notifications.");
    const p = practice.data;
    const today = todayIn(p?.timezone ?? "Asia/Kolkata");
    const types = [
      ...(p?.notify_new_requests === false ? [] : ["new_request"]),
      ...(p?.notify_confirmations === false ? [] : ["confirmed"]),
      ...(p?.notify_cancellations === false ? [] : ["cancelled"]),
    ];
    const [items, upcoming] = await Promise.all([
      context.supabase
        .from("notifications")
        .select("id, type, title, message, is_read, created_at")
        .in("type", types)
        .order("created_at", { ascending: false })
        .limit(100),
      p?.notify_upcoming === false
        ? Promise.resolve({ data: [], error: null })
        : context.supabase
            .from("appointments")
            .select(APPOINTMENT_COLUMNS)
            .eq("status", "confirmed")
            .gte("appointment_date", today)
            .lte("appointment_date", addDays(today, 1))
            .order("appointment_date")
            .order("appointment_time"),
    ]);
    check(items.error, "Could not load notifications.");
    check(upcoming.error, "Could not load upcoming appointments.");
    return {
      today,
      items: (items.data ?? []).map(
        (n): NotificationItem => ({
          id: n.id,
          type: n.type as NotificationItem["type"],
          title: n.title,
          message: n.message,
          isRead: n.is_read,
          createdAt: n.created_at,
        }),
      ),
      upcoming: ((upcoming.data ?? []) as AppointmentRow[]).map(toAppointment),
    };
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => idSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", data.id);
    check(error, "Could not update the notification.");
    return { ok: true };
  });

export const markAllNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("is_read", false);
    check(error, "Could not update notifications.");
    return { ok: true };
  });
