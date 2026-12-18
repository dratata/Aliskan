import type { AppState } from "./types";
import { shiftDate } from "./dates";

export function isPlanPaused(state: AppState, date: string) {
  return state.planBreaks.some(
    (range) => range.start <= date && range.end >= date,
  );
}

// Preserve earlier rest days when resuming today or replacing a future plan.
export function endPlanBreak(state: AppState, date: string): AppState {
  return {
    ...state,
    planBreaks: state.planBreaks.flatMap((range) => {
      if (range.end < date) return [range];
      return range.start < date ? [{ ...range, end: shiftDate(date, -1) }] : [];
    }),
  };
}

export function schedulePlanBreak(
  state: AppState,
  start: string,
  end: string,
  today: string,
): AppState {
  if (start < today || end < start)
    throw new Error("Mola tarihlerini kontrol et");
  const previous = endPlanBreak(state, today);
  return {
    ...previous,
    planBreaks: [
      ...previous.planBreaks,
      { id: crypto.randomUUID(), start, end },
    ],
  };
}
