import type { AppState } from "./types";
import { inTimeWindow, localDate } from "./dates";
import { dailyTasks } from "./tasks";
import { personalTasks } from "./personal";
import { isPlanPaused } from "./breaks";

export function nextReminder(
  state: AppState,
  now: Date,
  seen: ReadonlySet<string>,
) {
  const date = localDate(now),
    time = now.toTimeString().slice(0, 5);
  if (
    !state.onboarded ||
    isPlanPaused(state, date) ||
    inTimeWindow(time, state.settings.quietStart, state.settings.quietEnd)
  )
    return null;
  if (
    [...seen].filter((key) => key.startsWith(`${date}:`)).length >=
    state.settings.reminderLimit
  )
    return null;
  const tasks = [
    ...dailyTasks(state, date).map((task) => ({
      ...task,
      remind: state.habits.find((habit) => habit.id === task.habitId)?.remind,
    })),
    ...personalTasks(state, date).map((task) => ({
      ...task,
      remind: state.personalHabits.find((habit) => habit.id === task.habitId)
        ?.remind,
    })),
  ].sort((a, b) => a.time.localeCompare(b.time));
  for (const task of tasks) {
    if (!task.remind || task.status === "done" || task.status === "skipped")
      continue;
    const delta = Math.round(
      (new Date(`${date}T${task.time}`).getTime() - now.getTime()) / 60000,
    );
    const stage =
      delta === 5
        ? "before"
        : delta === 0
          ? "start"
          : delta === -15
            ? "again"
            : null;
    const key = `${task.id}:${stage}`;
    if (!stage || seen.has(key)) continue;
    const text =
      stage === "again"
        ? `${task.title}: bugün zor geliyorsa erteleyebilir veya hedefini küçültebilirsin.`
        : stage === "before"
          ? `${task.title} için 5 dakika sonra küçük bir mola ayırabilirsin.`
          : `${task.title}: küçük bir adım için zaman ayırmak ister misin?`;
    return { id: task.id, habitId: task.habitId, key, text };
  }
  return null;
}
