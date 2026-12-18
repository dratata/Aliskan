import { useState } from "react";
import { Leaf } from "lucide-react";
import { useStore } from "../app/Store";
import { Button, Card, Modal } from "../components/UI";
import { inHabitPeriod, weeklyProgress } from "../domain/personal";
import { isPlanPaused } from "../domain/breaks";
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
      {goals.map(({ habit, progress }) => (
        <Card key={habit.id} className="weekly-personal-goal">
          <div className="habit-top">
            <span className="icon-box sage">
              <Leaf size={20} />
            </span>
            <div>
              <h3>{habit.title}</h3>
              <p>
                {progress!.completed} / {progress!.target} gün tamamlandı
              </p>
            </div>
            <span className="pill">
              {progress!.met
                ? "Haftalık hedef tamam"
                : `${progress!.target - progress!.completed} gün kaldı`}
            </span>
          </div>
          <div
            className="linear-progress"
            role="progressbar"
            aria-label={`${habit.title} haftalık gün ilerlemesi`}
            aria-valuemin={0}
            aria-valuemax={progress!.target}
            aria-valuenow={Math.min(progress!.completed, progress!.target)}
            aria-valuetext={`${progress!.completed} / ${progress!.target} gün`}
          >
            <i
              style={{
                width: `${Math.min(100, (progress!.completed / progress!.target) * 100)}%`,
              }}
            />
          </div>
          <p className="help">
            Bir gün, o günün küçük miktar hedefine ulaştığında sayılır. Aynı
            güne ek kayıt haftalık gün sayısını artırmaz.
          </p>
          {!isPlanPaused(state, today) && (
            <Button variant="secondary" onClick={() => setEditing(habit.id)}>
              Bugünün kaydını aç
            </Button>
          )}
        </Card>
      ))}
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
