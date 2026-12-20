import type { AppState } from "../domain/types";
import { localDate } from "../domain/dates";
import { eventLabels } from "../domain/journey";

// Quoting handles separators/newlines. The apostrophe prevents Excel formulas
// in user-written titles and notes, including whitespace-prefixed formulas.
export function csvCell(value: string | number): string {
  let text = (
    typeof value === "number"
      ? value.toLocaleString("tr-TR", {
          useGrouping: false,
          maximumSignificantDigits: 15,
        })
      : value
  ).replace(/\u0000/g, "");
  if (typeof value === "string" && /^[\s\u0000-\u001f]*[=+\-@]/.test(text))
    text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function recordsCsv(state: AppState): string {
  const rows: Array<Array<string | number>> = [
    ...state.planBreaks.map((range) => [
      range.start,
      "Planlı mola",
      range.habitId
        ? state.habits.find(h => h.id === range.habitId)?.title ??
          state.personalHabits.find(h => h.id === range.habitId)?.title ?? range.habitId
        : "Bütün günlük plan",
      "",
      "",
      range.end,
      "Mola bitiş tarihi hedef/durum sütunundadır.",
    ]),
    ...state.events.map((entry) => [
      entry.date,
      "Rehberli kayıt",
      eventLabels[entry.type][0],
      entry.value,
      eventLabels[entry.type][1],
      "",
      String(
        entry.data.description ?? entry.data.topic ?? entry.data.reason ?? "",
      ),
    ]),
    ...state.taskStates.map((entry) => [
      entry.date,
      "Plan işareti",
      state.habits.find((habit) => habit.id === entry.habitId)?.title ??
        entry.habitId,
      "",
      "",
      { done: "Tamamlandı", skipped: "Atlandı", snoozed: "Ertelendi" }[
        entry.status
      ],
      "",
    ]),
    ...state.personalEntries.map((entry) => [
      entry.date,
      "Kişisel alışkanlık",
      entry.title,
      entry.value,
      entry.unit,
      entry.target,
      entry.weeklyDays === null
        ? entry.note
        : [entry.note, `Haftalık gün hedefi: ${entry.weeklyDays}`]
            .filter(Boolean)
            .join("\n"),
    ]),
    ...state.reflections.map((entry) => [
      entry.date,
      "Günlük değerlendirme",
      "Günün hissi",
      entry.mood ?? "",
      "/5",
      "",
      [
        entry.note,
        entry.obstacle && `Zorlayan: ${entry.obstacle}`,
        entry.nextStep && `Sonraki adım: ${entry.nextStep}`,
      ]
        .filter(Boolean)
        .join("\n"),
    ]),
  ];
  rows.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  return (
    "\ufeff" +
    [
      [
        "Tarih",
        "Kayıt türü",
        "Alan",
        "Miktar / his",
        "Birim",
        "Hedef / durum",
        "Not",
      ],
      ...rows,
    ]
      .map((row) => row.map(csvCell).join(";"))
      .join("\r\n") +
    "\r\n"
  );
}

export function downloadCsv(state: AppState) {
  const blob = new Blob([recordsCsv(state)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `aliskan-kayitlar-${localDate()}.csv`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
