import { completeTask, dailyTasks } from "./tasks";
import { eventSchema, type AppState, type HabitEvent } from "./types";

export function addStudyRecord(
  state: AppState,
  input: { id: string; date: string; minutes: number; topic: string; timerMinutes?: number },
  today: string,
): AppState {
  if (state.events.some(event => event.id === input.id)) return state;
  if (input.date > today || input.minutes <= 0)
    throw new Error("Çalışma tarihini ve süresini kontrol et.");
  const fromTimer = input.timerMinutes !== undefined;
  const event: HabitEvent = eventSchema.parse({
    id: input.id,
    type: "study",
    value: input.minutes,
    date: input.date,
    at: new Date().toISOString(),
    source: "manual",
    data: {
      topic: input.topic.trim(),
      habitId: "study",
      ...(fromTimer ? { sessionTotal: input.timerMinutes } : { enteredDuration: true }),
    },
  });
  const next = { ...state, events: [...state.events, event] };
  if (!fromTimer && input.date !== today) return next;
  const task = dailyTasks(state, input.date).find(task => task.habitId === "study");
  if (!task || task.status === "done") return next;
  const total = next.events.reduce((sum, event) =>
    event.type === "study" && event.date === input.date ? sum + event.value : sum, 0);
  const planTime = state.taskStates.find(mark => mark.id === task.id)?.time;
  return total >= task.target ? completeTask(next, task, "done", planTime, true) : next;
}
