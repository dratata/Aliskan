import { OptionalScore } from "../components/OptionalScore";
import { GuidePlayer } from "../components/GuidePlayer";
import { VideoCard } from "../components/VideoCard";
import { GuideCoach } from "../components/GuideCoach";
import { dailyGuides } from "../content/guides";
import { useState } from "react";
import {
  Cigarette,
  Wind,
  Droplets,
  Footprints,
  Clock,
  Plus,
  Pencil,
  Trash2,
} from "lucide-react";
import { useStore } from "../app/Store";
import { localDate, formatTime, shiftDate } from "../domain/dates";
import { Button, Card, Field, Empty } from "../components/UI";
import { Timer } from "../components/Timer";
import type { HabitEvent } from "../domain/types";
export function Smoking({
  open,
  sessionId,
}: {
  open: (id: string) => void;
  sessionId?: string;
}) {
  const { state, addEvent, update, removeEvent } = useStore(),
    [urge, setUrge] = useState(""),
    [trigger, setTrigger] = useState(""),
    [delay, setDelay] = useState(!!sessionId),
    [editing, setEditing] = useState<HabitEvent | null>(null),
    [date, setDate] = useState(localDate()),
    [time, setTime] = useState(""),
    [dailyGoal, setDailyGoal] = useState(
      String(state.settings.smokingGoal ?? ""),
    ),
    [message, setMessage] = useState("");
  const records = state.events.filter(
      (e) => e.type === "smoking" && e.date === date && e.data.kind !== "goal",
    ),
    total = state.events
      .filter((e) => e.type === "smoking" && e.date === localDate())
      .reduce((a, e) => a + e.value, 0),
    sorted = [
      ...state.events.filter((e) => e.type === "smoking" && e.value > 0),
    ].sort((a, b) => a.at.localeCompare(b.at)),
    last = sorted.at(-1),
    hours = last
      ? Math.max(0, (Date.now() - new Date(last.at).getTime()) / 3600000)
      : null;
  const log = async () => {
    if (await addEvent("smoking", 1, {
      ...(urge !== "" ? { urge: Number(urge) } : {}),
      ...(trigger ? { trigger } : {}),
    })) {
      setUrge("");
      setTrigger("");
      setDate(localDate());
      setEditing(null);
      setMessage(
        "Saat bilgisiyle kaydedildi. Bir sonraki isteği nasıl yöneteceğine odaklanabilirsin.",
      );
    }
  };
  return (
    <div className="stack">
      <GuideCoach module="smoking" />
      <GuidePlayer guide={dailyGuides.delay} compact />
      <Card className="smoking-summary">
        <div>
          <span className="eyebrow">BUGÜNKÜ KAYDIN</span>
          <h2>
            {state.events.some(e => e.type === "smoking" && e.date === localDate() && e.data.kind !== "goal") ? total : "—"} <small>sigara</small>
          </h2>
          <p>
            {hours === null
              ? "İlk kaydınla sigarasız aralıkları görebilirsin."
              : `Son kayıttan beri ${Math.floor(hours)} saat ${Math.floor((hours % 1) * 60)} dakika.`}
          </p>
        </div>
        <span className="icon-box lavender">
          <Cigarette />
        </span>
      </Card>
      <OptionalScore label="Şu an sigara isteğin" value={urge} onChange={setUrge} />
      <Field label="Tetikleyici">
        <select value={trigger} onChange={(e) => setTrigger(e.target.value)}>
          <option value="">Belirtmedim</option>
          {[
            "Alışkanlık",
            "Stres",
            "Kahve",
            "Can sıkıntısı",
            "Sosyal ortam",
            "Diğer",
          ].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </Field>
      <Button onClick={() => void log()}>
        <Plus size={18} /> Sigara içtim · Şimdi kaydet
      </Button>
      {message && (
        <p role="status" className="success-note">
          {message}
        </p>
      )}
      <h3>Önce küçük bir alternatif?</h3>
      <div className="alternative-grid">
        <button onClick={() => open("breathing")}>
          <Wind />
          Nefes egzersizi
        </button>
        <button
          onClick={() => {
            setDelay(true);
            setMessage(
              "Güvenli bir alanda rahat tempoda kısa bir yürüyüş dene.",
            );
          }}
        >
          <Footprints />
          Kısa yürüyüş
        </button>
        <button
          onClick={async () => {
            if (await addEvent("water", 250))
              setMessage("250 ml su kaydedildi.");
          }}
        >
          <Droplets />
          Bir bardak su
        </button>
        <button onClick={() => setDelay(true)}>
          <Clock />5 dakika ertele
        </button>
      </div>
      {delay && (
        <Card>
          <h3>İsteğin geçmesine alan aç.</h3>
          <p className="help">
            Şu an karar vermek zorunda değilsin. Biraz bekleyip isteğini yeniden
            değerlendir.
          </p>
          <Timer
            sessionId={sessionId}
            kind="delay"
            minutes={5}
            habitId="smoking"
            onComplete={async (t) => {
              const id = await addEvent(
                "mood",
                (t.total - t.remaining) / 60,
                { kind: "smoking-delay", minutes: (t.total - t.remaining) / 60,
                  ...(urge !== "" ? { urge: Number(urge) } : {}),
                  ...(trigger ? { trigger } : {}) },
                t.date,
                "manual",
                t.id,
              );
              if (id) { setUrge(""); setTrigger(""); }
              return !!id;
            }}
          />
        </Card>
      )}
      <h3>Sigara kayıtları</h3>
      <Field label="Kayıt günü">
        <input
          type="date"
          max={localDate()}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </Field>
      {records.length === 0 ? (
        <Empty>
          Henüz kayıt yok. Bu, hiç sigara içmediğin varsayımı değildir.
        </Empty>
      ) : (
        records.map((e) => (
          <div className="record-row" key={e.id}>
            <span className="record-dot lavender" />
            <div>
              <strong>
                {formatTime(e.at)} · {e.value} adet
              </strong>
              <small>
                {String(e.data.trigger ?? "Belirtilmedi")} · istek{" "}
                {String(e.data.urge ?? "—")}/10
              </small>
            </div>
            <button
              className="icon-button"
              aria-label="Sigara kaydını düzenle"
              onClick={() => {
                setEditing({ ...e });
                setDate(e.date);
                setTime(formatTime(e.at));
              }}
            >
              <Pencil size={16} />
            </button>
            <button
              className="icon-button"
              aria-label="Sigara kaydını sil"
              onClick={() => {
                if (window.confirm("Bu kaydı silmek ister misin?"))
                  void removeEvent(e.id);
              }}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))
      )}
      {editing && (
        <Card>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const at = new Date(`${date}T${time}`).toISOString();
              if (
                await update((s) => ({
                  ...s,
                  events: s.events.map((x) =>
                    x.id === editing.id ? { ...editing, date, at } : x,
                  ),
                }))
              )
                setEditing(null);
            }}
          >
            <h3>Kaydı düzenle</h3>
            <Field label="Tarih">
              <input
                type="date"
                required
                max={localDate()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field label="Saat">
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </Field>
            <Field label="Adet">
              <input
                type="number"
                min="0"
                max="100"
                required
                value={editing.value}
                onChange={(e) =>
                  setEditing({ ...editing, value: Number(e.target.value) })
                }
              />
            </Field>
            <Button type="submit">Düzenlemeyi kaydet</Button>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Vazgeç
            </Button>
          </form>
        </Card>
      )}
      <Card>
        <h3>Azaltırken hedefimiz bırakmak.</h3>
        {state.settings.smokingGoal !== null && (
          <p className="help">
            Günlük hedefin: {state.settings.smokingGoal} adet. Tek bir kayıt
            ilerlemeni silmez.
          </p>
        )}
        <p>
          Azaltma bir geçiş adımı olabilir; sigara tüketiminin risksiz düzeyi
          yoktur. Bırakma günü, davranışsal destek ve uygun farmakoterapi
          seçeneklerini bir bırakma polikliniğiyle planlayabilirsin.
        </p>
        <a
          className="text-button"
          href="https://alo171.saglik.gov.tr/"
          target="_blank"
          rel="noreferrer"
        >
          ALO 171 bırakma desteği ↗
        </a>
        <Field label="İsteğe bağlı günlük azaltma hedefin (adet)">
          <input
            type="number"
            min="0"
            max="100"
            value={dailyGoal}
            onChange={(e) => setDailyGoal(e.target.value)}
            placeholder="Başlangıç tüketimine göre belirle"
          />
        </Field>
        <Button
          variant="secondary"
          onClick={async () => {
            if (dailyGoal === "") return;
            if (
              await update((s) => ({
                ...s,
                settings: { ...s.settings, smokingGoal: Number(dailyGoal) },
              }))
            ) {
              setMessage(
                "Azaltma hedefin kaydedildi. Nihai hedef tamamen bırakmak.",
              );
            }
          }}
        >
          Hedefi kaydet
        </Button>
      </Card>
      <div className="mini-bars">
        {Array.from({ length: 7 }, (_, i) => shiftDate(localDate(), i - 6)).map(
          (d) => {
            const es = state.events.filter(
                (e) => e.type === "smoking" && e.date === d && e.data.kind !== "goal",
              ),
              n = es.reduce((a, e) => a + e.value, 0);
            return (
              <div key={d}>
                <b>{es.length ? n : "—"}</b>
                <span style={{ height: `${Math.max(3, n * 6)}px` }} />
                <small>
                  {new Date(d + "T12:00").toLocaleDateString("tr-TR", {
                    weekday: "short",
                  })}
                </small>
              </div>
            );
          },
        )}
      </div>
      <p className="help">— işareti o gün kayıt olmadığı anlamına gelir.</p>
    </div>
  );
}
