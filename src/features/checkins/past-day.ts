import "server-only";
import { ActionError, type ActionContext } from "@/lib/actions";
import { addLocalDays, todayLocal, type LocalDate } from "@/lib/dates";

const REFUSED = "Cette journée ne peut pas être notée.";

/** L'avenir ne se note pas. Rend la journée en cours, dans le fuseau du compte. */
export async function assertNotFuture(
  { supabase, userId }: ActionContext,
  date: LocalDate,
): Promise<LocalDate> {
  const { data, error } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", userId)
    .single();
  if (error) throw error;
  const today = todayLocal(data.timezone);
  if (date > today) throw new ActionError(REFUSED);
  return today;
}

/** Le passé se complète jusqu'à un an en arrière ; l'avenir ne se note pas. */
export async function assertPastDay(context: ActionContext, date: LocalDate) {
  const today = await assertNotFuture(context, date);
  if (date < addLocalDays(today, -366)) throw new ActionError(REFUSED);
}
