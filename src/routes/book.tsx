import { Link, createFileRoute } from "@tanstack/react-router";

import { Logo } from "@/components/logo";
import { EmptyState } from "@/components/page-header";

export const Route = createFileRoute("/book")({
  head: () => ({
    meta: [
      { title: "Book an appointment – MediCare" },
      { name: "description", content: "Request an appointment with the doctor online." },
      { property: "og:title", content: "Book an appointment – MediCare" },
      { property: "og:description", content: "Request an appointment with the doctor online." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BookPage,
});

function BookPage() {
  return (
    <div className="min-h-screen bg-soft px-4 py-10">
      <div className="mx-auto max-w-xl rounded-2xl border bg-card p-8 shadow-card">
        <Link to="/">
          <Logo />
        </Link>
        <h1 className="mt-6 mb-4 text-2xl font-bold tracking-tight">Book an appointment</h1>
        <EmptyState title="Online booking is not ready yet" hint="The booking form will be added when the build continues." />
      </div>
    </div>
  );
}
