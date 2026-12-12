import { Link, createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { useState } from "react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";

export const Route = createFileRoute("/login")({
  beforeLoad: ({ context }) => {
    if (context.session) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "Doctor login – MediCare" },
      { name: "description", content: "Sign in to manage appointments and patients in MediCare." },
      { property: "og:title", content: "Doctor login – MediCare" },
      { property: "og:description", content: "Sign in to manage appointments and patients." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  return (
    <div className="flex min-h-screen items-center justify-center bg-soft px-4 py-10">
      <div className="w-full max-w-md animate-rise rounded-2xl border bg-card p-8 shadow-card">
        <Logo />
        <h1 className="mt-6 text-2xl font-bold tracking-tight">Doctor login</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign in with your email and password or your Google account. You can reset a forgotten
          password on the next screen.
        </p>
        {error ? (
          <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger-strong">
            {error}
          </p>
        ) : null}
        <Button
          className="mt-6 w-full"
          size="lg"
          onClick={() => {
            setError("");
            void lovable.auth
              .signIn({ callbackURL: "/dashboard", errorCallbackURL: "/login", locale: "en" })
              .then(({ error: signInError }) => {
                if (signInError) setError("Sign-in did not complete. Please try again.");
                else void router.invalidate();
              });
          }}
        >
          Sign in
        </Button>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Are you a patient?{" "}
          <Link to="/book" className="font-medium text-primary underline-offset-4 hover:underline">
            Book an appointment
          </Link>
        </p>
      </div>
    </div>
  );
}
