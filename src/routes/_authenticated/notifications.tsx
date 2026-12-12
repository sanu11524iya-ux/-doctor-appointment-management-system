import { createFileRoute } from "@tanstack/react-router";

import { EmptyState, PageHeader } from "@/components/page-header";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({ meta: [{ title: "Notifications – MediCare" }, { name: "robots", content: "noindex" }] }),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="Notifications" />
      <EmptyState title="This screen is not built yet" hint="It will be added when the build continues." />
    </>
  );
}
