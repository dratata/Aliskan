import { useRef, useState } from "react";
import { useStore } from "../app/Store";
import { Button, Field } from "../components/UI";
import { localDate } from "../domain/dates";
import { addStudyRecord } from "../domain/studyLog";
import { useLocalDay } from "../platform/day";

export function StudyLogForm({ topic, onSaved }: { topic: string; onSaved: () => void }) {
  const { update } = useStore();
  const today = useLocalDay();
  const [date, setDate] = useState(today);
  const [name, setName] = useState(topic);
  const [minutes, setMinutes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);
  const duration = Number(minutes);
  const valid = !!date && date <= today && Number.isInteger(duration) && duration >= 1 && duration <= 240;
  return (
    <form className="stack study-log-form" onSubmit={async event => {
      event.preventDefault();
      if (!valid || saving.current) return;
      saving.current = true;
      setBusy(true);
      setError("");
      const entry = { id: crypto.randomUUID(), date, minutes: duration, topic: name };
      const saved = await update(state => addStudyRecord(state, entry, localDate()));
      saving.current = false;
      setBusy(false);
      if (saved) onSaved();
      else setError("Çalışma süresi kaydedilemedi. Yeniden dene.");
    }}>
      <p className="help">Sayaçla kaydetmediğin bir çalışmanın net süresini gir.</p>
      <Field label="Çalışma tarihi">
        <input type="date" required max={today} value={date}
          onChange={event => setDate(event.target.value)} disabled={busy} />
      </Field>
      <Field label="Net çalışma süresi (dk)">
        <input type="number" inputMode="numeric" min={1} max={240} step={1} required
          value={minutes} onChange={event => setMinutes(event.target.value)} disabled={busy} />
      </Field>
      <div className="button-row study-log-presets" role="group" aria-label="Hazır süreler">
        {[5, 10, 25].map(value => (
          <Button key={value} variant="secondary" disabled={busy}
            onClick={() => setMinutes(String(value))}>{value} dk</Button>
        ))}
      </div>
      <Field label="Kaydın konusu (isteğe bağlı)">
        <input value={name} maxLength={150} onChange={event => setName(event.target.value)} disabled={busy} />
      </Field>
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={!valid || busy}>{busy ? "Kaydediliyor…" : "Çalışma süresini kaydet"}</Button>
    </form>
  );
}
