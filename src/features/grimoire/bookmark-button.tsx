"use client";

import { cn } from "cn";
import { BookmarkIcon } from "lucide-react";
import { startTransition, useOptimistic } from "react";
import { Button } from "@/components/ui/button";
import { succeeds } from "@/lib/notify";
import { setFavoritePage } from "./actions";

export function BookmarkButton({
  page,
  title,
  favorite,
}: {
  page: string;
  title: string;
  favorite: boolean;
}) {
  const [shown, show] = useOptimistic(favorite);
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-pressed={shown}
      aria-label={`Marque-page : ${title}`}
      onClick={() =>
        startTransition(async () => {
          show(!shown);
          await succeeds(setFavoritePage({ page, favorite: !shown }));
        })
      }
    >
      <BookmarkIcon
        aria-hidden="true"
        strokeWidth={1.75}
        className={cn("size-5.5", shown && "fill-gold")}
      />
    </Button>
  );
}
