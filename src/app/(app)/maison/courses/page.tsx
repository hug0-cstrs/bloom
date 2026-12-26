import type { Metadata } from "next";
import { Suspense } from "react";
import { ShoppingScreen, ShoppingSkeleton } from "@/features/shopping/shopping-screen";

export const metadata: Metadata = { title: "Mes courses" };

export default function ShoppingPage() {
  return (
    <Suspense fallback={<ShoppingSkeleton />}>
      <ShoppingScreen />
    </Suspense>
  );
}
