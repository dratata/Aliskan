import { useState } from "react";
import { Sparkles, Check, ArrowRight } from "lucide-react";
import { useStore } from "../app/Store";
import { Button, Field, HabitIcon } from "../components/UI";
import { Plant } from "../components/Illustration";
import type { HabitId } from "../domain/types";

const simpleStart: HabitId[] = ["study", "exerciseLunch", "water"];

export function Onboarding() {
  const { state, update } = useStore();
  const [selected, setSelected] = useState<HabitId[]>(simpleStart);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <main className="onboarding">
      <div className="brand">
        <span className="brand-mark">a</span> aliskan
        <span className="brand-dot">.</span>
      </div>
      <div className="onboarding-hero">
        <Plant />
        <span className="eyebrow">KENDİNE İYİ BAKMANIN KÜÇÜK YOLLARI</span>
        <h1>
          Büyük değişimler,
          <br />
          küçük başlar.
        </h1>
        <p>
          Mükemmel bir gün değil, bugün biraz ilerlemek.
          <br />
          Birlikte, senin hızında.
        </p>
      </div>
      <div className="onboarding-form">
        <Field label="Sana nasıl hitap edelim? (isteğe bağlı)">
          <input
            placeholder="İsmin"
            value={name}
            maxLength={50}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <h3>Bugün hangi alanlara yer açalım?</h3>
        <p className="help">
          Başlangıç için üç küçük alışkanlık seçtik: çalışma, hareket ve su.
          Seçimini istediğin zaman değiştirebilirsin.
        </p>
        <div
          className="onboarding-presets"
          role="group"
          aria-label="Başlangıç seçenekleri"
        >
          <Button
            variant="secondary"
            onClick={() => setSelected([...simpleStart])}
          >
            Sade başlangıç
          </Button>
          <Button
            variant="ghost"
            onClick={() =>
              setSelected(
                state.habits.filter((h) => h.id !== "morning").map((h) => h.id),
              )
            }
          >
            Tüm alanları seç
          </Button>
          <Button variant="ghost" onClick={() => setSelected([])}>
            Seçimi temizle
          </Button>
        </div>
        <p className="help" role="status">
          {selected.length} alışkanlık seçili
          {selected.length === 0
            ? " · Planını daha sonra da kurabilirsin."
            : ""}
        </p>
        <div className="onboard-habits">
          {state.habits.map((h) => (
            <button
              key={h.id}
              className={selected.includes(h.id) ? "selected" : ""}
              onClick={() =>
                setSelected((current) =>
                  current.includes(h.id)
                    ? current.filter((id) => id !== h.id)
                    : [...current, h.id],
                )
              }
              aria-pressed={selected.includes(h.id)}
            >
              <HabitIcon id={h.id} />
              <span>{h.title}</span>
              <i>{selected.includes(h.id) && <Check size={14} />}</i>
            </button>
          ))}
        </div>
        <div className="privacy-note">
          <Sparkles size={18} />
          <p>
            Kayıtların bu cihazda kalır. Hesap açmana gerek yok. Profilini ve
            sağlık bilgilerini daha sonra ekleyebilirsin.
          </p>
        </div>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <Button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            const saved = await update((s) => ({
              ...s,
              onboarded: true,
              profile: { ...s.profile, name: name.trim() },
              habits: s.habits.map((h) => ({
                ...h,
                active: selected.includes(h.id),
              })),
            }));
            if (!saved)
              setError(
                "Başlangıç tercihlerin kaydedilemedi. Depolama alanını ve tarayıcı izinlerini kontrol edip yeniden dene.",
              );
            setBusy(false);
          }}
        >
          {busy ? "Hazırlanıyor…" : "Küçük bir adımla başlayalım"}{" "}
          <ArrowRight size={18} />
        </Button>
      </div>
    </main>
  );
}
