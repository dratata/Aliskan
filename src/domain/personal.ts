import {
  personalEntrySchema,
  type AppState,
  type PersonalHabit,
  type PersonalEntry,
} from "./types";
import { localDate, shiftDate, weekStart } from "./dates";
import { isPlanPaused } from "./breaks";

export function inHabitPeriod(habit: PersonalHabit, date: string) {
  return date >= habit.startDate && (!habit.endDate || date <= habit.endDate);
}

export function weeklyProgress(
  state: AppState,
  habitId: string,
  date: string,
  asOf = localDate(),
) {
  const habit = state.personalHabits.find((habit) => habit.id === habitId);
  if (!habit) return null;
  const start = weekStart(date),
    end = shiftDate(start, 6);
  const entries = state.personalEntries
    .filter(
      (entry) =>
        entry.habitId === habitId &&
        entry.date >= start &&
        entry.date <= end &&
        entry.date <= asOf,
    )
    .sort((a, b) => a.at.localeCompare(b.at) || a.date.localeCompare(b.date));
  const snapshot = entries.find((entry) => entry.weeklyDays !== null);
  const target =
    snapshot?.weeklyDays ??
    (weekStart(asOf) === start ? habit.weeklyDays : null);
  if (target === null) return null;
  const completedDates = [
    ...new Set(
      entries
        .filter((entry) => entry.date <= date && entry.value >= entry.target)
        .map((entry) => entry.date),
    ),
  ];
  return {
    start,
    end,
    target,
    completed: completedDates.length,
    completedDates,
    met: completedDates.length >= target,
  };
}

export type PersonalTask = {
  personal: true;
  id: string;
  habitId: string;
  date: string;
  title: string;
  time: string;
  target: number;
  unit: PersonalHabit["unit"];
  status: "pending" | "done";
  value: number;
  cue: string;
  weeklyTarget?: number;
};

export function personalTasks(
  state: AppState,
  date: string,
  asOf = localDate(),
): PersonalTask[] {
  const day = new Date(`${date}T12:00`).getDay();
  return state.personalHabits
    .filter(
      (habit) =>
        habit.active && inHabitPeriod(habit, date) && habit.days.includes(day),
    )
    .flatMap((habit) => {
      const entry = state.personalEntries.find(
        (entry) => entry.habitId === habit.id && entry.date === date && date <= asOf,
      );
      const target = entry?.target ?? habit.target;
      const value = entry?.value ?? 0;
      const weekly = weeklyProgress(state, habit.id, date, asOf);
      const done = value >= target;
      if (!done && (isPlanPaused(state, date, habit.id) || weekly?.met)) return [];
      const weeklyTarget = weekly?.target ??
        (date > asOf ? habit.weeklyDays : null);
      return [{
        personal: true as const,
        id: `${date}:${habit.id}`,
        habitId: habit.id,
        date,
        title: entry?.title ?? habit.title,
        time: habit.time,
        target,
        unit: entry?.unit ?? habit.unit,
        status: done ? ("done" as const) : ("pending" as const),
        value,
        cue: habit.cue,
        weeklyTarget: weeklyTarget ?? undefined,
      }];
    })
    .sort((a, b) => a.time.localeCompare(b.time));
}

// Resolve and increment inside the IndexedDB transaction, using the current value.
// The first entry freezes that day's unit and goal; later goal edits affect new days.
export function recordPersonal(
  state: AppState,
  habitId: string,
  date: string,
  change: { increment: number } | { reachTarget: true } | { value?: number; note?: string },
): AppState {
  const habit = state.personalHabits.find((habit) => habit.id === habitId);
  if (!habit) throw new Error("Alışkanlık bulunamadı");
  const previous = state.personalEntries.find(
    (entry) => entry.habitId === habitId && entry.date === date,
  );
  if (!previous && !inHabitPeriod(habit, date))
    throw new Error("Tarih alışkanlık döneminin dışında.");
  const start = weekStart(date),
    end = shiftDate(start, 6);
  const weeklySnapshot = state.personalEntries
    .filter(
      (entry) =>
        entry.habitId === habitId &&
        entry.date >= start &&
        entry.date <= end &&
        entry.weeklyDays !== null,
    )
    .sort((a, b) => a.at.localeCompare(b.at))[0];
  const entry = personalEntrySchema.parse({
    id: `${date}:${habit.id}`,
    habitId,
    date,
    value:
      "increment" in change
        ? (previous?.value ?? 0) + change.increment
        : "reachTarget" in change
          ? Math.max(previous?.value ?? 0, previous?.target ?? habit.target)
          : (change.value ?? previous?.value ?? 0),
    target: previous?.target ?? habit.target,
    title: previous?.title ?? habit.title,
    unit: previous?.unit ?? habit.unit,
    note:
      "note" in change
        ? (change.note ?? previous?.note ?? "")
        : (previous?.note ?? ""),
    at: new Date().toISOString(),
    weeklyDays:
      previous?.weeklyDays ?? weeklySnapshot?.weeklyDays ?? habit.weeklyDays,
  });
  return {
    ...state,
    personalEntries: [
      ...state.personalEntries.filter((item) => item.id !== entry.id),
      entry,
    ],
  };
}

export type PersonalUndo = {
  before: PersonalEntry | undefined;
  after: PersonalEntry;
};

export function canUndoPersonal(state: AppState, undo: PersonalUndo) {
  const current = state.personalEntries.find(entry => entry.id === undo.after.id);
  return JSON.stringify(current) === JSON.stringify(undo.after);
}

export function undoPersonalRecord(state: AppState, undo: PersonalUndo): AppState {
  if (!canUndoPersonal(state, undo)) return state;
  return {
    ...state,
    personalEntries: state.personalEntries.flatMap(entry =>
      entry.id === undo.after.id ? (undo.before ? [undo.before] : []) : [entry],
    ),
  };
}
