import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileScreen, ProfileSkeleton } from "@/features/profile/profile-screen";

export const metadata: Metadata = { title: "Mon profil" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfileScreen />
    </Suspense>
  );
}
