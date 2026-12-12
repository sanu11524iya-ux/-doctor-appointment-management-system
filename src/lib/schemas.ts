import { z } from "zod";

export const STATUSES = ["pending", "confirmed", "cancelled", "completed"] as const;
export type AppointmentStatus = (typeof STATUSES)[number];

/** Which status changes the doctor may make. Cancelled and completed are final. */
const TRANSITIONS: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "cancelled"],
  cancelled: [],
  completed: [],
};

export function canTransition(from: AppointmentStatus, to: AppointmentStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date");
const timeStr = z.string().regex(/^\d{2}:\d{2}$/, "Choose a valid time");
const phone = z
  .string()
  .trim()
  .regex(/^[0-9+() -]{7,20}$/, "Enter a valid phone number");
const optionalEmail = z
  .string()
  .trim()
  .max(255, "Email is too long")
  .refine((v) => v === "" || EMAIL_RE.test(v), "Enter a valid email address");
const id = z.string().uuid();

export const bookingSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(100, "Name is too long"),
  phone,
  email: optionalEmail,
  date: dateStr,
  time: timeStr,
  reason: z
    .string()
    .trim()
    .min(3, "Tell us briefly why you are visiting")
    .max(500, "Please keep this under 500 characters"),
  trap: z.string().max(200).default(""),
});
export type BookingInput = z.input<typeof bookingSchema>;

export const patientSchema = z.object({
  id: id.optional(),
  fullName: z.string().trim().min(2, "Enter the patient's full name").max(100, "Name is too long"),
  dateOfBirth: z.union([z.literal(""), dateStr]),
  gender: z.enum(["", "male", "female", "other"]),
  phone,
  email: optionalEmail,
  medicalNotes: z.string().max(5000, "Notes are too long"),
});
export type PatientInput = z.infer<typeof patientSchema>;

export const createAppointmentSchema = z.object({
  patientId: id,
  date: dateStr,
  time: timeStr,
  reason: z.string().trim().max(500, "Please keep this under 500 characters"),
});

export const rescheduleSchema = z.object({ id, date: dateStr, time: timeStr });
export const statusSchema = z.object({ id, status: z.enum(STATUSES) });
export const idSchema = z.object({ id });
export const dateSchema = z.object({ date: dateStr });

const daySchema = z
  .object({
    day: z.number().int().min(0).max(6),
    isWorking: z.boolean(),
    start: timeStr,
    end: timeStr,
    breakStart: z.union([z.literal(""), timeStr]),
    breakEnd: z.union([z.literal(""), timeStr]),
  })
  .refine((d) => d.start < d.end, "Closing time must be after opening time")
  .refine((d) => (d.breakStart === "") === (d.breakEnd === ""), "Set both break times, or neither")
  .refine(
    (d) => d.breakStart === "" || d.breakStart < d.breakEnd,
    "Break end must be after break start",
  );
export type DayHours = z.infer<typeof daySchema>;

export const hoursSchema = z.object({
  slotMinutes: z.number().int().min(10, "At least 10 minutes").max(120, "At most 120 minutes"),
  bookingWindowDays: z.number().int().min(1, "At least 1 day").max(180, "At most 180 days"),
  days: z.array(daySchema).length(7),
});

export const blockedDateSchema = z.object({
  date: dateStr,
  reason: z.string().trim().max(200, "Reason is too long"),
});

export const practiceUpdateSchema = z
  .object({
    doctor_name: z.string().trim().min(2, "Enter the doctor's name").max(100),
    specialty: z.string().trim().max(100),
    qualifications: z.string().trim().max(150),
    bio: z.string().trim().max(1000),
    clinic_name: z.string().trim().min(2, "Enter the clinic name").max(120),
    phone: z.string().trim().max(30),
    email: optionalEmail,
    address: z.string().trim().max(300),
    notify_new_requests: z.boolean(),
    notify_confirmations: z.boolean(),
    notify_cancellations: z.boolean(),
    notify_upcoming: z.boolean(),
  })
  .partial();
export type PracticeUpdate = z.infer<typeof practiceUpdateSchema>;

export const bookingInfoSchema = z.object({
  doctor_name: z.string(),
  specialty: z.string(),
  qualifications: z.string(),
  clinic_name: z.string(),
  address: z.string(),
  phone: z.string(),
  slot_minutes: z.number(),
  booking_window_days: z.number(),
  today: z.string(),
  working_days: z.array(z.number()),
  blocked_dates: z.array(z.string()),
});
export type BookingInfo = z.infer<typeof bookingInfoSchema>;

export type Appointment = {
  id: string;
  date: string;
  time: string;
  reason: string;
  status: AppointmentStatus;
  source: string;
  createdAt: string;
  patient: { id: string; name: string; phone: string; email: string | null };
};

export type Patient = {
  id: string;
  fullName: string;
  dateOfBirth: string | null;
  gender: string | null;
  phone: string;
  email: string | null;
  createdAt: string;
};

export type NotificationItem = {
  id: string;
  type: "new_request" | "confirmed" | "cancelled";
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
};
