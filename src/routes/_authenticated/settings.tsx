import { createFileRoute } from "@tanstack/react-router";

import { EmptyState, PageHeader } from "@/components/page-header";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings – MediCare" }, { name: "robots", content: "noindex" }] }),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="Settings" />
      <EmptyState title="This screen is not built yet" hint="It will be added when the build continues." />
    </>
  );
}
