import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createInitialState } from "../src/domain/defaults";
import { personalHabitSchema } from "../src/domain/types";
import {
  personalTasks,
  recordPersonal,
  undoPersonalRecord,
  weeklyProgress,
} from "../src/domain/personal";
import { completeTask, dailyTasks } from "../src/domain/tasks";
import {
  endPlanBreak,
  isPlanPaused,
  schedulePlanBreak,
} from "../src/domain/breaks";
import { nextReminder } from "../src/domain/reminders";
import { weekRows } from "../src/domain/week";
import { dayActivity } from "../src/domain/journey";
import { weekStart } from "../src/domain/dates";
import { mergeStates, previewMerge, validateBackup } from "../src/data/backup";
import { recordsCsv } from "../src/data/csv";
import { upcomingPlan, remainingWeeklyPlanDays } from "../src/domain/upcoming";

const date = "2026-10-28";
function setup() {
  const state = createInitialState();
  state.onboarded = true;
  state.personalHabits = [
    personalHabitSchema.parse({
      id: "personal:flexible-reading",
      title: "Esnek okuma",
      target: 5,
      unit: "sayfa",
      time: "12:05",
      days: [0, 1, 2, 3, 4, 5, 6],
      active: true,
      startDate: "2026-10-01",
      cue: "Çaydan sonra",
      why: "",
      weeklyDays: 3,
      remind: true,
    }),
  ];
  return state;
}
const id = "personal:flexible-reading";
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 9, 28, 12));
});
afterEach(() => vi.useRealTimers());

it("hızlı kaydı geri alırken önceki notu korur ve sonraki düzenlemeyi ezmez", () => {
  const original = setup();
  const created = recordPersonal(original, id, date, { increment: 1 });
  const newRecord = { before: undefined, after: created.personalEntries[0] };
  expect(undoPersonalRecord(created, newRecord).personalEntries).toEqual([]);

  const withNote = recordPersonal(original, id, date, { value: 2, note: "İlk not" });
  const completed = recordPersonal(withNote, id, date, { reachTarget: true });
  const snapshot = { before: withNote.personalEntries[0], after: completed.personalEntries[0] };
  expect(undoPersonalRecord(completed, snapshot).personalEntries)
    .toEqual(withNote.personalEntries);
  const changed = recordPersonal(completed, id, date, { note: "Diğer sekme" });
  expect(undoPersonalRecord(changed, snapshot)).toBe(changed);
});

it("tek alışkanlık molası diğer planları etkilemez ve geçmişi korur", () => {
  let state = setup();
  state.habits = state.habits.map(h => ({ ...h, active: h.id === "study" }));
  const now = new Date(2026, 9, 28, 12, 5);
  expect(nextReminder(state, now, new Set())?.habitId).toBe(id);
  state = schedulePlanBreak(state, date, "2026-10-30", date, id);
  expect(isPlanPaused(state, date)).toBe(false);
  expect(personalTasks(state, date)).toHaveLength(0);
  expect(dailyTasks(state, date).some(t => t.habitId === "study")).toBe(true);
  expect(nextReminder(state, now, new Set())?.habitId).not.toBe(id);
  expect(upcomingPlan(state, date)[0].habitBreaks.map(h => h.id)).toEqual([id]);
  expect(dayActivity(state, date, id).paused).toBe(true);
  expect(dayActivity(state, date).paused).toBe(false);
  state = schedulePlanBreak(state, "2026-10-30", "2026-11-01", date);
  state = endPlanBreak(state, "2026-10-29", id);
  expect(isPlanPaused(state, date, id)).toBe(true);
  expect(isPlanPaused(state, "2026-10-29", id)).toBe(false);
  expect(isPlanPaused(state, "2026-10-30")).toBe(true);
  expect(validateBackup(JSON.parse(JSON.stringify(state))).planBreaks)
    .toEqual(state.planBreaks);
});

describe("yaklaşan plan", () => {
  it("molayı, bitiş tarihini ve tamamlanmış haftalık hedefi önizlemeye yansıtır", () => {
    let state = setup();
    state.personalHabits[0].endDate = "2026-11-02";
    for (const day of ["2026-10-26", "2026-10-27", date]) {
      state = recordPersonal(state, id, day, { value: 5 });
    }
    state = schedulePlanBreak(state, "2026-10-30", "2026-10-31", date);
    const days = upcomingPlan(state, date);
    expect(days).toHaveLength(7);
    expect(days[1].tasks.some(t => t.habitId === id)).toBe(false);
    expect(days[2]).toMatchObject({ date: "2026-10-30", paused: true, tasks: [] });
    expect(days[5].tasks).toContainEqual(expect.objectContaining({
      habitId: id, weeklyTarget: 3, status: "pending",
    }));
    expect(days[6].tasks.some(t => t.habitId === id)).toBe(false);
  });

  it("yalnız henüz tamamlanmamış, süre içindeki plan günlerini sayar", () => {
    let state = setup();
    state.personalHabits[0].days = [0, 3, 4, 5];
    state.personalHabits[0].endDate = "2026-10-31";
    state = schedulePlanBreak(state, "2026-10-30", "2026-10-30", date);
    expect(remainingWeeklyPlanDays(
      state, state.personalHabits[0], date, "2026-11-01", [date],
    )).toEqual(["2026-10-29"]);
  });
});

describe("haftanın uygun günleri", () => {
  it("Pazartesi ve yıl sınırı doğru hesaplanır", () => {
    expect(weekStart("2027-01-03")).toBe("2026-12-28");
    expect(weekStart("2027-01-04")).toBe("2027-01-04");
    expect(weekStart(date)).toBe("2026-10-26");
  });
  it("aynı güne fazla miktar eklemek ek gün kazandırmaz", () => {
    let state = recordPersonal(setup(), id, "2026-10-26", { value: 5 });
    state = recordPersonal(state, id, "2026-10-26", { increment: 10 });
    state = recordPersonal(state, id, "2026-10-27", { value: 2 });
    expect(weeklyProgress(state, id, date)).toMatchObject({
      completed: 1,
      target: 3,
      met: false,
    });
    state = recordPersonal(state, id, "2026-10-27", { value: 5 });
    expect(weeklyProgress(state, id, date)?.completed).toBe(2);
  });
  it("ilk kayıt haftalık hedefi sabitler; sonraki hafta yeni hedefi alır", () => {
    let state = recordPersonal(setup(), id, "2026-10-26", { value: 5 });
    state.personalHabits[0].weeklyDays = 5;
    state = recordPersonal(state, id, date, { value: 5 });
    expect(weeklyProgress(state, id, date)).toMatchObject({
      target: 3,
      completed: 2,
    });
    expect(state.personalEntries.every((entry) => entry.weeklyDays === 3)).toBe(
      true,
    );
    vi.setSystemTime(new Date(2026, 10, 2, 12));
    expect(weeklyProgress(state, id, "2026-11-02")?.target).toBe(5);
    expect(weeklyProgress(state, id, "2026-11-01")?.target).toBe(3);
  });
  it("günlükten haftalığa geçince ilk yeni kaydetme de hedefi sabitler", () => {
    const initial = setup();
    initial.personalHabits[0].weeklyDays = null;
    let state = recordPersonal(initial, id, date, { value: 1 });
    state.personalHabits[0].weeklyDays = 3;
    state = recordPersonal(state, id, date, { increment: 1 });
    expect(state.personalEntries[0].weeklyDays).toBe(3);
    state.personalHabits[0].weeklyDays = 5;
    expect(weeklyProgress(state, id, date)?.target).toBe(3);
  });
  it("haftalık hedef sonrası kalan güne zorunlu adım koymaz", () => {
    let state = setup();
    for (const day of ["2026-10-26", "2026-10-27", date])
      state = recordPersonal(state, id, day, { value: 5 });
    expect(personalTasks(state, date)[0].status).toBe("done");
    vi.setSystemTime(new Date(2026, 9, 29, 12));
    expect(personalTasks(state, "2026-10-29")).toHaveLength(0);
    expect(dayActivity(state, "2026-10-29", id).completed).toBe(0);
    expect(weeklyProgress(state, id, "2026-10-29")?.completed).toBe(3);
  });
  it("geçmişte kayıt yoksa yeni haftalık ayarı başarı diye uygulamaz", () => {
    expect(weeklyProgress(setup(), id, "2026-10-18")).toBeNull();
    const state = recordPersonal(setup(), id, "2026-10-29", { value: 5 });
    expect(weeklyProgress(state, id, date)?.completed).toBe(0);
  });
  it("hedef plan günlerini aşamaz ve geçersiz gün hedefi reddedilir", () => {
    const habit = setup().personalHabits[0];
    expect(() =>
      personalHabitSchema.parse({ ...habit, weeklyDays: 8 }),
    ).toThrow();
    expect(() =>
      personalHabitSchema.parse({ ...habit, weeklyDays: 3, days: [1] }),
    ).toThrow();
  });
});

describe("planlı dinlenme", () => {
  it("başlangıç ve bitiş dahil, sonraki gün plan geri gelir", () => {
    const state = schedulePlanBreak(setup(), date, "2026-10-30", date);
    expect(isPlanPaused(state, "2026-10-27")).toBe(false);
    expect(isPlanPaused(state, date)).toBe(true);
    expect(isPlanPaused(state, "2026-10-30")).toBe(true);
    expect(isPlanPaused(state, "2026-10-31")).toBe(false);
    expect(dailyTasks(state, date)).toEqual([]);
    expect(personalTasks(state, date)).toEqual([]);
    expect(state.events).toHaveLength(0);
    expect(state.taskStates).toHaveLength(0);
  });
  it("mola geçmiş tamamlamaları silmez veya yeni işaret üretmez", () => {
    let state = recordPersonal(setup(), id, date, { value: 5 });
    const task = dailyTasks(state, date).find(
      (task) => task.habitId === "study",
    )!;
    state = completeTask(state, task, "done");
    const paused = schedulePlanBreak(state, date, "2026-10-30", date);
    expect(dailyTasks(paused, date)).toHaveLength(1);
    expect(personalTasks(paused, date)).toHaveLength(1);
    expect(paused.personalEntries).toEqual(state.personalEntries);
    expect(paused.taskStates).toEqual(state.taskStates);
    expect(dayActivity(paused, date)).toMatchObject({
      paused: true,
      completed: 2,
    });
  });
  it("erken dönüş önceki mola günlerini korur, geleceği kaldırır", () => {
    const state = schedulePlanBreak(
      setup(),
      "2026-10-26",
      "2026-10-30",
      "2026-10-26",
    );
    const resumed = endPlanBreak(state, date);
    expect(resumed.planBreaks[0]).toMatchObject({
      start: "2026-10-26",
      end: "2026-10-27",
    });
    expect(isPlanPaused(resumed, date)).toBe(false);
    expect(isPlanPaused(resumed, "2026-10-27")).toBe(true);
    expect(dailyTasks(resumed, date).length).toBeGreaterThan(0);
    const future = schedulePlanBreak(resumed, "2026-11-01", "2026-11-03", date);
    expect(endPlanBreak(future, date).planBreaks).toEqual(resumed.planBreaks);
  });
  it("geçersiz tarih aralığı yedeğe veya plana yazılmaz", () => {
    expect(() =>
      schedulePlanBreak(setup(), "2026-10-27", date, date),
    ).toThrow();
    expect(() =>
      schedulePlanBreak(setup(), date, "2026-10-27", date),
    ).toThrow();
    expect(() =>
      validateBackup({
        ...setup(),
        planBreaks: [{ id: "invalid", start: date, end: "2026-10-27" }],
      }),
    ).toThrow();
  });
});

describe("kişisel hatırlatmalar ve haftalık görünüm", () => {
  it("kişisel hatırlatma, sessiz saat, görülme ve günlük sınır çalışır", () => {
    const state = setup(),
      now = new Date(2026, 9, 28, 12);
    const reminder = nextReminder(state, now, new Set())!;
    expect(reminder.text).toContain("Esnek okuma");
    expect(nextReminder(state, now, new Set([reminder.key]))).toBeNull();
    state.settings.reminderLimit = 0;
    expect(nextReminder(state, now, new Set())).toBeNull();
    state.settings.reminderLimit = 3;
    state.settings.quietStart = "11:00";
    state.settings.quietEnd = "13:00";
    expect(nextReminder(state, now, new Set())).toBeNull();
  });
  it("mola ve haftalık hedef tamamlanınca hatırlatma gelmez", () => {
    const state = schedulePlanBreak(setup(), date, date, date);
    expect(
      nextReminder(state, new Date(2026, 9, 28, 12), new Set()),
    ).toBeNull();
    const single = setup();
    single.personalHabits[0].weeklyDays = 1;
    const met = recordPersonal(single, id, "2026-10-27", { value: 5 });
    expect(nextReminder(met, new Date(2026, 9, 28, 12), new Set())).toBeNull();
  });
  it("hafta hücreleri tamamlanma, kayıt, mola, bilinmeyen ve geleceği ayırır", () => {
    let state = recordPersonal(setup(), id, "2026-10-26", { value: 5 });
    state = recordPersonal(state, id, "2026-10-27", { value: 2 });
    state = schedulePlanBreak(state, date, date, date);
    const row = weekRows(state, date, date).find((row) => row.id === id)!;
    expect(row.cells.map((cell) => cell.status)).toEqual([
      "done",
      "recorded",
      "break",
      "future",
      "future",
      "future",
      "future",
    ]);
    expect(
      weekRows(state, "2026-10-19", date)
        .find((row) => row.id === id)!
        .cells.every((cell) => cell.status === "unknown"),
    ).toBe(true);
  });
  it("yeni hedef eski haftadaki kısmi kaydı tamamlanmış yapmaz", () => {
    const state = recordPersonal(setup(), id, "2026-10-20", { value: 2 });
    state.personalHabits[0].target = 1;
    const row = weekRows(state, "2026-10-19", date).find(
      (row) => row.id === id,
    )!;
    expect(row.cells[1].status).toBe("recorded");
    state.personalHabits[0].active = false;
    expect(
      weekRows(state, "2026-10-19", date).some((row) => row.id === id),
    ).toBe(true);
  });
  it("eski yedek yeni alanları alır, mola birleştirme ve CSV korunur", () => {
    const old = JSON.parse(JSON.stringify(setup()));
    delete old.planBreaks;
    delete old.personalHabits[0].weeklyDays;
    delete old.personalHabits[0].remind;
    expect(validateBackup(old)).toMatchObject({
      planBreaks: [],
      personalHabits: [{ weeklyDays: null, remind: false }],
    });
    const current = setup(),
      incoming = schedulePlanBreak(setup(), date, "2026-10-30", date);
    expect(previewMerge(current, incoming).newRecords).toBe(1);
    const merged = mergeStates(current, incoming);
    expect(merged.planBreaks).toHaveLength(1);
    expect(mergeStates(merged, incoming).planBreaks).toHaveLength(1);
    expect(recordsCsv(merged)).toContain("Planlı mola");
    expect(
      recordsCsv(recordPersonal(current, id, date, { value: 5 })),
    ).toContain("Haftalık gün hedefi: 3");
  });
});

import { habitHistory } from "../src/domain/habitHistory";

it("son gün dahil, sonraki gün görev ve bildirim yok, eski kayıt düzenlenebilir", () => {
  let s = setup();
  s.personalHabits[0].endDate = date;
  expect(personalTasks(s,date)).toHaveLength(1);
  expect(personalTasks(s,"2026-10-29")).toHaveLength(0);
  s.habits = s.habits.map(h => ({...h,active:false}));
  expect(nextReminder(s,new Date(2026,9,29,12,5),new Set())).toBeFalsy();
  expect(() => recordPersonal(s,id,"2026-10-29",{increment:1})).toThrow();
  s = recordPersonal(s,id,date,{value:5});
  s.personalHabits[0].endDate = "2026-10-27";
  expect(recordPersonal(s,id,date,{note:"koru"}).personalEntries[0].value).toBe(5);
  expect(personalHabitSchema.safeParse({...s.personalHabits[0],endDate:"2026-09-30"}).success).toBe(false);
});

it("28 günlük dönemler çakışmaz, eski hedef ve bitiş tarihi korunur", () => {
  let s = setup();
  s.personalHabits[0].startDate = "2026-08-01";
  s.personalHabits[0].endDate = date;
  for(const d of ["2026-09-02","2026-09-03","2026-09-30","2026-10-01","2026-10-28"])
    s = recordPersonal(s,id,d,{value:5});
  s.personalHabits[0].target = 10;
  s = recordPersonal(s,id,"2026-10-27",{value:4});
  const result = habitHistory(s,s.personalHabits[0],"2026-12-13");
  expect(result).toMatchObject({previous:2,recent:2,total:5,comparable:true});
  expect(result.weeks[7]).toMatchObject({done:1,recorded:2});
});
