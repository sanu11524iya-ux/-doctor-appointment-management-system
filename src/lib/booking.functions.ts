import { createServerFn } from "@tanstack/react-start";
import { notifyOwner } from "@lovable.dev/email-js";

import { publicSupabase } from "./public-supabase.server";
import { bookingInfoSchema, bookingSchema, dateSchema } from "./schemas";

export const getBookingInfo = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicSupabase().rpc("public_booking_info");
  if (error) {
    console.error("Could not load booking info", error);
    throw new Error("Could not load the booking page. Please try again.");
  }
  return bookingInfoSchema.parse(data);
});

export const getPublicSlots = createServerFn({ method: "GET" })
  .inputValidator((d) => dateSchema.parse(d))
  .handler(async ({ data }) => {
    const { data: rows, error } = await publicSupabase().rpc("public_available_slots", {
      _date: data.date,
    });
    if (error) {
      console.error("Could not load slots", error);
      throw new Error("Could not load available times. Please try again.");
    }
    return (rows ?? []).map((r) => r.slot.slice(0, 5));
  });

export const submitBooking = createServerFn({ method: "POST" })
  .inputValidator((d) => bookingSchema.parse(d))
  .handler(async ({ data }) => {
    const { data: appointmentId, error } = await publicSupabase().rpc("public_book_appointment", {
      _name: data.name,
      _phone: data.phone,
      _email: data.email,
      _date: data.date,
      _time: data.time,
      _reason: data.reason,
    });
    if (error) {
      if (error.message.includes("SLOT_UNAVAILABLE")) {
        return {
          ok: false as const,
          error: "That time was just taken. Please choose another time slot.",
        };
      }
      console.error("Booking failed", error);
      return { ok: false as const, error: "We could not send your request. Please try again." };
    }
    // A filled hidden field means a bot: the request is stored, but nobody is emailed.
    if (!data.trap) {
      await notifyOwner(
        {
          subject: "New appointment request",
          text: `Patient: ${data.name}\nPhone: ${data.phone}\nEmail: ${data.email || "not given"}\nDate: ${data.date}\nTime: ${data.time}\n\nReason for visit:\n${data.reason}`,
          ...(data.email ? { replyTo: data.email } : {}),
        },
        {
          apiKey: process.env["LOVABLE_API_KEY"] ?? "",
          idempotencyKey: `booking-${appointmentId}`,
        },
      );
    }
    return { ok: true as const, date: data.date, time: data.time };
  });
