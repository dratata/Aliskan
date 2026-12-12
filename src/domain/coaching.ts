import type { AppState, Task, HabitId, HabitEvent } from "./types";
import { clockMinutes, inTimeWindow } from "./dates";
import { latestScore } from "./analytics";
import { nextTask } from "./tasks";
import { findTimer } from "./timers";
import { studyPlan } from "./adaptation";

export type Budget = 0 | 2 | 5 | 10;
export type Suggestion = {
  id: HabitId | "breathing";
  title: string;
  reason: string;
  minutes?: number;
  time?: string;
};

export function studyBlock(target: number, total: number) {
  let remaining = total;
  for (const minutes of studyPlan(target)) {
    if (remaining < minutes) return Math.max(2, Math.ceil(minutes - remaining));
    remaining -= minutes;
  }
  return 0;
}

export function remainingActivity(task: Task, events: HabitEvent[]) {
  const minutes = events.reduce((n, e) => {
    if (e.date !== task.date) return n;
    if (task.habitId === "family" && e.type === "family") return n + e.value;
    if (e.type === "exercise" && e.data.habitId === task.habitId && task.habitId.startsWith("exercise"))
      return n + e.value;
    return n;
  }, 0);
  return Math.max(0, Math.ceil((task.target - minutes) * 2) / 2);
}

export function suggestStep(
  state: AppState, tasks: Task[], today: string, clock: string, budget: Budget,
): Suggestion {
  const now = clockMinutes(clock);
  const events = state.events.filter(e => e.date === today);
  const energy = latestScore(events, "energy"), stress = latestScore(events, "stress");
  const quiet = inTimeWindow(clock, state.settings.quietStart, state.settings.quietEnd);
  const { childAwakeStart, childAwakeEnd } = state.profile;
  const studied = events.reduce((n, e) => e.type === "study" ? n + e.value : n, 0);
  const breakStep = (reason: string): Suggestion => {
    const old = findTimer(state, "breathing", undefined);
    if (budget && old && !old.saved && old.remaining > budget * 60)
      return { id: "breathing", title: "Nefes molan bekliyor",
        reason: "Kalan " + Math.ceil(old.remaining / 60) + " dk seçtiğin süreyi aşıyor. İstersen daha sonra devam et." };
    return old && !old.saved
      ? { id: "breathing", title: "Nefes molana dön", reason: "Önceki nefes oturumunun süresini korudum." }
      : { id: "breathing", title: "Bir dakika nefes", minutes: 1, reason };
  };
  const available = tasks.map(t => t.habitId === "family" || t.habitId.startsWith("exercise")
    ? { ...t, target: remainingActivity(t, events) } : t).filter(t => {
    if (t.target <= 0) return false;
    const scheduled = clockMinutes(t.time);
    if (t.status === "done" || t.status === "skipped") return false;
    if (t.status === "snoozed" && scheduled > now) return false;
    if (quiet && t.habitId !== "night") return false;
    if (t.habitId === "family") {
      const left = (clockMinutes(childAwakeEnd) - now + 1440) % 1440;
      if (!inTimeWindow(clock, childAwakeStart, childAwakeEnd) || left < t.target) return false;
    }
    if (t.habitId === "morning" && Math.abs(now - scheduled) > 120) return false;
    if (t.habitId === "exerciseLunch" && now > scheduled + 150) return false;
    if (t.habitId === "smoking" && scheduled > now) return false;
    if (t.habitId === "night" && scheduled - now > 30) return false;
    if (t.habitId.startsWith("exercise") && events.some(e => e.type === "exercise" && e.data.pain === true)) return false;
    if (t.habitId === "study" && studied >= t.target) return false;
    if (t.habitId === "exerciseEvening" && scheduled - now > 120) return false;
    if (!budget) return scheduled <= now + 30 && (scheduled >= now - 120 || t.habitId === "study" || t.habitId === "water");
    if (t.habitId === "study") {
      const old = findTimer(state, "study", "study");
      return !old || old.saved || old.remaining <= budget * 60;
    }
    if (t.habitId === "night" || t.habitId === "morning")
      return (t.habitId === "night" ? state.nightSteps : state.morningSteps)
        .reduce((n, s) => n + s.minutes, 0) <= budget;
    if (t.habitId === "smoking") return budget >= 5;
    if (t.habitId === "nutrition") return scheduled <= now;
    return t.habitId === "water" || t.target <= budget;
  });
  const next = nextTask(available, clock);
  if (!budget && next?.habitId !== "night" && (stress !== null && stress >= 7 || energy !== null && energy <= 3))
    return breakStep(stress !== null && stress >= 7
      ? "Bugünkü son stres puanın " + stress + "/10. Bir dakika boyunca nefesini zorlamadan yavaşla."
      : "Bugün enerjini " + energy + "/10 olarak kaydettin. Önce kısa bir mola verebilirsin.");
  const task = budget && !quiet
    ? available.find(t => t.habitId === "study" && (studied > 0 || (budget === 2 && next?.habitId !== "exerciseLunch" && next?.habitId !== "exerciseEvening" && next?.habitId !== "family"))) ?? next
    : next;
  if (!task) {
    if (tasks.length && tasks.every(t => t.status === "done"))
      return breakStep("Bugünkü planını tamamladın. İstersen burada bırakabilir ya da bir nefes molası verebilirsin.");
    if (quiet) return breakStep("Sessiz saatlerindesin. Hazırsan ekranı bırakıp dinlenebilirsin.");
    return breakStep(budget ? "Bu süreye uygun bir plan adımı kalmadı. Rahat bir nefes molası deneyebilirsin."
      : "Şu an planında bekleyen yakın bir adım yok. İstersen kısa bir mola ver.");
  }
  const id = task.habitId;
  const base = { id, time: task.time };
  if (id === "study") {
    const old = findTimer(state, "study", "study");
    if (old && !old.saved)
      return { ...base, title: "Çalışmana dön", reason: "Yarım kalan oturumun hazır. Konuyu ve süreyi korudum." };
    const block = studyBlock(task.target, studied);
    const minutes = budget ? Math.min(block, budget) : block;
    return { ...base, minutes, title: minutes + " dakika odaklan",
      reason: studied > 0
        ? "Bugün " + Number(studied.toFixed(1)).toLocaleString("tr-TR") + " dk çalıştın. Günlük hedefin " + task.target + " dk. Kaldığın konudan devam edebilirsin."
        : "Tek bir konu seç ve ilk sayfayı aç. Süre bitince devam edip etmeyeceğine sen karar ver." };
  }
  const target = task.target.toLocaleString("tr-TR");
  const tips = {
    water: "Bardağını doldur. İçtiğin miktarı su ekranından kaydet.",
    smoking: "İsteğini fark ettiğinde beş dakika beklemeyi dene. Bu sırada kısa bir yürüyüş yapabilirsin.",
    family: "Telefonu kenara koy. Birlikte " + target + " dakikalık bir oyun seçin.",
    night: "Ekranı bırakıp uykuya geçmeye hazırlan. İlk adımı birlikte tamamlayalım.",
    morning: "Perdeleri açıp gün ışığına çık. Sonra hazır olduğunda sıradaki adıma geç.",
    nutrition: "Yemekten sonra bir şeyler yemek istiyorsan önce açlığını değerlendir.",
    exerciseLunch: "Öğle molasında " + target + " dakika rahat tempoda hareket et. Ağrı hissedersen dur.",
    exerciseEvening: "Akşam için " + target + " dakika ayır. İlk hareketi rehberle birlikte dene.",
  };
  return { ...base, title: task.title, reason: tips[id],
    minutes: id.startsWith("exercise") || id === "family" ? task.target : undefined };
}
