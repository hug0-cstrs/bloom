import { ScreenHeader } from "@/components/bloom/layout";
import { MySpace } from "@/features/profile/my-space";
import { ClosedCard } from "./closed-entry";

export function ClosedJournal({ email }: { email: string }) {
  return (
    <>
      <ScreenHeader illustration="theme" title="Mon journal" action={<MySpace />} />
      <ClosedCard email={email} heading="h2" />
    </>
  );
}
