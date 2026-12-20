import { it, expect } from "vitest";
import { createInitialState } from "../src/domain/defaults";
import { suggestStep } from "../src/domain/coaching";
import { dailyTasks } from "../src/domain/tasks";
import { chartData } from "../src/domain/analytics";
import { proposeAdaptation } from "../src/domain/adaptation";
import { localDate, shiftDate } from "../src/domain/dates";
import { addStudyRecord } from "../src/domain/studyLog";

const date = localDate(), at = new Date().toISOString(), source = "manual" as const;

it("sayaçsız kayıt bugünkü gerçek hedefe katkı verir, geçmiş planı yeniden yazmaz", () => {
  const state = createInitialState();
  const habit = state.habits.find(h => h.id === "study")!;
  habit.active = true;
  habit.days = [0, 1, 2, 3, 4, 5, 6];
  const input = { id: "manual-study", date, minutes: habit.target, topic: "Okuma" };
  const past = addStudyRecord(state, { ...input, id: "past", date: shiftDate(date, -1) }, date);
  expect(past.taskStates).toEqual(state.taskStates);
  const logged = addStudyRecord(past, input, date);
  expect(logged.events.at(-1)?.data).toEqual({
    topic: "Okuma", habitId: "study", enteredDuration: true,
  });
  expect(dailyTasks(logged, date).find(t => t.habitId === "study")?.status).toBe("done");
  expect(addStudyRecord(logged, input, date)).toBe(logged);
  expect(() => addStudyRecord(state, { ...input, date: shiftDate(date, 1) }, date)).toThrow();
});

it("ayrı girilen enerji ve stresi erteleme kaydı silmez", () => {
  const s = createInitialState();
  s.events = [
    { type: "mood", id: "a", at, date, source, value: 0, data: { energy: 0 } },
    { type: "mood", id: "b", at, date, source, value: 8, data: { stress: 8 } },
    { type: "mood", id: "c", at, date, source, value: 5, data: { kind: "smoking-delay" } },
  ];
  expect(chartData(s, date, 1)[0]).toMatchObject({ energy: 0, stress: 8 });
  expect(suggestStep(s, dailyTasks(s, date), date, "21:00", 0).id).toBe("breathing");
});

it("çalışma hedefinin kalan kısmı ve ayrılan süre dikkate alınır", () => {
  const s = createInitialState();
  s.events = [{ type: "study", id: "a", at, date, source, value: 7, data: {} }];
  const plan = dailyTasks(s, date);
  expect(suggestStep(s, plan, date, "21:02", 5)).toMatchObject({ id: "study", minutes: 3 });
  expect(suggestStep(s, plan, date, "21:02", 2).minutes).toBe(2);
});

it("uyku aralığı ve ertelenen adımlar korunur", () => {
  const s = createInitialState();
  const plan = dailyTasks(s, date), family = plan.find(t => t.habitId === "family")!;
  expect(suggestStep(s, [family], date, "20:45", 0).id).toBe("family");
  expect(suggestStep(s, [family], date, "20:55", 0).id).toBe("breathing");
  expect(suggestStep(s, [{ ...family, status: "snoozed" }], date, "20:40", 0).id).toBe("breathing");
  expect(suggestStep(s, plan, date, "02:00", 2).id).toBe("breathing");
});

it("egzersiz için açık değerlendirme olmadan artış önerilmez", () => {
  const s = createInitialState();
  s.events = [{ type: "exercise", id: "x", at, source, date: shiftDate(date,-1), value: 5,
    data: { habitId: "exerciseLunch", effort: 3, pain: false } }];
  expect(proposeAdaptation(s)).toHaveLength(0);
  s.events[0].data.assessed = true;
  expect(proposeAdaptation(s)[0]?.target).toBe(5.5);
  s.events[0].data.pain = true;
  const proposal = proposeAdaptation(s)[0];
  expect(proposal.direction).toBe("down");
  s.acceptedProposals.push(proposal.id);
  s.habits.find(h => h.id === "exerciseLunch")!.target = proposal.target;
  expect(proposeAdaptation(s)).toHaveLength(0);
});

it("kalan hareket ve oyun süresini ayrı hesaplar", () => {
  const s = createInitialState();
  s.events = [
    { id: "lunch", type: "exercise", date, at, source, value: 4, data: {habitId:"exerciseLunch"} },
    { id: "evening", type: "exercise", date, at, source, value: 1, data: {habitId:"exerciseEvening"} },
    { id: "child", type: "family", date, at, source, value: 7, data: {} },
  ];
  const plan = dailyTasks(s, date);
  expect(suggestStep(s, plan, date, "12:31", 2)).toMatchObject({id:"exerciseLunch", minutes:1});
  expect(suggestStep(s, plan, date, "20:56", 5)).toMatchObject({id:"family", minutes:3});
  s.events[0].data.pain = true;
  expect(suggestStep(s, plan, date, "12:31", 2).id).not.toBe("exerciseLunch");
});
