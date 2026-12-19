import { shiftDate } from "./dates";
import type { AppState, PersonalHabit } from "./types";

export function habitHistory(state: AppState, habit: PersonalHabit, today: string, periodsBack = 0) {
  const end = habit.endDate && habit.endDate < today ? habit.endDate : today;
  const entries = state.personalEntries.filter(e => e.habitId === habit.id && e.date <= today);
  const completed = new Set(entries.filter(e => e.value >= e.target).map(e => e.date));
  const weeks = Array.from({length: 8}, (_, i) => {
    const last = shiftDate(end, (i-7)*7 - periodsBack*56);
    const first = shiftDate(last, -6);
    const dates = entries.filter(e => e.date >= first && e.date <= last);
    return {
      first, last,
      recorded: dates.length,
      done: dates.filter(e => completed.has(e.date)).length,
    };
  });
  const count = (start: number) => weeks.slice(start,start+4).reduce((n,w) => n+w.done,0);
  return {weeks, recent: count(4), previous: count(0), total: completed.size,
    hasEarlierEntries: entries.some(e => e.date < weeks[0].first),
    comparable: entries.some(e => e.date >= weeks[0].first && e.date <= weeks[3].last)};
}
