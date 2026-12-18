import { stateSchema, type AppState } from "../domain/types";
import { localDate } from "../domain/dates";
export function validateBackup(value: unknown): AppState {
  return stateSchema.parse(value);
}
export function mergeStates(current: AppState, incoming: AppState): AppState {
  const uniq = <T extends { id: string }>(a: T[], b: T[]) => [
    ...a,
    ...b.filter((x) => !a.some((existing) => existing.id === x.id)),
  ];
  return {
    ...current,
    events: uniq(current.events, incoming.events),
    taskStates: uniq(current.taskStates, incoming.taskStates),
    personalHabits: uniq(current.personalHabits, incoming.personalHabits),
    personalEntries: uniq(current.personalEntries, incoming.personalEntries),
    reflections: uniq(current.reflections, incoming.reflections),
    planBreaks: uniq(current.planBreaks, incoming.planBreaks),
  };
}
export function downloadBackup(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `aliskan-yedek-${localDate()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function previewMerge(current: AppState, incoming: AppState) {
  const records = (state: AppState) => [
    ...state.planBreaks.map((value) => ({ id: `break:${value.id}`, value })),
    ...state.events.map((value) => ({ id: `event:${value.id}`, value })),
    ...state.taskStates.map((value) => ({ id: `task:${value.id}`, value })),
    ...state.personalHabits.map((value) => ({
      id: `habit:${value.id}`,
      value,
    })),
    ...state.personalEntries.map((value) => ({
      id: `personal:${value.id}`,
      value,
    })),
    ...state.reflections.map((value) => ({
      id: `reflection:${value.id}`,
      value,
    })),
  ];
  const existing = new Map(
    records(current).map((entry) => [entry.id, entry.value]),
  );
  const incomingRecords = records(incoming);
  const canonical = (value: unknown) =>
    JSON.stringify(value, (_, v) =>
      v && typeof v === "object" && !Array.isArray(v)
        ? Object.fromEntries(
            Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
          )
        : v,
    );
  return {
    newRecords: incomingRecords.filter((e) => !existing.has(e.id)).length,
    duplicateRecords: incomingRecords.filter((e) => existing.has(e.id)).length,
    conflictingRecords: incomingRecords.filter(
      (e) =>
        existing.has(e.id) &&
        canonical(e.value) !== canonical(existing.get(e.id)),
    ).length,
  };
}
