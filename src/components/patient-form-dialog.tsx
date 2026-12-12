import { useState } from "react";

import { FieldError } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
import { savePatient } from "@/lib/clinic.functions";
import { fieldErrors } from "@/lib/form-errors";
import { patientSchema, type PatientInput } from "@/lib/schemas";

const EMPTY: PatientInput = {
  fullName: "",
  dateOfBirth: "",
  gender: "",
  phone: "",
  email: "",
  medicalNotes: "",
};

export function PatientFormDialog({
  open,
  onOpenChange,
  initial,
  today,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: PatientInput;
  today: string;
  onSaved?: (id: string) => void;
}) {
  const [values, setValues] = useState<PatientInput>(initial ?? EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const editing = Boolean(initial?.id);
  const action = useAction(savePatient, {
    success: editing ? "Patient updated" : "Patient added",
    onSuccess: (result) => {
      onOpenChange(false);
      if (!editing) setValues(EMPTY);
      onSaved?.(result.id);
    },
  });
  const set = <K extends keyof PatientInput>(key: K, value: PatientInput[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit patient" : "Add new patient"}</DialogTitle>
          <DialogDescription>Fields marked with * are required.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = patientSchema.safeParse(values);
            if (!parsed.success) return setErrors(fieldErrors(parsed.error));
            setErrors({});
            action.mutate(parsed.data);
          }}
        >
          <div>
            <Label htmlFor="patient-name">Full name *</Label>
            <Input
              id="patient-name"
              className="mt-1.5"
              value={values.fullName}
              maxLength={100}
              autoComplete="off"
              onChange={(e) => set("fullName", e.target.value)}
            />
            <FieldError message={errors["fullName"]} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="patient-dob">Date of birth</Label>
              <Input
                id="patient-dob"
                type="date"
                className="mt-1.5"
                max={today}
                value={values.dateOfBirth}
                onChange={(e) => set("dateOfBirth", e.target.value)}
              />
              <FieldError message={errors["dateOfBirth"]} />
            </div>
            <div>
              <Label htmlFor="patient-gender">Gender</Label>
              <Select
                value={values.gender === "" ? "unspecified" : values.gender}
                onValueChange={(v) =>
                  set("gender", v === "unspecified" ? "" : (v as PatientInput["gender"]))
                }
              >
                <SelectTrigger id="patient-gender" className="mt-1.5 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unspecified">Not specified</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="patient-phone">Phone number *</Label>
              <Input
                id="patient-phone"
                type="tel"
                className="mt-1.5"
                value={values.phone}
                maxLength={20}
                onChange={(e) => set("phone", e.target.value)}
              />
              <FieldError message={errors["phone"]} />
            </div>
            <div>
              <Label htmlFor="patient-email">Email</Label>
              <Input
                id="patient-email"
                type="email"
                className="mt-1.5"
                value={values.email}
                maxLength={255}
                onChange={(e) => set("email", e.target.value)}
              />
              <FieldError message={errors["email"]} />
            </div>
          </div>
          <div>
            <Label htmlFor="patient-notes">Medical notes</Label>
            <Textarea
              id="patient-notes"
              className="mt-1.5"
              rows={4}
              maxLength={5000}
              value={values.medicalNotes}
              onChange={(e) => set("medicalNotes", e.target.value)}
            />
            <p className="mt-1 text-xs text-muted-foreground">Only visible to the doctor.</p>
            <FieldError message={errors["medicalNotes"]} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            <Button type="submit" disabled={action.isPending}>
              {action.isPending ? "Saving…" : editing ? "Save changes" : "Add patient"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
