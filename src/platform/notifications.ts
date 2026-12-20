import { useEffect, useRef, useState } from "react";
import { useStore } from "../app/Store";
import { nextReminder } from "../domain/reminders";
import { isPlanPaused } from "../domain/breaks";
import { localDate } from "../domain/dates";

export async function requestNotifications(): Promise<boolean> {
  if (!("Notification" in window)) return false;
  try {
    return (await Notification.requestPermission()) === "granted";
  } catch {
    return false;
  }
}
export function useReminders() {
  const { state } = useStore();
  const seen = useRef(new Set<string>());
  const [shown, setShown] = useState<ReturnType<typeof nextReminder>>(null);
  useEffect(() => {
    if (!state.onboarded) return;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      if (isPlanPaused(state, localDate())) {
        setShown(null);
        return;
      }
      const reminder = nextReminder(state, new Date(), seen.current);
      if (!reminder) {
        const date = localDate();
        setShown(current => current && isPlanPaused(state, date, current.habitId) ? null : current);
        return;
      }
      seen.current.add(reminder.key);
      setShown(reminder);
      if (
        state.settings.notifications &&
        "Notification" in window &&
        Notification.permission === "granted"
      )
        navigator.serviceWorker?.ready
          .then((registration) =>
            registration.showNotification("Aliskan · Küçük bir hatırlatma", {
              body: reminder.text,
              tag: reminder.id,
            }),
          )
          .catch(() => {});
    };
    check();
    const interval = setInterval(check, 15000);
    return () => clearInterval(interval);
  }, [state]);
  const message = shown && !isPlanPaused(state, localDate(), shown.habitId) ? shown.text : "";
  return { message, clear: () => setShown(null) };
}
