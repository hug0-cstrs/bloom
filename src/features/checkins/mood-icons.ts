import type { ComponentType } from "react";
import {
  ClearingIcon,
  CloudyIcon,
  RainbowIcon,
  RainIcon,
  StormIcon,
  SunIcon,
} from "@/components/bloom/icons";
import type { MoodId } from "./moods";

export const MOOD_ICONS: Record<MoodId, ComponentType<{ className?: string }>> = {
  soleil: SunIcon,
  eclaircie: ClearingIcon,
  nuageux: CloudyIcon,
  pluie: RainIcon,
  orage: StormIcon,
  arc_en_ciel: RainbowIcon,
};
