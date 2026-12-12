import { Link, useRouter } from "@tanstack/react-router";
import {
  BarChart3,
  Bell,
  CalendarDays,
  CalendarPlus,
  Clock,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  UserCog,
  UserRound,
  Users,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/logo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { lovable } from "@/integrations/lovable-client";
import { initials } from "@/lib/format";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/appointments", label: "Appointments", icon: CalendarDays },
  { to: "/patients", label: "Patients", icon: Users },
  { to: "/availability", label: "Availability", icon: Clock },
  { to: "/reports", label: "Reports", icon: BarChart3 },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/profile", label: "Doctor profile", icon: UserRound },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

function NavLinks({ unread, onNavigate }: { unread: number; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          {...(onNavigate ? { onClick: onNavigate } : {})}
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          activeProps={{ className: "bg-accent text-accent-foreground" }}
        >
          <Icon className="size-[18px] shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {to === "/notifications" && unread > 0 ? (
            <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
              {unread}
              <span className="sr-only"> unread</span>
            </span>
          ) : null}
        </Link>
      ))}
      <Link
        to="/book"
        {...(onNavigate ? { onClick: onNavigate } : {})}
        className="mt-3 flex items-center gap-3 rounded-xl border border-dashed px-3 py-2.5 text-sm font-medium text-secondary-foreground transition-colors hover:bg-secondary"
      >
        <CalendarPlus className="size-[18px] shrink-0" aria-hidden="true" />
        Patient booking page
      </Link>
    </nav>
  );
}

export function AppShell({
  children,
  doctorName,
  specialty,
  unread,
}: {
  children: ReactNode;
  doctorName: string;
  specialty: string;
  unread: number;
}) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const { data: session } = lovable.auth.useSession();
  const user = session?.user;
  const displayName = doctorName || user?.name || user?.email || "Doctor";

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r bg-sidebar px-4 py-5 lg:flex">
        <Link to="/dashboard" className="mb-6 px-2">
          <Logo />
        </Link>
        <NavLinks unread={unread} />
        <div className="mt-auto rounded-xl bg-soft p-4">
          <p className="truncate text-sm font-semibold">{displayName}</p>
          <p className="truncate text-xs text-muted-foreground">{specialty || "Doctor"}</p>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-md sm:px-6">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="lg:hidden" aria-label="Open menu">
                <Menu aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-4">
              <SheetTitle className="mb-4 px-2">
                <Logo />
              </SheetTitle>
              <SheetDescription className="sr-only">Main menu</SheetDescription>
              <NavLinks unread={unread} onNavigate={() => setMenuOpen(false)} />
            </SheetContent>
          </Sheet>
          <Link to="/dashboard" className="lg:hidden">
            <Logo />
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <Button asChild variant="ghost" size="icon" className="relative">
              <Link to="/notifications" aria-label={`Notifications, ${unread} unread`}>
                <Bell aria-hidden="true" />
                {unread > 0 ? (
                  <span className="absolute top-1.5 right-1.5 size-2.5 rounded-full bg-destructive ring-2 ring-background" />
                ) : null}
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-10 gap-2 px-2" aria-label="Account menu">
                  <Avatar className="size-8">
                    {user?.image ? <AvatarImage src={user.image} alt="" /> : null}
                    <AvatarFallback className="bg-secondary text-xs font-semibold text-secondary-foreground">
                      {initials(displayName.replace(/^Dr\.?\s+/i, "")) || "DR"}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-40 truncate text-sm font-medium sm:block">
                    {displayName}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="min-w-0">
                  <span className="block truncate">{displayName}</span>
                  <span className="block truncate text-xs font-normal text-muted-foreground">
                    {user?.email ?? "Signed in"}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/profile">
                    <UserRound aria-hidden="true" /> Doctor profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    const { error } = lovable.auth.openAccount({ locale: "en" });
                    if (error) toast.error(error.message);
                  }}
                >
                  <UserCog aria-hidden="true" /> Manage account
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => {
                    void lovable.auth.signOut({ callbackURL: "/" }).then(({ error }) => {
                      if (error) toast.error(error.message);
                      else void router.invalidate();
                    });
                  }}
                >
                  <LogOut aria-hidden="true" /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl animate-rise px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
