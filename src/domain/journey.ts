import type { AppState, HabitEvent } from "./types";
import { shiftDate } from "./dates";
import { isPlanPaused } from "./breaks";

export const eventLabels: Record<HabitEvent["type"], [string, string]> = {
  study: ["Çalışma", "dk"],
  exercise: ["Hareket", "dk"],
  smoking: ["Sigara kaydı", "adet"],
  water: ["Su", "ml"],
  weight: ["Kilo", "kg"],
  meal: ["Öğün", "kayıt"],
  snack: ["Atıştırma farkındalığı", "kayıt"],
  sleep: ["Uyku", "dk"],
  breathing: ["Nefes", "dk"],
  family: ["Birlikte oyun", "dk"],
  routine: ["Rutin adımı", "adım"],
  mood: ["Enerji / stres", "kayıt"],
};
function eventHabit(event: HabitEvent) {
  if (event.type === "exercise") return event.data.habitId;
  if (event.type === "routine") return event.data.routine;
  if (event.type === "meal" || event.type === "snack") return "nutrition";
  return event.type;
}

export function dayActivity(state: AppState, date: string, filter = "all") {
  const events = state.events.filter(
    (event) =>
      event.date === date && (filter === "all" || eventHabit(event) === filter),
  );
  const personal = state.personalEntries.filter(
    (entry) =>
      entry.date === date && (filter === "all" || entry.habitId === filter),
  );
  const marks = state.taskStates.filter(
    (task) =>
      task.date === date && (filter === "all" || task.habitId === filter),
  );
  const reflection =
    filter === "all"
      ? state.reflections.find((entry) => entry.date === date)
      : undefined;
  const completed = new Set([
    ...marks
      .filter((task) => task.status === "done")
      .map((task) => task.habitId),
    ...personal
      .filter((entry) => entry.value >= entry.target)
      .map((entry) => entry.habitId),
  ]).size;
  const items = [
    ...events.map((event) => ({
      id: `event:${event.id}`,
      title: eventLabels[event.type][0],
      detail: `${event.value.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} ${eventLabels[event.type][1]}`,
      note: String(event.data.description ?? event.data.topic ?? ""),
    })),
    ...personal.map((entry) => ({
      id: `personal:${entry.id}`,
      title: entry.title,
      detail: `${entry.value.toLocaleString("tr-TR")} / ${entry.target.toLocaleString("tr-TR")} ${entry.unit}`,
      note: entry.note,
    })),
    ...marks.map((task) => ({
      id: `task:${task.id}`,
      title:
        state.habits.find((habit) => habit.id === task.habitId)?.title ??
        task.habitId,
      detail:
        task.status === "done"
          ? "Plan adımı tamamlandı"
          : task.status === "skipped"
            ? "Bugün atlandı"
            : "Ertelendi",
      note: "",
    })),
  ];
  return {
    paused: isPlanPaused(state, date, filter === "all" ? undefined : filter),
    completed,
    items,
    reflection,
    hasActivity: items.length > 0 || !!reflection,
  };
}

export function journeySummary(state: AppState, end: string) {
  const start = shiftDate(end, -6);
  const recordedDates = [
    ...new Set([
      ...state.events.map((entry) => entry.date),
      ...state.taskStates.map((entry) => entry.date),
      ...state.personalEntries.map((entry) => entry.date),
      ...state.reflections.map((entry) => entry.date),
    ]),
  ]
    .filter((date) => date <= end)
    .sort();
  const totalDays = recordedDates.length;
  const nextMilestone = [1, 3, 7, 14, 30, 60, 100, 365].find(
    (target) => target > totalDays,
  );
  return {
    totalDays,
    nextMilestone,
    weeklyDays: recordedDates.filter((date) => date >= start).length,
    personalGoals: state.personalEntries.filter(
      (entry) =>
        entry.date >= start && entry.date <= end && entry.value >= entry.target,
    ).length,
    reflectionDays: state.reflections.filter(
      (entry) => entry.date >= start && entry.date <= end,
    ).length,
    milestones: [1, 3, 7, 14, 30, 60, 100, 365].filter(
      (target) => target <= totalDays,
    ),
  };
}

export function monthCells(month: string): Array<string | null> {
  const first = new Date(`${month}-01T12:00`);
  const padding = (first.getDay() + 6) % 7;
  const count = new Date(
    first.getFullYear(),
    first.getMonth() + 1,
    0,
  ).getDate();
  return [
    ...Array<null>(padding).fill(null),
    ...Array.from(
      { length: count },
      (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`,
    ),
  ];
}
