import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getPublicSlots } from "@/lib/booking.functions";
import { getSlots } from "@/lib/clinic.functions";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type Props = {
  /** "public" for the patient booking page, "clinic" for the signed-in doctor. */
  scope: "public" | "clinic";
  date: string;
  time: string;
  min: string;
  max?: string;
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
  idPrefix: string;
};

export function SlotPicker({ scope, date, time, min, max, onDateChange, onTimeChange, idPrefix }: Props) {
  const publicSlots = useServerFn(getPublicSlots);
  const clinicSlots = useServerFn(getSlots);
  const slots = useQuery({
    queryKey: ["slots", scope, date],
    queryFn: () => (scope === "public" ? publicSlots({ data: { date } }) : clinicSlots({ data: { date } })),
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date),
    staleTime: 0,
  });

  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor={`${idPrefix}-date`}>Date</Label>
        <Input
          id={`${idPrefix}-date`}
          type="date"
          className="mt-1.5"
          value={date}
          min={min}
          {...(max ? { max } : {})}
          onChange={(e) => {
            onDateChange(e.target.value);
            onTimeChange("");
          }}
        />
      </div>
      <div>
        <p className="text-sm font-medium" id={`${idPrefix}-slots-label`}>
          Available times
        </p>
        <div className="mt-2" role="group" aria-labelledby={`${idPrefix}-slots-label`}>
          {!date ? (
            <p className="text-sm text-muted-foreground">Choose a date to see the free times.</p>
          ) : slots.isPending ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading times…
            </p>
          ) : slots.isError ? (
            <p role="alert" className="text-sm text-danger-strong">
              Could not load the times. Please pick the date again.
            </p>
          ) : slots.data.length === 0 ? (
            <p className="rounded-lg bg-muted px-3 py-2.5 text-sm text-muted-foreground">
              No free times on this day. Please choose another date.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {slots.data.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  aria-pressed={time === slot}
                  onClick={() => onTimeChange(slot)}
                  className={cn(
                    "rounded-lg border px-2 py-2.5 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-hidden",
                    time === slot
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card hover:border-primary/50 hover:bg-accent",
                  )}
                >
                  {formatTime(slot)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
