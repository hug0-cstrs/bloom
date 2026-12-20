import { KeyRoundIcon } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CardSkeleton } from "@/components/bloom/skeletons";
import { NewPasswordCard } from "@/features/auth/forms";
import { AuthScreen, Medallion } from "@/features/auth/screen";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

export default function NewPasswordPage({ searchParams }: PageProps<"/mot-de-passe/nouveau">) {
  return (
    <AuthScreen
      illustration="connexion-ciel"
      headerClassName="pt-36"
      header={
        <Medallion className="size-20 bg-card [&_svg]:size-8">
          <KeyRoundIcon />
        </Medallion>
      }
    >
      <Suspense fallback={<CardSkeleton lines={3} />}>
        <NewPassword searchParams={searchParams} />
      </Suspense>
    </AuthScreen>
  );
}

async function NewPassword({
  searchParams,
}: Pick<PageProps<"/mot-de-passe/nouveau">, "searchParams">) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !token) redirect("/mot-de-passe");
  return <NewPasswordCard token={token} />;
}
