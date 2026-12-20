import { useState } from "react";
import { Leaf } from "lucide-react";
import { useStore } from "../app/Store";
import { Button, Card, Modal } from "../components/UI";
import { inHabitPeriod, weeklyProgress } from "../domain/personal";
import { isPlanPaused } from "../domain/breaks";
import { dateLabel } from "../domain/dates";
import { remainingWeeklyPlanDays } from "../domain/upcoming";
import { useLocalDay } from "../platform/day";
import { PersonalLog } from "./PersonalLog";

export function WeeklyGoals() {
  const { state } = useStore();
  const today = useLocalDay();
  const [editing, setEditing] = useState<string | null>(null);
  const goals = state.personalHabits
    .filter((habit) => habit.active && inHabitPeriod(habit, today))
    .map((habit) => ({
      habit,
      progress: weeklyProgress(state, habit.id, today),
    }))
    .filter((item) => item.progress !== null);
  if (!goals.length) return null;
  return (
    <section
      className="weekly-personal-goals"
      aria-label="Bu haftanın kişisel hedefleri"
    >
      <div className="section-title">
        <div>
          <h2>Bu haftanın küçük hedefleri</h2>
          <p>Pazartesi–Pazar · Uygun günlerini sen seç.</p>
        </div>
      </div>
      {goals.map(({ habit, progress }) => {
        if (!progress) return null;
        const remaining = progress.target - progress.completed;
        const available = remainingWeeklyPlanDays(
          state, habit, today, progress.end, progress.completedDates,
        );
        const shortage = remaining - available.length;
        return (
        <Card key={habit.id} className="weekly-personal-goal">
          <div className="habit-top">
            <span className="icon-box sage">
              <Leaf size={20} />
            </span>
            <div>
              <h3>{habit.title}</h3>
              <p>
                {progress.completed} / {progress.target} gün tamamlandı
              </p>
            </div>
            <span className="pill">
              {progress.met
                ? "Haftalık hedef tamam"
                : `Hedefe ${remaining} gün`}
            </span>
          </div>
          <div
            className="linear-progress"
            role="progressbar"
            aria-label={`${habit.title} haftalık gün ilerlemesi`}
            aria-valuemin={0}
            aria-valuemax={progress.target}
            aria-valuenow={Math.min(progress.completed, progress.target)}
            aria-valuetext={`${progress.completed} / ${progress.target} gün`}
          >
            <i
              style={{
                width: `${Math.min(100, (progress.completed / progress.target) * 100)}%`,
              }}
            />
          </div>
          {!progress.met && (
            <div className="weekly-availability">
              <p><strong>{available.length
                ? `Bu hafta planda ${available.length} uygun gün var`
                : "Bu hafta planda uygun gün kalmadı"}</strong></p>
              {available.length > 0 && (
                <ul aria-label="Kalan uygun günler">
                  {available.map(date => <li key={date}>{date === today ? "Bugün" : dateLabel(date)}</li>)}
                </ul>
              )}
              {shortage > 0 && <p className="help">
                Hedef için plandaki günlere ek olarak {shortage} gün daha gerekiyor.
                Yaptığın bir adımı alışkanlık kartından geçmişe kaydedebilirsin.
              </p>}
            </div>
          )}
          {!isPlanPaused(state, today, habit.id) && (
            <Button variant="secondary" onClick={() => setEditing(habit.id)}>
              Bugünün kaydını aç
            </Button>
          )}
        </Card>
        );
      })}
      {editing && (
        <Modal
          title="Kişisel alışkanlık kaydı"
          onClose={() => setEditing(null)}
        >
          <PersonalLog
            habitId={editing}
            initialDate={today}
            onSaved={() => setEditing(null)}
          />
        </Modal>
      )}
    </section>
  );
}
