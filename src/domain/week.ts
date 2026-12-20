import type { AppState } from "./types";
import { shiftDate, weekStart } from "./dates";
import { dayActivity } from "./journey";
export type WeekStatus =
  "future" | "done" | "skipped" | "recorded" | "break" | "unknown";

export function weekRows(state: AppState, date: string, asOf: string) {
  const start = weekStart(date);
  const dates = Array.from({ length: 7 }, (_, index) =>
    shiftDate(start, index),
  );
  return [
    ...state.habits.map((habit) => ({
      id: habit.id as string,
      title: habit.title,
      active: habit.active,
      personal: false,
    })),
    ...state.personalHabits.map((habit) => ({
      id: habit.id,
      title: habit.title,
      active: habit.active && habit.startDate <= dates[6] && (!habit.endDate || habit.endDate >= dates[0]),
      personal: true,
    })),
  ]
    .map((habit) => ({
      ...habit,
      cells: dates.map((date) => {
        const activity = dayActivity(state, date, habit.id);
        const skipped = state.taskStates.some(
          (task) =>
            task.habitId === habit.id &&
            task.date === date &&
            task.status === "skipped",
        );
        const status: WeekStatus =
          date > asOf
            ? "future"
            : activity.completed > 0
              ? "done"
              : skipped
                ? "skipped"
                : activity.hasActivity
                  ? "recorded"
                  : activity.paused
                    ? "break"
                    : "unknown";
        return { date, status, activity };
      }),
    }))
    .filter(
      (row) =>
        row.active ||
        row.cells.some(
          (cell) => cell.date <= asOf && (cell.activity.hasActivity ||
            state.planBreaks.some(range => range.habitId === row.id &&
              range.start <= cell.date && range.end >= cell.date)),
        ),
    );
}
