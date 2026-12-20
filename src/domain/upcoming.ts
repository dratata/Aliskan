import { isPlanPaused } from "./breaks";
import { shiftDate } from "./dates";
import { inHabitPeriod, personalTasks } from "./personal";
import { dailyTasks } from "./tasks";
import type { AppState, PersonalHabit } from "./types";

export function upcomingPlan(state: AppState, today: string) {
  return Array.from({ length: 7 }, (_, offset) => {
    const date = shiftDate(today, offset);
    const paused = isPlanPaused(state, date);
    const habitBreaks = paused ? [] : [...state.habits, ...state.personalHabits]
      .filter(habit =>
        habit.active &&
        (!("startDate" in habit) || inHabitPeriod(habit, date)) &&
        isPlanPaused(state, date, habit.id),
      )
      .map(({ id, title }) => ({ id, title }));
    const tasks = paused ? [] : [
      ...dailyTasks(state, date),
      ...personalTasks(state, date, today),
    ]
      .filter(task => task.status === "pending" || task.status === "snoozed")
      .sort((a, b) => a.time.localeCompare(b.time));
    return { date, paused, tasks, habitBreaks };
  });
}

export function remainingWeeklyPlanDays(
  state: AppState,
  habit: PersonalHabit,
  today: string,
  end: string,
  completedDates: readonly string[],
) {
  const completed = new Set(completedDates);
  const dates: string[] = [];
  for (let date = today; date <= end; date = shiftDate(date, 1)) {
    const weekday = new Date(`${date}T12:00`).getDay();
    if (
      inHabitPeriod(habit, date) &&
      habit.days.includes(weekday) &&
      !completed.has(date) &&
      !isPlanPaused(state, date, habit.id)
    ) dates.push(date);
  }
  return dates;
}
