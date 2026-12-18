import { useRef, useState } from "react";
import { JournalSearch, MonthTotals } from "./JournalSearch";
import { ChevronLeft, ChevronRight, Sprout } from "lucide-react";
import { useStore } from "../app/Store";
import { Button, Card, Field, Modal } from "../components/UI";
import { dateLabel, localDate } from "../domain/dates";
import { dayActivity, journeySummary, monthCells } from "../domain/journey";
import { useLocalDay } from "../platform/day";
import { ReflectionForm, moodLabels } from "./Reflection";
import { PersonalLog } from "./PersonalLog";
import { inHabitPeriod } from "../domain/personal";

export function JourneyOverview() {
  const { state } = useStore();
  const today = useLocalDay();
  const summary = journeySummary(state, today);
  return (
    <Card className="journey-overview">
      <span className="eyebrow">SON 7 GÜN · KÜÇÜK ADIMLARIN</span>
      <div className="journey-stats">
        <div>
          <strong>
            {summary.weeklyDays}
            <small> / 7</small>
          </strong>
          <span>kayıtlı gün</span>
        </div>
        <div>
          <strong>{summary.personalGoals}</strong>
          <span>kişisel hedef tamamlandı</span>
        </div>
        <div>
          <strong>{summary.reflectionDays}</strong>
          <span>günlük değerlendirme</span>
        </div>
      </div>
      <div className="milestone">
        <Sprout size={22} />
        <div>
          <strong>
            {summary.totalDays
              ? `${summary.totalDays} farklı günde iz bıraktın.`
              : "İlk küçük adımınla başla."}
          </strong>
          <p>
            {summary.nextMilestone
              ? `Sıradaki kilometre taşı: ${summary.nextMilestone} kayıtlı gün.`
              : "Biriken emeğin burada korunuyor."}{" "}
            Ara vermek geçmişini silmez.
          </p>
        </div>
      </div>
      {summary.milestones.length > 0 && (
        <div
          className="milestone-badges"
          aria-label="Ulaştığın kilometre taşları"
        >
          {summary.milestones.map((days) => (
            <span key={days}>✦ {days} kayıtlı gün</span>
          ))}
        </div>
      )}
    </Card>
  );
}

export function Journey() {
  const { state } = useStore();
  const today = useLocalDay();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [filter, setFilter] = useState("all");
  const [edit, setEdit] = useState(false);
  const [personalEdit, setPersonalEdit] = useState<string | null>(null);
  const activity = dayActivity(state, selected, filter);
  const details = useRef<HTMLHeadingElement>(null);
  const personal = state.personalEntries.filter(
    (entry) =>
      entry.date === selected && (filter === "all" || entry.habitId === filter),
  );
  const changeMonth = (delta: number) => {
    const date = new Date(`${month}-01T12:00`);
    date.setMonth(date.getMonth() + delta);
    const value = localDate(date).slice(0, 7);
    if (value <= today.slice(0, 7) && value >= "2000-01") {
      setMonth(value);
      setSelected(value === today.slice(0, 7) ? today : `${value}-01`);
    }
  };
  return (
    <div className="stack">
      <Card className="activity-calendar">
        <div className="calendar-heading">
          <div>
            <span className="eyebrow">İLERLEMENİN İZLERİ</span>
            <h2>Alışkanlık takvimin</h2>
          </div>
          <Button
            variant="ghost"
            onClick={() => {
              setMonth(today.slice(0, 7));
              setSelected(today);
            }}
          >
            Bugüne dön
          </Button>
        </div>
        <JournalSearch today={today} openDay={date => {
          setMonth(date.slice(0, 7));
          setSelected(date);
          setFilter("all");
          requestAnimationFrame(() => {
            details.current?.focus({preventScroll:true});
            details.current?.scrollIntoView({block:"center"});
          });
        }} />
        <Field label="Takvimde göster">
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="all">Tüm kayıtlar ve günlükler</option>
            <optgroup label="Rehberli alışkanlıklar">
              {state.habits.map((habit) => (
                <option key={habit.id} value={habit.id}>
                  {habit.title}
                </option>
              ))}
            </optgroup>
            {state.personalHabits.length > 0 && (
              <optgroup label="Kişisel alışkanlıklar">
                {state.personalHabits.map((habit) => (
                  <option key={habit.id} value={habit.id}>
                    {habit.title}
                    {habit.active ? "" : " (arşiv)"}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </Field>
        <div className="calendar-month">
          <button
            className="icon-button"
            aria-label="Önceki ay"
            disabled={month <= "2000-01"}
            onClick={() => changeMonth(-1)}
          >
            <ChevronLeft size={21} />
          </button>
          <strong>
            {new Date(`${month}-01T12:00`).toLocaleDateString("tr-TR", {
              month: "long",
              year: "numeric",
            })}
          </strong>
          <button
            className="icon-button"
            aria-label="Sonraki ay"
            disabled={month >= today.slice(0, 7)}
            onClick={() => changeMonth(1)}
          >
            <ChevronRight size={21} />
          </button>
        </div>
        <div
          className="calendar-grid"
          role="group"
          aria-label="Aylık kayıt takvimi"
        >
          {["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].map((day) => (
            <span className="calendar-weekday" key={day}>
              {day}
            </span>
          ))}
          {monthCells(month).map((date, index) => {
            if (!date) return <span key={`pad:${index}`} />;
            const day = dayActivity(state, date, filter);
            const label = day.completed
              ? `${day.completed} tamamlanan adım`
              : day.hasActivity
                ? "Kayıt var"
                : day.paused ? "Planlı mola" : "Kayıt yok";
            return (
              <button
                key={date}
                disabled={date > today}
                className={`calendar-day ${day.completed ? "completed" : day.hasActivity ? "recorded" : day.paused ? "on-break" : ""}`}
                aria-current={date === today ? "date" : undefined}
                aria-pressed={selected === date}
                aria-label={`${dateLabel(date)} · ${label}`}
                onClick={() => setSelected(date)}
              >
                <span>{Number(date.slice(-2))}</span>
                <i aria-hidden="true">
                  {day.completed ? "✓" : day.hasActivity ? "•" : day.paused ? "Ⅱ" : ""}
                </i>
              </button>
            );
          })}
        </div>
        <MonthTotals month={month} habitId={filter} today={today} />
        <div className="calendar-legend">
          <span>✓ Tamamlanan adım</span>
          <span>• Kayıt / not var</span>
          <span>Ⅱ Planlı mola</span>
          <span>Boş: Kayıt yok</span>
        </div>
        <p className="help">
          Kayıt olmayan günler başarısızlık sayılmaz. Takvim geçmiş kayıtlarına
          dayanır.
        </p>
      </Card>
      <Card className="day-details">
        <span className="eyebrow">SEÇTİĞİN GÜN</span>
        <h3 ref={details} tabIndex={-1}>{dateLabel(selected)}</h3>
        {activity.paused && <p className="help">Bu gün planlı mola vardı. Kaydettiğin adımlar korunur; mola başarı veya başarısızlık sayılmaz.</p>}
        {!activity.hasActivity && (
          <p className="help">
            Bu gün için{" "}
            {filter === "all"
              ? "henüz kayıt veya not yok."
              : "bu alışkanlıkta kayıt yok."}
          </p>
        )}
        {activity.items.map((item) => (
          <div className="journey-record" key={item.id}>
            <strong>{item.title}</strong>
            <span>{item.detail}</span>
            {item.note && <p>{item.note}</p>}
          </div>
        ))}
        {activity.reflection && (
          <div className="reflection-detail">
            <h4>Günlük değerlendirmen</h4>
            {activity.reflection.mood !== null && (
              <p>Hissim: {moodLabels[activity.reflection.mood - 1]}</p>
            )}
            {activity.reflection.note && <p>{activity.reflection.note}</p>}
            {activity.reflection.obstacle && (
              <p>
                <strong>Zorlayan durum:</strong> {activity.reflection.obstacle}
              </p>
            )}
            {activity.reflection.nextStep && (
              <p>
                <strong>Sonraki adım:</strong> {activity.reflection.nextStep}
              </p>
            )}
          </div>
        )}
        <div className="button-row">
          <Button variant="secondary" onClick={() => setEdit(true)}>
            {state.reflections.some((entry) => entry.date === selected)
              ? "Bu günün notunu düzenle"
              : "Bu güne not ekle"}
          </Button>
          {!personal.length && state.personalHabits.some(h => h.id === filter && inHabitPeriod(h, selected) && h.active) && (
            <Button variant="secondary" onClick={() => setPersonalEdit(filter)}>Bu güne miktar ekle</Button>
          )}
          {personal.map((entry) => (
            <Button
              variant="ghost"
              key={entry.id}
              onClick={() => setPersonalEdit(entry.habitId)}
            >
              {entry.title} kaydını düzenle
            </Button>
          ))}
        </div>
      </Card>
      {edit && (
        <Modal title="Günlük değerlendirmen" onClose={() => setEdit(false)}>
          <ReflectionForm
            key={selected}
            date={selected}
            onSaved={() => setEdit(false)}
          />
        </Modal>
      )}
      {personalEdit && (
        <Modal
          title="Kişisel alışkanlık kaydı"
          onClose={() => setPersonalEdit(null)}
        >
          <PersonalLog
            habitId={personalEdit}
            initialDate={selected}
            onSaved={() => setPersonalEdit(null)}
          />
        </Modal>
      )}
    </div>
  );
}
