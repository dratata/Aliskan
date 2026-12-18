import { describe, it, expect } from "vitest";
import { createInitialState } from "../src/domain/defaults";
import { completeTask, dailyTasks } from "../src/domain/tasks";
import { taskProgress } from "../src/domain/progress";
import { validateBackup } from "../src/data/backup";
import type { HabitEvent, HabitId } from "../src/domain/types";

const date = "2026-10-18";
function event(
  type: HabitEvent["type"],
  value: number,
  data: HabitEvent["data"] = {},
  day = date,
): HabitEvent {
  return {
    id: crypto.randomUUID(),
    type,
    value,
    data,
    date: day,
    at: `${day}T12:00:00Z`,
    source: "manual",
  };
}
function task(state: ReturnType<typeof createInitialState>, id: HabitId) {
  return dailyTasks(state, date).find((task) => task.habitId === id)!;
}
describe("günlük gerçek kayıt ilerlemesi", () => {
  it("yalnız seçilen günün net çalışma kayıtlarını toplar", () => {
    const state = createInitialState();
    state.events = [
      event("study", 2),
      event("study", 0.5),
      event("study", 20, {}, "2026-10-17"),
      event("breathing", 3),
    ];
    expect(taskProgress(state, task(state, "study"))).toEqual({
      value: 2.5,
      target: 10,
      unit: "dk",
      percent: 25,
    });
  });
  it("öğle ve akşam egzersizlerini birbirine saymaz", () => {
    const state = createInitialState();
    state.events = [
      event("exercise", 2, { habitId: "exerciseLunch" }),
      event("exercise", 5, { habitId: "exerciseEvening" }),
      event("exercise", 3),
    ];
    expect(taskProgress(state, task(state, "exerciseLunch"))?.value).toBe(2);
    expect(taskProgress(state, task(state, "exerciseEvening"))?.value).toBe(5);
  });
  it("elle işaretlemek süre veya miktar uydurmaz", () => {
    let state = createInitialState();
    state = completeTask(state, task(state, "study"), "done");
    expect(taskProgress(state, task(state, "study"))?.value).toBe(0);
    expect(state.events).toHaveLength(0);
  });
  it("eski tamamlamanın hedefini yeni hedefle değiştirmez", () => {
    let state = createInitialState();
    state.events = [event("study", 10)];
    state = completeTask(state, task(state, "study"), "done", undefined, true);
    state.habits.find((h) => h.id === "study")!.target = 20;
    expect(taskProgress(state, task(state, "study"))).toMatchObject({
      value: 10,
      target: 10,
      percent: 100,
    });
  });
  it("rutin tekrar kayıtlarını tek adım sayar ve eski adım listesini korur", () => {
    let state = createInitialState();
    const first = state.nightSteps[0].id;
    state.events = [
      event("routine", 1, { routine: "night", step: first }),
      event("routine", 1, { routine: "night", step: first }),
      event("routine", 1, { routine: "morning", step: state.nightSteps[1].id }),
    ];
    const count = state.nightSteps.length;
    expect(taskProgress(state, task(state, "night"))).toMatchObject({
      value: 1,
      target: count,
      unit: "adım",
    });
    state = completeTask(state, task(state, "night"), "done");
    state.nightSteps = state.nightSteps.slice(1);
    expect(taskProgress(state, task(state, "night"))).toMatchObject({
      value: 1,
      target: count,
    });
  });
  it("su adımının küçük hedefi günlük toplam su hedefinden ayrıdır", () => {
    const state = createInitialState();
    state.events = [event("water", 500)];
    expect(taskProgress(state, task(state, "water"))).toMatchObject({
      value: 500,
      target: 250,
      percent: 100,
    });
    expect(state.settings.waterGoal).toBe(2000);
  });
  it("öğün ve atıştırma kaydını sayar, sigara adımında tüketimi başarı saymaz", () => {
    const state = createInitialState();
    state.events = [event("meal", 1), event("snack", 1), event("smoking", 2)];
    expect(taskProgress(state, task(state, "nutrition"))).toMatchObject({
      value: 2,
      target: 1,
      percent: 100,
    });
    expect(taskProgress(state, task(state, "smoking"))).toBeNull();
  });
  it("eski yedek varsayılan görünüme açılır, yeni görünüm yedekte korunur", () => {
    const original = createInitialState();
    const { planView: _, ...oldSettings } = original.settings;
    expect(
      validateBackup({ ...original, settings: oldSettings }).settings.planView,
    ).toBe("remaining");
    original.settings.planView = "focus";
    expect(
      validateBackup(JSON.parse(JSON.stringify(original))).settings.planView,
    ).toBe("focus");
    expect(() =>
      validateBackup({
        ...original,
        settings: { ...original.settings, planView: "unknown" },
      }),
    ).toThrow();
  });
});
