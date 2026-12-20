import { useState } from "react";
import { PauseCircle } from "lucide-react";
import { useStore } from "../app/Store";
import { Button, Field, Modal } from "../components/UI";
import { useLocalDay } from "../platform/day";
import { shiftDate, dateLabel } from "../domain/dates";
import {
  endPlanBreak,
  schedulePlanBreak,
} from "../domain/breaks";

export function PlanBreakControl({ habit }: { habit?: { id: string; title: string } } = {}) {
  const { state, update } = useStore();
  const today = useLocalDay();
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const range = state.planBreaks
    .filter((range) => range.habitId === habit?.id && range.end >= today)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  const paused = !!range && range.start <= today;
  const [busy, setBusy] = useState(false);
  return (
    <>
      <section
        className={`plan-break-control ${habit ? "habit-break-control" : ""} ${range ? "has-break" : ""} ${paused ? "on-break" : ""}`}
        aria-label={habit ? `${habit.title} için mola` : "Planlı mola"}
      >
        {(!habit || range) && (
        <div>
          <PauseCircle size={20} />
          <div>
            <strong>
              {paused
                ? habit ? "Bu alışkanlık bugün molada" : "Planın bugün molada"
                : range
                  ? "Bir molan planlandı"
                  : "Ara vermek de planın bir parçası"}
            </strong>
            {range && (
              <p>
                {dateLabel(range.start)} – {dateLabel(range.end)} (dahil)
              </p>
            )}
          </div>
        </div>
        )}
        <div className="button-row">
          <Button variant="ghost" onClick={() => setEditing(true)}>
            {range ? "Mola tarihlerini düzenle" : habit ? "Ara ver" : "Planlı mola ekle"}
          </Button>
          {range && (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                if (await update((s) => endPlanBreak(s, today, habit?.id)))
                  setMessage(
                    paused
                      ? habit ? "Bu alışkanlığın molası sona erdi." : "Günlük planına bugün devam edebilirsin."
                      : "Gelecek mola iptal edildi.",
                  );
                setBusy(false);
              }}
            >
              {paused ? "Bugün devam et" : "Molayı iptal et"}
            </Button>
          )}
        </div>
        {paused && !habit && (
          <p className="help">
            Bekleyen günlük adımlar ve hatırlatmalar dinleniyor. Kayıtların
            korunur; rehberleri istersen Başlat ekranından açabilirsin.
          </p>
        )}
      </section>
      {message && (
        <p className="success-note" role="status">
          {message}
        </p>
      )}
      {editing && (
        <Modal title={habit ? `${habit.title} için mola` : "Planlı mola"} onClose={() => setEditing(false)}>
          <BreakForm
            habitId={habit?.id}
            initialStart={
              range?.start && range.start > today ? range.start : today
            }
            initialEnd={range?.end ?? shiftDate(today, 2)}
            onSaved={() => {
              setEditing(false);
              setMessage("Mola tarihlerin kaydedildi.");
            }}
          />
        </Modal>
      )}
    </>
  );
}

function BreakForm({
  habitId,
  initialStart,
  initialEnd,
  onSaved,
}: {
  habitId?: string;
  initialStart: string;
  initialEnd: string;
  onSaved: () => void;
}) {
  const { update } = useStore();
  const today = useLocalDay();
  const [start, setStart] = useState(initialStart),
    [end, setEnd] = useState(initialEnd),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!start || start < today || end < start || busy) return;
        setBusy(true);
        setError("");
        const saved = await update((s) =>
          schedulePlanBreak(s, start, end, today, habitId),
        );
        setBusy(false);
        if (saved) onSaved();
        else
          setError(
            "Mola kaydedilemedi. Tarihleri ve depolama alanını kontrol edip yeniden dene.",
          );
      }}
    >
      <p className="lead">
        Tatil, yoğun bir dönem veya dinlenme için kendine alan aç.
      </p>
      <Field label="Mola başlangıcı">
        <input
          type="date"
          required
          min={today}
          value={start}
          onChange={(event) => setStart(event.target.value)}
        />
      </Field>
      <Field label="Mola bitişi (dahil)">
        <input
          type="date"
          required
          min={start || today}
          value={end}
          onChange={(event) => setEnd(event.target.value)}
        />
      </Field>
      <p className="help">
        {habitId
          ? "Bu tarihlerde yalnızca bu alışkanlığın bekleyen adımları ve hatırlatmaları durur."
          : "Bu tarihlerde bekleyen plan ve açık uygulama hatırlatmaları gösterilmez."}
        Hiçbir adım otomatik tamamlandı veya başarısız sayılmaz. Bitiş
        tarihinden sonraki gün normal planın geri gelir. Açık zamanlayıcını
        ayrıca duraklatabilirsin.
      </p>
      {start && end && end < start && <p className="help" role="status">Bitiş tarihi başlangıçtan önce olamaz.</p>}
      {start && start < today && <p className="help" role="status">Yeni mola bugünden veya sonraki bir tarihten başlamalı.</p>}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <Button
        type="submit"
        disabled={busy || start < today || !start || !end || end < start}
      >
        {busy ? "Kaydediliyor…" : "Molayı kaydet"}
      </Button>
    </form>
  );
}
