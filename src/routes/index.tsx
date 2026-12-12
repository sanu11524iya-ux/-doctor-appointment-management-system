import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import { CalendarPlus, Stethoscope } from "lucide-react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  beforeLoad: ({ context }) => {
    if (context.session) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "MediCare – Doctor Appointment Management" },
      {
        name: "description",
        content: "Book a doctor's appointment online, or sign in to manage appointments and patients.",
      },
      { property: "og:title", content: "MediCare – Doctor Appointment Management" },
      {
        property: "og:description",
        content: "Book a doctor's appointment online, or sign in to manage appointments and patients.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="flex min-h-screen flex-col bg-soft">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <Button asChild variant="outline">
          <Link to="/login">Doctor login</Link>
        </Button>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 animate-rise flex-col items-center justify-center px-4 pb-20 text-center sm:px-6">
        <span className="rounded-full bg-secondary px-3 py-1 text-sm font-medium text-secondary-foreground">
          Simple, secure appointment care
        </span>
        <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
          Your doctor's appointments, organised in one place
        </h1>
        <p className="mt-4 max-w-xl text-base text-muted-foreground">
          Patients request a visit in a minute. The doctor reviews requests, manages patients and
          keeps the day on schedule.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link to="/book">
              <CalendarPlus aria-hidden="true" /> Book an appointment
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/login">
              <Stethoscope aria-hidden="true" /> I'm the doctor
            </Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
