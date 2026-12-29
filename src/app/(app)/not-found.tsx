import { ButtonLink, EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <EmptyState
      title="Not found"
      body="This loan or borrower does not exist, or it was deleted."
      action={<ButtonLink href="/loans" variant="secondary">Go to loans</ButtonLink>}
    />
  );
}
