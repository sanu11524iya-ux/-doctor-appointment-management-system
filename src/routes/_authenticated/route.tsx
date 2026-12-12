import { Outlet, createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { RouteError } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";
import { getAccess, getShell } from "@/lib/clinic.functions";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ context }) => {
    if (!context.session) throw redirect({ to: "/login" });
    const access = await getAccess();
    return { isDoctor: access.isDoctor };
  },
  loader: async ({ context }) => (context.isDoctor ? await getShell() : null),
  component: AuthenticatedLayout,
  errorComponent: RouteError,
});

function AuthenticatedLayout() {
  const shell = Route.useLoaderData();
  const router = useRouter();

  if (!shell) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-soft px-4">
        <div className="max-w-md rounded-2xl border bg-card p-8 text-center shadow-card">
          <h1 className="text-xl font-semibold">This account has no doctor access</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Log out and sign in with the doctor's account to open MediCare.
          </p>
          <Button
            className="mt-5"
            onClick={() => {
              void lovable.auth.signOut({ callbackURL: "/" }).then(({ error }) => {
                if (error) toast.error(error.message);
                else void router.invalidate();
              });
            }}
          >
            Log out
          </Button>
        </div>
      </div>
    );
  }

  return (
    <AppShell doctorName={shell.doctorName} specialty={shell.specialty} unread={shell.unread}>
      <Outlet />
    </AppShell>
  );
}
