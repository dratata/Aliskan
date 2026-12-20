import type { AppState } from "./types";
import { shiftDate } from "./dates";

export function isPlanPaused(state: AppState, date: string, habitId?: string) {
  return state.planBreaks.some(
    (range) =>
      (range.habitId === undefined || range.habitId === habitId) &&
      range.start <= date && range.end >= date,
  );
}

// Preserve earlier rest days when resuming today or replacing a future plan.
export function endPlanBreak(state: AppState, date: string, habitId?: string): AppState {
  return {
    ...state,
    planBreaks: state.planBreaks.flatMap((range) => {
      if (range.habitId !== habitId || range.end < date) return [range];
      return range.start < date ? [{ ...range, end: shiftDate(date, -1) }] : [];
    }),
  };
}

export function schedulePlanBreak(
  state: AppState,
  start: string,
  end: string,
  today: string,
  habitId?: string,
): AppState {
  if (start < today || end < start)
    throw new Error("Mola tarihlerini kontrol et");
  const previous = endPlanBreak(state, today, habitId);
  return {
    ...previous,
    planBreaks: [
      ...previous.planBreaks,
      { id: crypto.randomUUID(), start, end, ...(habitId ? { habitId } : {}) },
    ],
  };
}
