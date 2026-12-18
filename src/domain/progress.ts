import type { AppState, Task } from "./types";

// A plan checkmark is separate from recorded time or amounts.
export function taskProgress(state: AppState, task: Task) {
  const events = state.events.filter((event) => event.date === task.date);
  const saved = state.taskStates.find((item) => item.id === task.id);
  let target =
    saved?.status === "done" ? (saved.target ?? task.target) : task.target;
  let value = 0;
  let unit = task.unit;
  switch (task.habitId) {
    case "study":
    case "water":
    case "family":
      value = events
        .filter((event) => event.type === task.habitId)
        .reduce((sum, event) => sum + event.value, 0);
      break;
    case "exerciseLunch":
    case "exerciseEvening":
      value = events
        .filter(
          (event) =>
            event.type === "exercise" && event.data.habitId === task.habitId,
        )
        .reduce((sum, event) => sum + event.value, 0);
      break;
    case "nutrition":
      value = events.filter(
        (event) => event.type === "meal" || event.type === "snack",
      ).length;
      break;
    case "night":
    case "morning": {
      const steps =
        saved?.status === "done" && saved.requiredSteps
          ? saved.requiredSteps
          : (task.habitId === "night"
              ? state.nightSteps
              : state.morningSteps
            ).map((step) => step.id);
      target = steps.length;
      unit = "adım";
      value = steps.filter((id) =>
        events.some(
          (event) =>
            event.type === "routine" &&
            event.data.routine === task.habitId &&
            event.data.step === id,
        ),
      ).length;
      break;
    }
    default:
      return null;
  }
  if (target <= 0) return null;
  return {
    value,
    target,
    unit,
    percent: Math.min(100, Math.round((value / target) * 100)),
  };
}
