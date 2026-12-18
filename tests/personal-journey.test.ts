import { describe, expect, it } from "vitest";
import "fake-indexeddb/auto";
import { createInitialState } from "../src/domain/defaults";
import {
  personalHabitSchema,
  reflectionSchema,
  stateSchema,
  type PersonalHabit,
} from "../src/domain/types";
import { personalTasks, recordPersonal } from "../src/domain/personal";
import { dayActivity, journeySummary, monthCells } from "../src/domain/journey";
import { nextTask, completeTask, dailyTasks } from "../src/domain/tasks";
import { csvCell, recordsCsv } from "../src/data/csv";
import { mergeStates, previewMerge, validateBackup } from "../src/data/backup";
import { loadState, mutateState, saveState } from "../src/data/database";

const date = "2026-10-25";
const habit: PersonalHabit = {
  weeklyDays: null,
  remind: false,
  id: "personal:test-reading",
  title: "Kitap oku",
  target: 5,
  unit: "sayfa",
  time: "18:00",
  days: [0, 1, 2, 3, 4, 5, 6],
  active: true,
  startDate: "2026-10-01",
  cue: "Çaydan sonra",
  why: "Kendime zaman ayırmak",
};
function setup() {
  const state = createInitialState();
  state.personalHabits = [{ ...habit, days: [...habit.days] }];
  return state;
}
function reflection(day = date) {
  return reflectionSchema.parse({
    id: day,
    date: day,
    mood: null,
    note: "Kısa bir okuma iyi geldi.",
    obstacle: "",
    nextStep: "",
    at: `${day}T12:00:00Z`,
  });
}

describe("kişisel alışkanlıkların güvenilir takibi", () => {
  it("boş ad, geçersiz hedef ve tekrarlanan gün reddedilir", () => {
    for (const patch of [
      { title: "  " },
      { target: 0 },
      { target: NaN },
      { days: [] },
      { days: [1, 1] },
    ])
      expect(() => personalHabitSchema.parse({ ...habit, ...patch })).toThrow();
    expect(
      personalHabitSchema.parse({ ...habit, title: "  Kitap oku  " }).title,
    ).toBe("Kitap oku");
  });
  it("başlangıç, tekrar günleri ve arşiv planı belirler", () => {
    const state = setup();
    expect(personalTasks(state, "2026-09-30")).toEqual([]);
    expect(personalTasks(state, date)).toHaveLength(1);
    state.personalHabits[0].days = [1];
    expect(personalTasks(state, date)).toEqual([]);
    expect(personalTasks(state, "2026-10-26")).toHaveLength(1);
    state.personalHabits[0].active = false;
    expect(personalTasks(state, "2026-10-26")).toEqual([]);
  });
  it("kişisel adım sıradaki görev seçimine katılır", () => {
    const state = setup();
    const next = nextTask(
      [...dailyTasks(state, date), ...personalTasks(state, date)],
      "18:05",
    );
    expect(next?.habitId).toBe(habit.id);
  });
  it("artış atomiktir, günlük toplam ve not aynı kaydı günceller", () => {
    let state = recordPersonal(setup(), habit.id, date, { increment: 1 });
    state = recordPersonal(state, habit.id, date, { increment: 1 });
    expect(state.personalEntries[0].value).toBe(2);
    state = recordPersonal(state, habit.id, date, {
      value: 4,
      note: "Güzel bölüm",
    });
    state = recordPersonal(state, habit.id, date, { note: "Yeni not" });
    expect(state.personalEntries).toHaveLength(1);
    expect(state.personalEntries[0]).toMatchObject({
      value: 4,
      note: "Yeni not",
    });
    expect(personalTasks(state, date)[0].status).toBe("pending");
    state = recordPersonal(state, habit.id, date, { increment: 1 });
    expect(personalTasks(state, date)[0].status).toBe("done");
  });
  it("hedef, birim ve ad değişikliği önceki günü yeniden yorumlamaz", () => {
    let state = recordPersonal(setup(), habit.id, date, { value: 5 });
    state.personalHabits[0] = {
      ...state.personalHabits[0],
      title: "Okuma sürem",
      target: 20,
      unit: "dk",
    };
    expect(personalTasks(state, date)[0]).toMatchObject({
      title: "Kitap oku",
      target: 5,
      unit: "sayfa",
      status: "done",
    });
    state = recordPersonal(state, habit.id, date, { note: "Hedef değişti" });
    expect(state.personalEntries[0]).toMatchObject({
      title: "Kitap oku",
      target: 5,
      unit: "sayfa",
    });
    expect(personalTasks(state, "2026-10-26")[0]).toMatchObject({
      title: "Okuma sürem",
      target: 20,
      unit: "dk",
      status: "pending",
    });
  });
  it("geçersiz miktar ve eksik alışkanlık sessizce yazılmaz", () => {
    expect(() =>
      recordPersonal(setup(), habit.id, date, { value: -1 }),
    ).toThrow();
    expect(() =>
      recordPersonal(setup(), habit.id, date, { value: 100001 }),
    ).toThrow();
    expect(() =>
      recordPersonal(setup(), "personal:missing", date, { value: 1 }),
    ).toThrow();
  });
  it("eşzamanlı iki artış aynı IndexedDB kaydında birleşir", async () => {
    await saveState(setup());
    await Promise.all([
      mutateState((s) => recordPersonal(s, habit.id, date, { increment: 1 })),
      mutateState((s) => recordPersonal(s, habit.id, date, { increment: 1 })),
    ]);
    expect((await loadState()).personalEntries).toHaveLength(1);
    expect((await loadState()).personalEntries[0].value).toBe(2);
  });
});

describe("takvim ve günlük anlamı", () => {
  it("boş gün bilinmeyendir, sıfır kayıt tamamlanma değildir", () => {
    const state = setup();
    expect(dayActivity(state, date)).toMatchObject({
      hasActivity: false,
      completed: 0,
    });
    const zero = recordPersonal(state, habit.id, date, { value: 0 });
    expect(dayActivity(zero, date)).toMatchObject({
      hasActivity: true,
      completed: 0,
    });
  });
  it("elle işaret, gerçek miktar ve tüketim ayrılır", () => {
    let state = setup();
    state = completeTask(
      state,
      dailyTasks(state, date).find((task) => task.habitId === "study")!,
      "done",
    );
    state.events = [
      {
        id: "smoking",
        date,
        type: "smoking",
        value: 2,
        at: `${date}T12:00:00Z`,
        source: "manual",
        data: {},
      },
    ];
    expect(dayActivity(state, date).completed).toBe(1);
    expect(dayActivity(state, date, "smoking").completed).toBe(0);
    expect(dayActivity(state, date, habit.id).hasActivity).toBe(false);
  });
  it("arşiv veya hedef değişikliği takvimde eski tamamlanmayı bozmaz", () => {
    const state = recordPersonal(setup(), habit.id, date, { value: 5 });
    state.personalHabits[0].active = false;
    state.personalHabits[0].target = 100;
    expect(dayActivity(state, date, habit.id).completed).toBe(1);
    expect(dayActivity(state, date, "study").hasActivity).toBe(false);
  });
  it("varsayılan his uydurulmaz ve boş günlük reddedilir", () => {
    expect(reflection().mood).toBeNull();
    expect(() =>
      reflectionSchema.parse({ ...reflection(), note: "   " }),
    ).toThrow();
    expect(() =>
      reflectionSchema.parse({ ...reflection(), mood: 6 }),
    ).toThrow();
    const state = setup();
    state.reflections = [reflection()];
    expect(dayActivity(state, date)).toMatchObject({
      hasActivity: true,
      completed: 0,
    });
    expect(dayActivity(state, date, habit.id).hasActivity).toBe(false);
  });
  it("kilometre taşı günleri tek sayar, gelecek ve eski hafta ayrılır", () => {
    let state = recordPersonal(setup(), habit.id, date, { value: 5 });
    state = recordPersonal(state, habit.id, "2026-10-01", { value: 5 });
    state = recordPersonal(state, habit.id, "2026-10-26", { value: 5 });
    state.reflections = [reflection(), reflection("2026-10-24")];
    expect(journeySummary(state, date)).toMatchObject({
      totalDays: 3,
      weeklyDays: 2,
      reflectionDays: 2,
      personalGoals: 1,
      milestones: [1, 3],
      nextMilestone: 7,
    });
  });
  it("Pazartesi başlangıcı ve artık yıl takvimi doğrudur", () => {
    expect(monthCells("2026-06")[0]).toBe("2026-06-01");
    expect(monthCells("2026-10").slice(0, 4)).toEqual([
      null,
      null,
      null,
      "2026-10-01",
    ]);
    expect(monthCells("2024-02").filter(Boolean)).toHaveLength(29);
  });
});

describe("yedek ve CSV", () => {
  it("CSV alanları ve ondalık miktarları Türkçe sunulur", () => {
    let state = setup();
    state.events = [
      {
        id: "minutes",
        type: "study",
        date,
        value: 2.5,
        data: {},
        source: "manual",
        at: `${date}T12:00:00Z`,
      },
    ];
    state = completeTask(
      state,
      dailyTasks(state, date).find((task) => task.habitId === "study")!,
      "done",
    );
    const csv = recordsCsv(state);
    expect(csv).toContain('"Çalışma";"2,5";"dk"');
    expect(csv).toContain('"Tamamlandı"');
    expect(csvCell(0.25)).toBe('"0,25"');
  });
  it("eski yedek yeni boş alanlarla açılır ve kişisel alanlar turu kayıpsızdır", () => {
    const state = recordPersonal(setup(), habit.id, date, {
      value: 5,
      note: "Türkçe not",
    });
    state.reflections = [reflection()];
    const restored = validateBackup(JSON.parse(JSON.stringify(state)));
    expect(restored.personalEntries).toEqual(state.personalEntries);
    expect(restored.reflections).toEqual(state.reflections);
    const old = JSON.parse(JSON.stringify(createInitialState()));
    delete old.personalHabits;
    delete old.personalEntries;
    delete old.reflections;
    for (const habit of old.habits) {
      delete habit.cue;
      delete habit.why;
    }
    expect(validateBackup(old)).toMatchObject({
      personalHabits: [],
      personalEntries: [],
      reflections: [],
    });
    expect(validateBackup(old).habits[0].cue).toBe("");
  });
  it("birleştirme önizlemesi yeni alışkanlık, miktar ve günlükleri kapsar", () => {
    const current = recordPersonal(setup(), habit.id, date, { value: 2 });
    const incoming = recordPersonal(setup(), habit.id, date, { value: 5 });
    incoming.reflections = [reflection()];
    expect(previewMerge(current, incoming)).toMatchObject({
      newRecords: 1,
      duplicateRecords: 2,
      conflictingRecords: 1,
    });
    const merged = mergeStates(current, incoming);
    expect(merged.personalEntries[0].value).toBe(2);
    expect(merged.reflections).toHaveLength(1);
    expect(mergeStates(merged, incoming).reflections).toHaveLength(1);
    expect(stateSchema.parse(merged)).toEqual(merged);
  });
  it("aynı güne tekrarlanan kişisel kayıt ve günlük reddedilir", () => {
    const state = recordPersonal(setup(), habit.id, date, { value: 1 });
    expect(() =>
      validateBackup({
        ...state,
        personalEntries: [state.personalEntries[0], state.personalEntries[0]],
      }),
    ).toThrow();
    expect(() =>
      validateBackup({ ...state, reflections: [reflection(), reflection()] }),
    ).toThrow();
  });
  it("CSV formülleri ve tırnakları kaçışlar, Türkçeyi ve çok satırı korur", () => {
    expect(csvCell('a;"b"\nc')).toBe('"a;""b""\nc"');
    for (const text of ["=SUM(A1)", "  +1", "\t@cmd", "-2", "\n=cmd"])
      expect(csvCell(text)).toContain("'");
    expect(csvCell(5)).toBe('"5"');
    const state = recordPersonal(setup(), habit.id, date, {
      value: 5,
      note: '=WEBSERVICE("url")',
    });
    state.reflections = [reflection()];
    const csv = recordsCsv(state);
    expect(csv.startsWith("\ufeff")).toBe(true);
    expect(csv).toContain("Kitap oku");
    expect(csv).toContain("'=WEBSERVICE");
    expect(csv).toContain("Kısa bir okuma iyi geldi.");
    expect(csv).not.toContain("data:image");
  });
});
