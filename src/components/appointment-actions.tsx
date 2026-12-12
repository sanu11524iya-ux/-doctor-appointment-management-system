import { CalendarClock, Check, CheckCheck, X } from "lucide-react";
import { useState } from "react";

import { RescheduleDialog } from "@/components/appointment-dialogs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { setAppointmentStatus } from "@/lib/clinic.functions";
import { formatDate, formatTime } from "@/lib/format";
import type { Appointment } from "@/lib/schemas";

/** The buttons a doctor can use on one appointment, depending on its status. */
export function AppointmentActions({ appointment, today }: { appointment: Appointment; today: string }) {
  const [rescheduling, setRescheduling] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const status = useAction(setAppointmentStatus, { success: "Appointment updated" });
  const { id, status: current } = appointment;
  const who = appointment.patient.name;

  if (current === "cancelled" || current === "completed") {
    return <span className="text-sm text-muted-foreground">No actions</span>;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {current === "pending" ? (
        <Button
          size="sm"
          disabled={status.isPending}
          aria-label={`Accept appointment for ${who}`}
          onClick={() => status.mutate({ id, status: "confirmed" })}
        >
          <Check aria-hidden="true" /> Accept
        </Button>
      ) : (
        <Button
          size="sm"
          disabled={status.isPending}
          aria-label={`Mark appointment for ${who} as completed`}
          onClick={() => status.mutate({ id, status: "completed" })}
        >
          <CheckCheck aria-hidden="true" /> Complete
        </Button>
      )}
      <Button
        size="sm"
        variant="outline"
        aria-label={`Reschedule appointment for ${who}`}
        onClick={() => setRescheduling(true)}
      >
        <CalendarClock aria-hidden="true" /> Reschedule
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="text-danger-strong hover:bg-danger-soft hover:text-danger-strong"
        aria-label={`${current === "pending" ? "Reject" : "Cancel"} appointment for ${who}`}
        onClick={() => setConfirmingCancel(true)}
      >
        <X aria-hidden="true" /> {current === "pending" ? "Reject" : "Cancel"}
      </Button>

      {rescheduling ? (
        <RescheduleDialog appointment={appointment} today={today} open onOpenChange={setRescheduling} />
      ) : null}

      <AlertDialog open={confirmingCancel} onOpenChange={setConfirmingCancel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {current === "pending" ? "Reject this request?" : "Cancel this appointment?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {who}, {formatDate(appointment.date)} at {formatTime(appointment.time)}. The time slot
              will become free for other patients.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Go back</AlertDialogCancel>
            <AlertDialogAction onClick={() => status.mutate({ id, status: "cancelled" })}>
              {current === "pending" ? "Reject request" : "Cancel appointment"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
