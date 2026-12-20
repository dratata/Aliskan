import { useState } from "react";
import { Archive, Leaf, Plus } from "lucide-react";
import { useStore } from "../app/Store";
import { useRecordDraft } from "../app/useRecordDraft";
import { Button, Card, Field, Modal, SectionTitle } from "../components/UI";
import { localDate, shiftDate } from "../domain/dates";
import { useLocalDay } from "../platform/day";
import { HabitHistory } from "./HabitHistory";
import { PersonalLog } from "./PersonalLog";
import { PlanBreakControl } from "./PlanBreak";
import { personalUnits, type PersonalHabit } from "../domain/types";

const days = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const templates = [
  {
    title: "Kitap oku",
    target: 5,
    unit: "sayfa" as const,
    cue: "Akşam çayımı hazırladıktan sonra",
  },
  {
    title: "Dil çalış",
    target: 5,
    unit: "dk" as const,
    cue: "Kahvaltıdan sonra",
  },
  {
    title: "Günlük yaz",
    target: 1,
    unit: "kez" as const,
    cue: "Yatağa hazırlanırken",
  },
];

export function PersonalHabits() {
  const { state, update } = useStore();
  const [editing, setEditing] = useState<PersonalHabit | null>(null);
  const [message, setMessage] = useState("");
  const today = useLocalDay();
  const active = state.personalHabits.filter(h => h.active && (!h.endDate || h.endDate >= today));
  const ended = state.personalHabits.filter(h => h.active && h.endDate && h.endDate < today);
  const [history, setHistory] = useState("");
  const [logging, setLogging] = useState<PersonalHabit | null>(null);
  const chosen = state.personalHabits.find(h => h.id === history);
  const archived = state.personalHabits.filter((habit) => !habit.active);
  const render = (habit: PersonalHabit) => (
    <Card key={habit.id} className="personal-habit">
      <div className="habit-top">
        <span className="icon-box sage">
          <Leaf size={21} />
        </span>
        <div>
          <h3>{habit.title}</h3>
          <p>
            {habit.time} · {habit.target} {habit.unit} ·{" "}
            {habit.weeklyDays ? `Haftada ${habit.weeklyDays} gün` : habit.days.length === 7
              ? "Her gün"
              : days.filter((_, day) => habit.days.includes(day)).join(" · ")}
          </p>
        </div>
      </div>
      {habit.cue && <p className="habit-cue">↳ {habit.cue}</p>}
      {habit.why && <p className="help">{habit.why}</p>}
      {habit.endDate && <p className="help">
        {habit.endDate < today ? "Sona erdi" : "Son gün"} · {new Date(habit.endDate+"T12:00").toLocaleDateString("tr-TR",{dateStyle:"long"})}
      </p>}
      <div className="button-row">
        {habit.startDate <= today && (
          <Button variant="secondary" onClick={() => setLogging(habit)}>Kayıt gir</Button>
        )}
        <Button variant="secondary" onClick={() => setHistory(habit.id)}>İlerlemem</Button>
        <Button variant="secondary" onClick={() => setEditing(habit)}>
          Düzenle
        </Button>
        <Button
          variant="ghost"
          onClick={async () => {
            if (
              await update((s) => ({
                ...s,
                personalHabits: s.personalHabits.map((item) =>
                  item.id === habit.id
                    ? { ...item, active: !item.active }
                    : item,
                ),
              }))
            )
              setMessage(
                habit.active
                  ? "Alışkanlık arşivlendi. Geçmiş kayıtların korundu."
                  : habit.endDate && habit.endDate < today
                    ? "Süresi dolanlara taşındı. Devam etmek için bitiş tarihini değiştir."
                    : "Alışkanlık günlük planına geri eklendi.",
              );
          }}
        >
          <Archive size={15} />
          {habit.active ? "Arşivle" : "Yeniden etkinleştir"}
        </Button>
      </div>
      {habit.active && (!habit.endDate || habit.endDate >= today) && <PlanBreakControl habit={habit} />}
    </Card>
  );
  return (
    <section
      className="personal-habits-section"
      aria-label="Kişisel alışkanlıklar"
    >
      <SectionTitle
        title="Sana özel alışkanlıklar"
        sub="Okuma, dil çalışması veya sana iyi gelen başka bir küçük adım."
      />
      <Button
        onClick={() =>
          setEditing({
            id: `personal:${crypto.randomUUID()}`,
            title: "",
            target: 1,
            unit: "kez",
            time: "18:00",
            days: [0, 1, 2, 3, 4, 5, 6],
            active: true,
            startDate: localDate(),
            cue: "",
            why: "",
            weeklyDays: null,
            remind: false,
          })
        }
      >
        <Plus size={17} />
        Kendi alışkanlığını ekle
      </Button>
      {message && (
        <p role="status" className="success-note">
          {message}
        </p>
      )}
      {active.length > 0 && (
        <div className="habit-list personal-list">{active.map(render)}</div>
      )}
      {logging && (
        <Modal title="Kişisel alışkanlık kaydı" onClose={() => setLogging(null)}>
          <PersonalLog habitId={logging.id} initialDate={logging.endDate && logging.endDate < today ? logging.endDate : today}
            onSaved={() => {
              setLogging(null);
              setMessage("Kişisel kaydın güncellendi.");
            }}
          />
        </Modal>
      )}
      {chosen && <Modal title={chosen.title} onClose={() => setHistory("")}>
        <HabitHistory habit={chosen} today={today}/>
      </Modal>}
      {ended.length > 0 && <details className="archived-habits">
        <summary>Süresi dolanlar ({ended.length})</summary>
        <p className="help">Devam etmek için Düzenle ile bitiş tarihini uzat veya kaldır.</p>
        <div className="habit-list personal-list">{ended.map(render)}</div>
      </details>}
      {archived.length > 0 && (
        <details className="archived-habits">
          <summary>Arşiv ({archived.length}) · Geçmişin korunur</summary>
          <div className="habit-list personal-list">{archived.map(render)}</div>
        </details>
      )}
      {editing && (
        <Modal
          title={
            state.personalHabits.some((habit) => habit.id === editing.id)
              ? "Kişisel alışkanlığını düzenle"
              : "Yeni kişisel alışkanlık"
          }
          onClose={() => setEditing(null)}
        >
          <PersonalHabitForm
            key={editing.id}
            initial={editing}
            onSaved={() => {
              setEditing(null);
              setMessage("Kişisel alışkanlığın kaydedildi.");
            }}
          />
        </Modal>
      )}
    </section>
  );
}

function PersonalHabitForm({
  initial,
  onSaved,
}: {
  initial: PersonalHabit;
  onSaved: () => void;
}) {
  const { state, update } = useStore();
  const existing = state.personalHabits.find(
    (habit) => habit.id === initial.id,
  );
  const draft = useRecordDraft(existing ?? initial);
  const habit = draft.value;
  const invalidEnd = !!habit.endDate && habit.endDate < habit.startDate;
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        if (habit.days.length === 0 || !habit.title.trim() || invalidEnd || busy) return;
        setBusy(true);
        const saved = await update((s) => ({
          ...s,
          personalHabits: s.personalHabits.some(
            (item) => item.id === initial.id,
          )
            ? s.personalHabits.map((item) =>
                item.id === initial.id ? { ...item, ...draft.patch } : item,
              )
            : [...s.personalHabits, habit],
        }));
        setBusy(false);
        if (saved) onSaved();
      }}
    >
      {!existing && (
        <div>
          <span className="field-label">Bir örnekle başla (isteğe bağlı)</span>
          <div className="button-row">
            {templates.map((template) => (
              <Button
                key={template.title}
                variant="secondary"
                onClick={() => draft.setValue({ ...habit, ...template })}
              >
                {template.title}
              </Button>
            ))}
          </div>
        </div>
      )}
      <Field label="Alışkanlığın adı">
        <input
          required
          maxLength={80}
          value={habit.title}
          placeholder="Örn. Kitap oku"
          onChange={(event) =>
            draft.setValue({ ...habit, title: event.target.value })
          }
        />
      </Field>
      <div className="form-grid">
        <Field label="Takip sıklığı">
          <select
            value={habit.weeklyDays === null ? "daily" : "weekly"}
            onChange={(event) =>
              draft.setValue({
                ...habit,
                weeklyDays: event.target.value === "daily" ? null : 3,
              })
            }
          >
            <option value="daily">Seçtiğim günlerde</option>
            <option value="weekly">Haftanın uygun günlerinde</option>
          </select>
        </Field>
        {habit.weeklyDays !== null && (
          <Field label="Haftada kaç gün?">
            <select
              value={habit.weeklyDays}
              onChange={(event) =>
                draft.setValue({
                  ...habit,
                  weeklyDays: Number(event.target.value),
                })
              }
            >
              {[1, 2, 3, 4, 5, 6, 7].map((count) => (
                <option key={count} value={count}>
                  {count} gün
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Günlük hedef">
          <input
            required
            type="number"
            min="0.1"
            max="10000"
            step="any"
            value={habit.target}
            onChange={(event) =>
              draft.setValue({ ...habit, target: Number(event.target.value) })
            }
          />
        </Field>
        <Field label="Hedef birimi">
          <select
            value={habit.unit}
            onChange={(event) =>
              draft.setValue({
                ...habit,
                unit: event.target.value as PersonalHabit["unit"],
              })
            }
          >
            {personalUnits.map((unit) => (
              <option key={unit}>{unit}</option>
            ))}
          </select>
        </Field>
        <Field label="Plan saati">
          <input
            required
            type="time"
            value={habit.time}
            onChange={(event) =>
              draft.setValue({ ...habit, time: event.target.value })
            }
          />
        </Field>
        <Field label="Başlangıç tarihi">
          <input
            required
            type="date"
            value={habit.startDate}
            onChange={(event) =>
              draft.setValue({ ...habit, startDate: event.target.value })
            }
          />
        </Field>
      </div>
      <div>
        <Field label="Bitiş tarihi (isteğe bağlı)">
          <input type="date" min={habit.startDate} value={habit.endDate ?? ""}
            onChange={e => draft.setValue({...habit,endDate:e.target.value || undefined})}/>
        </Field>
        <div className="button-row">
          {[7, 30, 90].map(n => <Button key={n} variant="secondary" disabled={!habit.startDate}
            onClick={() => draft.setValue({...habit,endDate:shiftDate(habit.startDate,n-1)})}>{n} gün</Button>)}
          {habit.endDate && <Button variant="ghost" onClick={() => draft.setValue({...habit,endDate:undefined})}>Tarihi kaldır</Button>}
        </div>
        {invalidEnd ? <p role="alert">Bitiş tarihi başlangıçtan önce olamaz.</p> :
          <p className="help">Süre başlangıç gününden sayılır. Son günün ardından görev ve hatırlatmalar durur. Boş bırakırsan süresiz devam eder.</p>}
      </div>
      <div role="group" aria-label="Kişisel alışkanlık tekrar günleri">
        <span className="field-label">Tekrar günleri</span>
        <div className="day-selector">
          {days.map((day, index) => (
            <button
              key={day}
              type="button"
              aria-pressed={habit.days.includes(index)}
              className={habit.days.includes(index) ? "selected" : ""}
              onClick={() =>
                draft.setValue({
                  ...habit,
                  days: habit.days.includes(index)
                    ? habit.days.filter((day) => day !== index)
                    : [...habit.days, index],
                })
              }
            >
              {day}
            </button>
          ))}
        </div>
        {habit.days.length === 0 && (
          <p className="help" role="status">
            En az bir tekrar günü seç.
          </p>
        )}
      </div>
      {habit.weeklyDays !== null && habit.weeklyDays > habit.days.length && (
        <p className="help" role="status">
          Haftalık hedefin için yeterli plan günü seç veya gün hedefini küçült.
        </p>
      )}
      <Field label="Hangi günlük anın ardından? (isteğe bağlı)">
        <input
          maxLength={180}
          value={habit.cue}
          placeholder="Örn. Kahvaltıdan sonra"
          onChange={(event) =>
            draft.setValue({ ...habit, cue: event.target.value })
          }
        />
      </Field>
      <Field label="Benim için neden önemli? (isteğe bağlı)">
        <textarea
          maxLength={280}
          rows={2}
          value={habit.why}
          onChange={(event) =>
            draft.setValue({ ...habit, why: event.target.value })
          }
          placeholder="Örn. Kendime sakin bir zaman ayırmak"
        />
      </Field>
      <p className="help">
        Saat günlük planı sıralar. Günlük hedef ve birim değişiklikleri önceki
        kayıtlarını değiştirmez.
      </p>
      {habit.weeklyDays !== null && (
        <p className="help">
          Her kayıt gününde küçük günlük hedefini tamamla. Haftalık gün hedefine
          ulaşınca kalan günlerde zorunlu adım gösterilmez. İlk haftalık kaydın,
          o haftanın gün hedefini sabitler; gün hedefindeki değişiklik gelecek
          hafta uygulanır.
        </p>
      )}
      <label className="check-label">
        <input
          type="checkbox"
          checked={habit.remind}
          onChange={(event) =>
            draft.setValue({ ...habit, remind: event.target.checked })
          }
        />{" "}
        Uygulama açıkken hatırlat
      </label>
      <p className="help">
        Hatırlatmalar sessiz saatlere, günlük sınıra ve planlı molalara uyar.
        Uygulama kapalıyken alarm garantisi yoktur.
      </p>
      <Button
        type="submit"
        disabled={
          busy ||
          invalidEnd ||
          !habit.title.trim() ||
          habit.days.length === 0 ||
          (habit.weeklyDays !== null && habit.weeklyDays > habit.days.length)
        }
      >
        {busy ? "Kaydediliyor…" : "Kişisel alışkanlığı kaydet"}
      </Button>
    </form>
  );
}
