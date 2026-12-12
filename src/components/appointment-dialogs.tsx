import { useState } from "react";

import { FieldError } from "@/components/page-header";
import { SlotPicker } from "@/components/slot-picker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { createAppointment, rescheduleAppointment } from "@/lib/clinic.functions";
import { formatDate, formatTime } from "@/lib/format";
import type { Appointment, Patient } from "@/lib/schemas";

export function RescheduleDialog({
  appointment,
  today,
  open,
  onOpenChange,
}: {
  appointment: Appointment;
  today: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const action = useAction(rescheduleAppointment, {
    success: "Appointment rescheduled",
    onSuccess: () => onOpenChange(false),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Reschedule appointment</DialogTitle>
          <DialogDescription>
            {appointment.patient.name} is currently booked for {formatDate(appointment.date)} at{" "}
            {formatTime(appointment.time)}.
          </DialogDescription>
        </DialogHeader>
        <SlotPicker
          scope="clinic"
          idPrefix={`reschedule-${appointment.id}`}
          date={date}
          time={time}
          min={today}
          onDateChange={setDate}
          onTimeChange={setTime}
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Keep current time
          </Button>
          <Button
            disabled={!date || !time || action.isPending}
            onClick={() => action.mutate({ id: appointment.id, date, time })}
          >
            {action.isPending ? "Saving…" : "Save new time"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function NewAppointmentDialog({
  patients,
  today,
  open,
  onOpenChange,
  patientId: fixedPatientId,
}: {
  patients: Pick<Patient, "id" | "fullName">[];
  today: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId?: string;
}) {
  const [patientId, setPatientId] = useState(fixedPatientId ?? "");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const action = useAction(createAppointment, {
    success: "Appointment booked",
    onSuccess: () => {
      onOpenChange(false);
      setDate("");
      setTime("");
      setReason("");
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New appointment</DialogTitle>
          <DialogDescription>Book a confirmed appointment for an existing patient.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {fixedPatientId ? null : (
            <div>
              <Label htmlFor="new-appointment-patient">Patient</Label>
              <Select value={patientId} onValueChange={setPatientId}>
                <SelectTrigger id="new-appointment-patient" className="mt-1.5 w-full">
                  <SelectValue placeholder="Choose a patient" />
                </SelectTrigger>
                <SelectContent>
                  {patients.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.fullName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <SlotPicker
            scope="clinic"
            idPrefix="new-appointment"
            date={date}
            time={time}
            min={today}
            onDateChange={setDate}
            onTimeChange={setTime}
          />
          <div>
            <Label htmlFor="new-appointment-reason">Reason for visit</Label>
            <Textarea
              id="new-appointment-reason"
              className="mt-1.5"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <FieldError message={error} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button
            disabled={action.isPending}
            onClick={() => {
              if (!patientId) return setError("Choose a patient.");
              if (!date || !time) return setError("Choose a date and a time.");
              setError("");
              action.mutate({ patientId, date, time, reason });
            }}
          >
            {action.isPending ? "Booking…" : "Book appointment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
