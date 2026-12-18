import { useState } from "react";
import { Check, Leaf } from "lucide-react";
import { useStore } from "../app/Store";
import { useRecordDraft } from "../app/useRecordDraft";
import { Button, Field } from "../components/UI";
import { inHabitPeriod, recordPersonal, type PersonalTask } from "../domain/personal";
import { useLocalDay } from "../platform/day";

export function PersonalTaskCard({
  task,
  edit,
}: {
  task: PersonalTask;
  edit: () => void;
}) {
  const { update } = useStore();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const percent = Math.min(100, Math.round((task.value / task.target) * 100));
  return (
    <div className={`task-row personal-task ${task.status}`}>
      <div className="task-time">
        <span>{task.time}</span>
        <i />
      </div>
      <div className="task-card">
        <button className="task-main" onClick={edit}>
          <span className="icon-box sage">
            <Leaf size={21} />
          </span>
          <div>
            <h3>{task.title}</h3>
            <p>{task.cue || "Sana özel küçük bir adım"}</p>
          </div>
          {task.status === "done" && (
            <span className="done-mark">
              <Check size={17} />
            </span>
          )}
        </button>
        <div className="task-record-progress">
          {task.weeklyTarget && (
            <span className="weekly-task-label">
              Haftada {task.weeklyTarget} gün · Bugünün küçük hedefi
            </span>
          )}
          <span>
            Kayıt: {task.value.toLocaleString("tr-TR")} /{" "}
            {task.target.toLocaleString("tr-TR")} {task.unit}
          </span>
          <div
            role="progressbar"
            aria-label={`${task.title} kayıt ilerlemesi`}
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuetext={`${task.value} / ${task.target} ${task.unit}`}
          >
            <i style={{ width: `${percent}%` }} />
          </div>
        </div>
        <div className="task-footer">
          <button
            disabled={busy || task.value + 1 > 100000}
            onClick={async () => {
              setBusy(true);
              if (
                await update((s) =>
                  recordPersonal(s, task.habitId, task.date, { increment: 1 }),
                )
              )
                setMessage(`1 ${task.unit} eklendi.`);
              setBusy(false);
            }}
          >
            {busy ? "Kaydediliyor…" : `+1 ${task.unit} kaydet`}
          </button>
          {task.target > task.value && task.target - task.value !== 1 && (
            <button disabled={busy} onClick={async () => {
              setBusy(true);
              if (await update(s => recordPersonal(s, task.habitId, task.date, { reachTarget: true })))
                setMessage("Günlük hedefe ulaştın.");
              setBusy(false);
            }}>
              {task.target.toLocaleString("tr-TR")} {task.unit} hedefine tamamla
            </button>
          )}
          <button onClick={edit} aria-label={`${task.title} kaydını düzenle`}>
            Miktar / not
          </button>
        </div>
        {message && (
          <p className="personal-feedback" role="status">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}

export function PersonalLog({
  habitId,
  initialDate,
  onSaved,
}: {
  habitId: string;
  initialDate: string;
  onSaved: () => void;
}) {
  const { state } = useStore();
  const today = useLocalDay();
  const [date, setDate] = useState(initialDate);
  const habit = state.personalHabits.find((habit) => habit.id === habitId);
  if (!habit)
    return (
      <p>
        Bu alışkanlık bulunamadı. Alışkanlıklar ekranını kontrol edebilirsin.
      </p>
    );
  const entries = state.personalEntries.filter(
    (entry) => entry.habitId === habitId,
  );
  const earliest = [
    habit.startDate,
    ...entries.map((entry) => entry.date),
  ].sort()[0];
  const hasEntry = entries.some((entry) => entry.date === date);
  return (
    <div className="stack">
      <p className="lead">{habit.title}</p>
      <Field label="Kişisel kayıt tarihi">
        <input
          type="date"
          required
          min={earliest}
          max={today}
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </Field>
      {(inHabitPeriod(habit, date) || hasEntry) && date <= today ? (
        <EntryForm
          key={`${date}:${habitId}`}
          habitId={habitId}
          date={date}
          onSaved={onSaved}
        />
      ) : (
        <p role="status" className="help">
          Başlangıç tarihi ile {habit.endDate && habit.endDate < today ? new Date(habit.endDate+"T12:00").toLocaleDateString("tr-TR") : "bugün"} arasında bir gün seç.
        </p>
      )}
    </div>
  );
}

function EntryForm({
  habitId,
  date,
  onSaved,
}: {
  habitId: string;
  date: string;
  onSaved: () => void;
}) {
  const { state, update } = useStore();
  const habit = state.personalHabits.find((habit) => habit.id === habitId)!;
  const entry = state.personalEntries.find(
    (entry) => entry.habitId === habitId && entry.date === date,
  );
  const draft = useRecordDraft({
    value: entry?.value ?? 0,
    note: entry?.note ?? "",
  });
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        const saved = await update((s) =>
          recordPersonal(s, habitId, date, draft.patch),
        );
        setBusy(false);
        if (saved) onSaved();
      }}
    >
      <p className="help">
        O günün hedefi: {entry?.target ?? habit.target}{" "}
        {entry?.unit ?? habit.unit}. Buraya günlük toplamını gir; mevcut miktara
        eklenmez.
      </p>
      <Field label={`Günlük toplam (${entry?.unit ?? habit.unit})`}>
        <input
          type="number"
          required
          min="0"
          max="100000"
          step="any"
          value={draft.value.value}
          onChange={(event) =>
            draft.setValue({
              ...draft.value,
              value: Number(event.target.value),
            })
          }
        />
      </Field>
      <Field label="Alışkanlık notu (isteğe bağlı)">
        <textarea
          rows={3}
          maxLength={1000}
          value={draft.value.note}
          onChange={(event) =>
            draft.setValue({ ...draft.value, note: event.target.value })
          }
        />
      </Field>
      <Button type="submit" disabled={busy}>
        {busy ? "Kaydediliyor…" : "Günlük miktarı kaydet"}
      </Button>
      {entry && (
        <Button
          variant="ghost"
          disabled={busy}
          onClick={async () => {
            if (
              !window.confirm(
                "Bu günün miktar kaydını ve alışkanlık notunu silmek ister misin? Diğer günlerin korunur.",
              )
            )
              return;
            setBusy(true);
            const saved = await update((s) => ({
              ...s,
              personalEntries: s.personalEntries.filter(
                (item) => item.id !== entry.id,
              ),
            }));
            setBusy(false);
            if (saved) onSaved();
          }}
        >
          Bu miktar kaydını sil
        </Button>
      )}
    </form>
  );
}
