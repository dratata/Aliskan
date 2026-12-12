import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Mic,
  Plus,
  Sparkles,
  Clock,
  Moon, Droplets, Wind,
} from "lucide-react";
import { useState } from "react";
import { useLocalDay, useLocalClock } from "../platform/day";
import { useStore } from "../app/Store";
import { dailyTasks, completeTask } from "../domain/tasks";
import { dateLabel, localDate, clockMinutes, inTimeWindow } from "../domain/dates";
import { proposeAdaptation } from "../domain/adaptation";
import type { Task } from "../domain/types";
import {
  Card,
  HabitIcon,
  SectionTitle,
  Button,
  Modal,
  Field,
  Empty,
} from "../components/UI";
import { remainingActivity } from "../domain/coaching";
import { DailyCoach } from "./DailyCoach";
import "./daily.css";
import { BackupReminder } from "./BackupReminder";
import type { OpenModule } from "../app/navigation";
export function Today({ open }: { open: OpenModule }) {
  const { state, update, addEvent } = useStore(),
    [selected, setSelected] = useState<Task | null>(null),
    [time, setTime] = useState(""),
    [waterBusy, setWaterBusy] = useState(false),
    [waterId, setWaterId] = useState<string | null>(null),
    [quickMessage, setQuickMessage] = useState(""),
    [view, setView] = useState("remaining"),
    clock = useLocalClock(),
    today = useLocalDay(),
    tasks = dailyTasks(state, today),
    done = tasks.filter((t) => t.status === "done").length,
    progress = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const water = state.events
      .filter((e) => e.date === today && e.type === "water")
      .reduce((a, e) => a + e.value, 0),
    smokeRecords = state.events.filter(e => e.date === today && e.type === "smoking" && e.data.kind !== "goal"),
    smoke = smokeRecords.reduce((a, e) => a + e.value, 0);
  const invalidFamilyTime = selected?.habitId === "family" && !!time && (
    !inTimeWindow(time, state.profile.childAwakeStart, state.profile.childAwakeEnd) ||
    (clockMinutes(state.profile.childAwakeEnd) - clockMinutes(time) + 1440) % 1440 < remainingActivity(selected, state.events)
  );
  const proposals = proposeAdaptation(state),
    visibleTasks =
      view === "all"
        ? tasks
        : tasks.filter((t) => t.status === "pending" || t.status === "snoozed");
  return (
    <>
      <div className="page-heading today-heading">
        <div>
          <span className="eyebrow">
            {dateLabel(today).toLocaleUpperCase("tr-TR")}
          </span>
          <h1>
            {state.profile.name
              ? `Merhaba, ${state.profile.name.split(" ")[0]}`
              : "Bugün, kendin için."}
            <span className="heading-dot">✦</span>
          </h1>
        </div>
        <button
          className="icon-button heading-calendar"
          onClick={() => open("sleep")}
          aria-label="Uyku ve günlük kayıt"
        >
          <Moon size={20} />
        </button>
      </div>
      <DailyCoach key={today} state={state} tasks={tasks} clock={clock} today={today} open={open} />
      <div className="quick-grid day-shortcuts" aria-label="Hızlı kayıt">
        {tasks.some(t => t.habitId === "water") && <button
          disabled={waterBusy}
          aria-busy={waterBusy}
          onClick={async () => {
            setWaterBusy(true);
            try {
              const id = await addEvent("water", 250);
              if (id) {
                await update((s) => {
                  const task = dailyTasks(s, localDate()).find(
                    (t) => t.habitId === "water",
                  );
                  return task && task.status !== "done"
                    ? completeTask(s, task, "done", undefined, true)
                    : s;
                });
                setWaterId(id);
                setQuickMessage("250 ml su eklendi.");
              }
            } finally {
              setWaterBusy(false);
            }
          }}
        >
          <span className="quick-icon blue"><Droplets size={20} /></span>
          <strong>{waterBusy ? "Kaydediliyor…" : "Su ekle"}</strong>
          <small>
            {water} / {state.settings.waterGoal} ml
          </small>
          <Plus size={16} />
        </button>}
        {tasks.some(t => t.habitId === "smoking") && <button onClick={() => open("smoking", "smoking")}>
          <span className="quick-icon lavender"><Wind size={20} /></span>
          <strong>Sigara kaydı</strong>
          <small>{smokeRecords.length ? `Bugün ${smoke} adet` : "Kayıt yok"}</small>
          <Plus size={16} />
        </button>}
        <button onClick={() => open("voice")}>
          <span className="quick-icon sage">
            <Mic size={21} />
          </span>
          <strong>Konuş veya yaz</strong>
          <small>Hızlı kayıt</small>
          <ChevronRight size={16} />
        </button>
      </div>
      {quickMessage && (
        <div className="quick-feedback" role="status">
          <span>{quickMessage}</span>
          {waterId && (
            <button
              className="text-button"
              onClick={async () => {
                if (
                  await update((s) => ({
                    ...s,
                    events: s.events.filter((e) => e.id !== waterId),
                  }))
                ) {
                  setWaterId(null);
                  setQuickMessage("Su kaydı geri alındı.");
                }
              }}
            >
              Geri al
            </button>
          )}
        </div>
      )}
      <SectionTitle
        title="Bugünün akışı"
        sub={tasks.length ? `${done} / ${tasks.length} günlük adım tamamlandı` : "Bugün planın boş."}
        action={
          <span className="pill">
            {
              tasks.filter(
                (t) => t.status === "pending" || t.status === "snoozed",
              ).length
            }{" "}
            adım kaldı
          </span>
        }
      />
      {tasks.length > 0 && <div className="day-bar" role="progressbar" aria-label="Bugünkü ilerleme"
        aria-valuenow={progress} aria-valuetext={`Yüzde ${progress}`}>
        <i style={{width: progress + "%"}} />
      </div>}
      <div className="segmented task-filter" aria-label="Günlük plan görünümü">
        <button
          aria-pressed={view === "remaining"}
          className={view === "remaining" ? "selected" : ""}
          onClick={() => setView("remaining")}
        >
          Kalan adımlar
        </button>
        <button
          aria-pressed={view === "all"}
          className={view === "all" ? "selected" : ""}
          onClick={() => setView("all")}
        >
          Tüm adımlar
        </button>
      </div>
      <div className="timeline">
        {visibleTasks.length === 0 ? (
          <Empty>
            {tasks.length === 0
              ? "Bugün için aktif alışkanlık yok. Alışkanlıklar sekmesinden ekleyebilirsin."
              : "Şimdilik kalan adım yok. Tamamladıklarını ve ertelediklerini Tüm adımlar’dan görebilirsin."}
          </Empty>
        ) : (
          visibleTasks.map((task) => (
            <div key={task.id} className={`task-row ${task.status}`}>
              <div className="task-time">
                <span>{task.time}</span>
                <i />
              </div>
              <div className="task-card">
                <button
                  className="task-main"
                  onClick={() => open(task.habitId, task.habitId)}
                >
                  <HabitIcon id={task.habitId} />
                  <div>
                    <h3>{task.title}</h3>
                    <p>
                      {task.status === "done"
                        ? "Bugün kendine bu zamanı ayırdın"
                        : task.status === "skipped"
                          ? "Bugünlük atladın"
                          : `${task.target} ${task.unit} · ${task.habitId === "study" ? "Sadece başlamak yeter" : task.habitId === "family" ? "Ekransız, birlikte bir an" : "Küçük ve ulaşılabilir"}`}
                    </p>
                  </div>
                  {task.status === "done" ? (
                    <span className="done-mark">
                      <Check size={17} />
                    </span>
                  ) : (
                    <ChevronRight size={17} className="muted" />
                  )}
                </button>
                <div className="task-footer">
                  <button onClick={() => open(task.habitId, task.habitId)}>
                    {task.status === "done" ? "Yeniden aç" : "Başlat"}{" "}
                    <ArrowUpRight size={13} />
                  </button>
                  <button
                    onClick={() => {
                      setSelected(task);
                      setTime(task.time);
                    }}
                    aria-label={`${task.title} seçenekleri`}
                  >
                    •••
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
      <BackupReminder />
      {proposals.map((p) => (
        <Card className="proposal" key={p.id}>
          <Sparkles size={20} />
          <h3>
            {state.habits.find((h) => h.id === p.habitId)?.title}: {p.target.toLocaleString("tr-TR")} dk
            önerisi
          </h3>
          <p>{p.reason}</p>
          <div className="button-row">
            <Button
              onClick={() =>
                void update((s) => proposeAdaptation(s).some(item => item.id === p.id) ? ({
                  ...s,
                  habits: s.habits.map((h) =>
                    h.id === p.habitId
                      ? { ...h, target: p.target, level: p.level }
                      : h,
                  ),
                  acceptedProposals: [...s.acceptedProposals, p.id],
                }) : s)
              }
            >
              Kabul et
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                void update((s) => ({
                  ...s,
                  rejectedProposals: [...s.rejectedProposals, p.id],
                }))
              }
            >
              Şimdilik koru
            </Button>
          </div>
        </Card>
      ))}
      {selected && selected.date === today && (
        <Modal title={selected.title} onClose={() => setSelected(null)}>
          <p className="lead">Bugün nasıl ilerlemek istersin?</p>
          <div className="stack">
            {selected.status !== "pending" && (
              <>
                <Button
                  variant="secondary"
                  onClick={async () => {
                    if (
                      await update((s) => ({
                        ...s,
                        taskStates: s.taskStates.filter(
                          (t) => t.id !== selected.id,
                        ),
                      }))
                    )
                      setSelected(null);
                  }}
                >
                  İşareti geri al
                </Button>
                <p className="help">
                  Yalnız günlük plan işareti kaldırılır; süre ve alışkanlık
                  kayıtların korunur.
                </p>
              </>
            )}
            <Button
              onClick={async () => {
                if (await update((s) => completeTask(s, selected, "done")))
                  setSelected(null);
              }}
            >
              <Check size={17} /> Tamamladım
            </Button>
            <p className="help">
              Bu seçenek görevi işaretler. Süre ve ayrıntılı kayıt için ilgili
              rehberden oturumu tamamla.
            </p>
            <Field label="Erteleme saati">
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </Field>
            <Button
              variant="secondary"
              disabled={!time || time <= clock || invalidFamilyTime}
              onClick={async () => {
                if (
                  await update((s) =>
                    completeTask(s, selected, "snoozed", time),
                  )
                )
                  setSelected(null);
              }}
            >
              <Clock size={17} /> Ertele
            </Button>
            {invalidFamilyTime && <p className="help">Oyun için {state.profile.childAwakeStart}–{state.profile.childAwakeEnd} arasında yeterli süre bırak.</p>}
            {(!time || time <= clock) && <p className="help">Bugün için şu andan daha ileri bir saat seç.</p>}
            <Button
              variant="ghost"
              onClick={async () => {
                if (await update((s) => completeTask(s, selected, "skipped")))
                  setSelected(null);
              }}
            >
              Bugün yapamayacağım
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
