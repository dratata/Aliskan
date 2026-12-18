import { useState } from "react";
import { NotebookPen } from "lucide-react";
import { useStore } from "../app/Store";
import { useRecordDraft } from "../app/useRecordDraft";
import { Button, Card, Field, Modal } from "../components/UI";
import { reflectionSchema } from "../domain/types";

export const moodLabels = [
  "Zorlayıcı",
  "Biraz zor",
  "Dengeli",
  "İyi",
  "Çok iyi",
];

export function ReflectionCard({ date }: { date: string }) {
  const { state } = useStore();
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const reflection = state.reflections.find((entry) => entry.date === date);
  return (
    <>
      <Card className="reflection-card">
        <div className="habit-top">
          <span className="icon-box lavender">
            <NotebookPen size={21} />
          </span>
          <div>
            <h3>Gününe kısa bir bakış</h3>
            <p>
              {reflection?.mood
                ? `Bugünün hissi: ${moodLabels[reflection.mood - 1]}`
                : "Nasıl hissettiğini ve sana iyi geleni not et."}
            </p>
          </div>
        </div>
        {reflection?.note && (
          <p className="reflection-preview">{reflection.note}</p>
        )}
        <Button variant="secondary" onClick={() => setEditingDate(date)}>
          {reflection ? "Günlük notunu düzenle" : "Günlük notu ekle"}
        </Button>
      </Card>
      {editingDate && (
        <Modal
          title="Günlük değerlendirmen"
          onClose={() => setEditingDate(null)}
        >
          <ReflectionForm
            key={editingDate}
            date={editingDate}
            onSaved={() => setEditingDate(null)}
          />
        </Modal>
      )}
    </>
  );
}

export function ReflectionForm({
  date,
  onSaved,
}: {
  date: string;
  onSaved: () => void;
}) {
  const { state, update } = useStore();
  const entry = state.reflections.find((entry) => entry.date === date);
  const draft = useRecordDraft({
    mood: entry?.mood ?? null,
    note: entry?.note ?? "",
    obstacle: entry?.obstacle ?? "",
    nextStep: entry?.nextStep ?? "",
  });
  const [busy, setBusy] = useState(false);
  const empty =
    draft.value.mood === null &&
    ![draft.value.note, draft.value.obstacle, draft.value.nextStep].some(
      (text) => text.trim(),
    );
  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        if (empty || busy) return;
        setBusy(true);
        const saved = await update((s) => {
          const latest = s.reflections.find((entry) => entry.date === date);
          const next = reflectionSchema.parse({
            id: date,
            date,
            mood: null,
            note: "",
            obstacle: "",
            nextStep: "",
            ...latest,
            ...draft.patch,
            at: new Date().toISOString(),
          });
          return {
            ...s,
            reflections: [
              ...s.reflections.filter((entry) => entry.date !== date),
              next,
            ],
          };
        });
        setBusy(false);
        if (saved) onSaved();
      }}
    >
      <p className="help">
        {date} · Hepsi isteğe bağlı. Bir his seçmen veya tek bir cümle yazman
        yeterli.
      </p>
      <div role="group" aria-label="Günün hissi">
        <span className="field-label">Bugün nasıl hissettin?</span>
        <div className="mood-options">
          {moodLabels.map((label, index) => (
            <button
              type="button"
              key={label}
              aria-pressed={draft.value.mood === index + 1}
              onClick={() =>
                draft.setValue({
                  ...draft.value,
                  mood: draft.value.mood === index + 1 ? null : index + 1,
                })
              }
            >
              <span aria-hidden="true">{["☁", "◔", "◑", "☀", "✦"][index]}</span>
              {label}
            </button>
          ))}
        </div>
      </div>
      <Field label="Bugüne notum">
        <textarea
          maxLength={2000}
          rows={3}
          value={draft.value.note}
          placeholder="Bugün bana ne iyi geldi?"
          onChange={(event) =>
            draft.setValue({ ...draft.value, note: event.target.value })
          }
        />
      </Field>
      <details>
        <summary>Yarını kolaylaştır (isteğe bağlı)</summary>
        <div className="stack reflection-prompts">
          <Field label="Beni ne zorladı?">
            <input
              maxLength={280}
              value={draft.value.obstacle}
              placeholder="Örn. İşten sonra enerjim azaldı"
              onChange={(event) =>
                draft.setValue({ ...draft.value, obstacle: event.target.value })
              }
            />
          </Field>
          <Field label="Sonraki küçük adımım">
            <input
              maxLength={280}
              value={draft.value.nextStep}
              placeholder="Örn. Kitabımı akşamdan görünür bir yere koyacağım"
              onChange={(event) =>
                draft.setValue({ ...draft.value, nextStep: event.target.value })
              }
            />
          </Field>
        </div>
      </details>
      <Button type="submit" disabled={empty || busy}>
        {busy ? "Kaydediliyor…" : "Günlük değerlendirmeyi kaydet"}
      </Button>
      {entry && (
        <Button
          variant="ghost"
          disabled={busy}
          onClick={async () => {
            if (
              !window.confirm(
                "Bu günün kişisel notunu ve his seçimini silmek ister misin? Alışkanlık kayıtların korunur.",
              )
            )
              return;
            setBusy(true);
            const saved = await update((s) => ({
              ...s,
              reflections: s.reflections.filter((entry) => entry.date !== date),
            }));
            setBusy(false);
            if (saved) onSaved();
          }}
        >
          Bu günlük notunu sil
        </Button>
      )}
    </form>
  );
}
