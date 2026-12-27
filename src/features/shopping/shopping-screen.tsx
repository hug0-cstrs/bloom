import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { HomeHeader } from "@/features/home/home-header";
import { ItemsLeft } from "./items-left";
import { getShopping } from "./queries";
import { ShoppingList } from "./shopping-list";

export async function ShoppingScreen() {
  const items = await getShopping();
  return (
    <>
      <HomeHeader current="Courses" overline={items.length > 0 && <ItemsLeft items={items} />} />
      <ShoppingList items={items} />
    </>
  );
}

export function ShoppingSkeleton() {
  return (
    <>
      <HomeHeader current="Courses" overline={<Skeleton className="h-4 w-36" />} />
      <SkeletonGroup className="space-y-6">
        <Skeleton className="h-20 rounded-3xl" />
        <div className="grid gap-3 lg:grid-cols-2">
          {[0, 1].map((aisle) => (
            <Skeleton key={aisle} className="h-40 rounded-3xl" />
          ))}
        </div>
      </SkeletonGroup>
    </>
  );
}
