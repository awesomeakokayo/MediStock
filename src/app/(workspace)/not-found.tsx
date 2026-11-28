import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

export default function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" description="That page doesn't exist. Head back to the overview or pick a section from the navigation." />
      <ButtonLink href="/overview" variant="primary">
        Go to Overview
      </ButtonLink>
    </>
  );
}
