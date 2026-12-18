import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useStore } from "../app/Store";
import { Button, Card, Modal } from "../components/UI";
import { dateLabel, shiftDate, weekStart } from "../domain/dates";
import { weekRows } from "../domain/week";
import { inHabitPeriod } from "../domain/personal";
import { useLocalDay } from "../platform/day";
import { PersonalLog } from "./PersonalLog";
import { ReflectionForm } from "./Reflection";

const labels = {
  future: "Gelecek gün",
  done: "Tamamlandı",
  skipped: "Bugün atlandı",
  recorded: "Kayıt var",
  break: "Planlı mola",
  unknown: "Kayıt yok",
};
const symbols = {
  future: "",
  done: "✓",
  skipped: "↷",
  recorded: "•",
  break: "Ⅱ",
  unknown: "–",
};

export function WeekView() {
  const { state } = useStore();
  const today = useLocalDay();
  const [offset, setOffset] = useState(0);
  const start = shiftDate(weekStart(today), offset * 7),
    end = shiftDate(start, 6);
  const rows = weekRows(state, start, today);
  const [selected, setSelected] = useState<{ id: string; date: string } | null>(
    null,
  );
  const [editing, setEditing] = useState<"amount" | "reflection" | null>(null);
  const row = rows.find((row) => row.id === selected?.id),
    cell = row?.cells.find((cell) => cell.date === selected?.date);
  const habit = state.personalHabits.find((habit) => habit.id === selected?.id);
  const hasPersonalEntry = state.personalEntries.some(
    (entry) => entry.habitId === selected?.id && entry.date === selected?.date,
  );
  const move = (delta: number) => {
    setOffset((value) => value + delta);
    setSelected(null);
  };
  return (
    <div className="stack week-view">
      <Card>
        <div className="calendar-heading">
          <div>
            <span className="eyebrow">YEDİ GÜNÜ BİRLİKTE GÖR</span>
            <h2>Haftana bir bakış</h2>
          </div>
          <Button
            variant="ghost"
            onClick={() => {
              setOffset(0);
              setSelected(null);
            }}
          >
            Bu haftaya dön
          </Button>
        </div>
        <div className="calendar-month">
          <button
            className="icon-button"
            aria-label="Önceki hafta"
            disabled={start <= "2000-01-03"}
            onClick={() => move(-1)}
          >
            <ChevronLeft size={21} />
          </button>
          <strong>
            {dateLabel(start)} – {dateLabel(end)}
          </strong>
          <button
            className="icon-button"
            aria-label="Sonraki hafta"
            disabled={offset >= 0}
            onClick={() => move(1)}
          >
            <ChevronRight size={21} />
          </button>
        </div>
        <p className="help">
          Bir güne dokunarak ayrıntıları aç. Geçmiş hedeflerin ve kayıtların
          korunur.
        </p>
        {rows.length === 0 && (
          <p className="empty">
            Bu hafta için alışkanlık veya kayıt yok. Alışkanlıklar ekranından
            küçük bir hedef ekleyebilirsin.
          </p>
        )}
        {rows.map((row) => (
          <section
            className="week-habit-row"
            key={row.id}
            aria-label={`${row.title} haftası`}
          >
            <h3>{row.title}</h3>
            <div className="week-cells">
              {row.cells.map((cell) => (
                <button
                  key={cell.date}
                  disabled={cell.status === "future"}
                  className={`week-cell ${cell.status}`}
                  aria-current={cell.date === today ? "date" : undefined}
                  aria-pressed={
                    selected?.date === cell.date && selected.id === row.id
                  }
                  aria-label={`${row.title} · ${dateLabel(cell.date)} · ${labels[cell.status]}`}
                  onClick={() => setSelected({ id: row.id, date: cell.date })}
                >
                  <small>
                    {new Date(`${cell.date}T12:00`).toLocaleDateString(
                      "tr-TR",
                      { weekday: "short" },
                    )}
                  </small>
                  <span>{Number(cell.date.slice(-2))}</span>
                  <b aria-hidden="true">{symbols[cell.status]}</b>
                </button>
              ))}
            </div>
          </section>
        ))}
        <div className="calendar-legend">
          <span>✓ Tamamlandı</span>
          <span>• Kayıt var</span>
          <span>↷ Atlandı</span>
          <span>Ⅱ Mola</span>
          <span>– Kayıt yok</span>
        </div>
        <p className="help">
          Boş gün başarısızlık değildir. Haftalık hedefi tamamlamak, diğer
          günlere otomatik başarı işareti koymaz.
        </p>
      </Card>
      {row && cell && (
        <Card className="week-day-detail">
          <span className="eyebrow">{dateLabel(cell.date)}</span>
          <h3>{row.title}</h3>
          <p className="help">{labels[cell.status]}</p>
          {cell.activity.items.map((item) => (
            <div className="journey-record" key={item.id}>
              <strong>{item.title}</strong>
              <span>{item.detail}</span>
              {item.note && <p>{item.note}</p>}
            </div>
          ))}
          <div className="button-row">
            {habit && (hasPersonalEntry || inHabitPeriod(habit, cell.date)) && (
              <Button variant="secondary" onClick={() => setEditing("amount")}>
                Bu günün miktarını düzenle
              </Button>
            )}
            <Button variant="ghost" onClick={() => setEditing("reflection")}>
              Bu günün günlük notunu aç
            </Button>
          </div>
        </Card>
      )}
      {editing && selected && (
        <Modal
          title={
            editing === "amount"
              ? "Kişisel alışkanlık kaydı"
              : "Günlük değerlendirmen"
          }
          onClose={() => setEditing(null)}
        >
          {editing === "amount" ? (
            <PersonalLog
              key={`${selected.id}:${selected.date}`}
              habitId={selected.id}
              initialDate={selected.date}
              onSaved={() => setEditing(null)}
            />
          ) : (
            <ReflectionForm
              key={selected.date}
              date={selected.date}
              onSaved={() => setEditing(null)}
            />
          )}
        </Modal>
      )}
    </div>
  );
}
