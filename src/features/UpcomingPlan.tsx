import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { useStore } from "../app/Store";
import { Button, Modal } from "../components/UI";
import { dateLabel } from "../domain/dates";
import { upcomingPlan } from "../domain/upcoming";

const shortDay = new Intl.DateTimeFormat("tr-TR", { weekday: "short" });

export function UpcomingPlan({ today }: { today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="upcoming-trigger">
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <CalendarDays size={17} /> Önümüzdeki 7 gün
      </Button>
      {open && (
        <Modal title="Önümüzdeki 7 gün" onClose={() => setOpen(false)}>
          <DayPicker key={today} today={today} />
        </Modal>
      )}
    </div>
  );
}

function DayPicker({ today }: { today: string }) {
  const { state } = useStore();
  const [index, setIndex] = useState(0);
  const days = upcomingPlan(state, today);
  const selected = days[index];
  return (
    <div className="stack upcoming-plan">
      <div className="upcoming-days" role="group" aria-label="Plan günü">
        {days.map((day, i) => (
          <button
            key={day.date}
            type="button"
            aria-pressed={i === index}
            aria-label={`${dateLabel(day.date)} · ${day.paused ? "Planlı mola" : `${day.tasks.length} adım`}`}
            onClick={() => setIndex(i)}
          >
            <span>{shortDay.format(new Date(`${day.date}T12:00`))}</span>
            <strong>{Number(day.date.slice(-2))}</strong>
            <small>{day.paused ? "Ⅱ" : day.tasks.length}</small>
          </button>
        ))}
      </div>
      <div aria-live="polite" className="upcoming-details">
        <h3>{index === 0 && "Bugün · "}{dateLabel(selected.date)}</h3>
        {selected.paused ? (
          <p>Planlı mola</p>
        ) : !selected.tasks.length ? (
          <p>Bu gün için bekleyen adım yok.</p>
        ) : (
          <ul>
            {selected.tasks.map(task => (
              <li key={task.id}>
                <time dateTime={task.time}>{task.time}</time>
                <div>
                  <strong>{task.title}</strong>
                  <p>{"weeklyTarget" in task && task.weeklyTarget ? "Haftalık hedef · " : ""}{task.target.toLocaleString("tr-TR")} {task.unit}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {selected.habitBreaks.length > 0 && (
          <ul className="scoped-breaks" aria-label="Moladaki alışkanlıklar">
            {selected.habitBreaks.map(habit => (
              <li key={habit.id}><span aria-hidden="true">Ⅱ</span><span>{habit.title} · Molada</span></li>
            ))}
          </ul>
        )}
      </div>
      <p className="help">Önizleme güncel ayarlarına göre hazırlanır. Haftalık hedef tamamlanınca sonraki adımlar plandan kalkar.</p>
    </div>
  );
}
