import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Mic,
  Plus,
  Sparkles,
  Clock,
  CalendarDays,
  Leaf,
} from "lucide-react";
import { useRef, useState } from "react";
import { useLocalDay, useLocalClock } from "../platform/day";
import { useStore } from "../app/Store";
import { dailyTasks, completeTask, nextTask } from "../domain/tasks";
import { clockMinutes, dateLabel, inTimeWindow, localDate } from "../domain/dates";
import type { OpenModule } from "../app/navigation";
import { remainingActivity } from "../domain/coaching";
import { DailyCoach } from "./DailyCoach";
import { BackupReminder } from "./BackupReminder";
import "./daily.css";
import { proposeAdaptation } from "../domain/adaptation";
import type { HabitId, Task } from "../domain/types";
import {
  Card,
  HabitIcon,
  SectionTitle,
  Button,
  Modal,
  Field,
  Empty,
} from "../components/UI";
import { Plant } from "../components/Illustration";
import { TaskProgress } from "../components/TaskProgress";
import {
  canUndoPersonal, inHabitPeriod, personalTasks, recordPersonal,
  undoPersonalRecord, weeklyProgress, type PersonalTask, type PersonalUndo,
} from "../domain/personal";
import { PersonalLog, PersonalTaskCard } from "./PersonalLog";
import { ReflectionCard } from "./Reflection";
import { PlanBreakControl } from "./PlanBreak";
import { WeeklyGoals } from "./WeeklyGoals";
import { UpcomingPlan } from "./UpcomingPlan";
import { isPlanPaused } from "../domain/breaks";
export function Today({
  open,
  manageHabits,
}: {
  open: OpenModule;
  manageHabits: () => void;
}) {
  const { state, update, addEvent } = useStore(),
    [selected, setSelected] = useState<Task | null>(null),
    [personalSelected, setPersonalSelected] = useState<PersonalTask | null>(
      null,
    ),
    [time, setTime] = useState(""),
    [waterBusy, setWaterBusy] = useState(false),
    [waterId, setWaterId] = useState<string | null>(null),
    [quickMessage, setQuickMessage] = useState(""),
    clock = useLocalClock(),
    today = useLocalDay(),
    tasks: Array<Task | PersonalTask> = [
      ...dailyTasks(state, today),
      ...personalTasks(state, today),
    ].sort((a, b) => a.time.localeCompare(b.time)),
    done = tasks.filter((t) => t.status === "done").length,
    progress = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const study = state.events
      .filter((e) => e.date === today && e.type === "study")
      .reduce((a, e) => a + e.value, 0),
    water = state.events
      .filter((e) => e.date === today && e.type === "water")
      .reduce((a, e) => a + e.value, 0),
    smokeRecords = state.events.filter((e) => e.date === today && e.type === "smoking" && e.data.kind !== "goal"),
    smoke = smokeRecords.reduce((a, e) => a + e.value, 0);
  const invalidFamilyTime = selected?.habitId === "family" && !!time && (
    !inTimeWindow(time, state.profile.childAwakeStart, state.profile.childAwakeEnd) ||
    (clockMinutes(state.profile.childAwakeEnd) - clockMinutes(time) + 1440) % 1440 < remainingActivity(selected, state.events)
  );
  const paused = isPlanPaused(state, today);
  const [personalFeedback, setPersonalFeedback] = useState<{
    date: string;
    text: string;
    undo?: PersonalUndo;
  } | null>(null);
  const [personalBusy, setPersonalBusy] = useState(false);
  const personalLock = useRef(false);
  const feedback = personalFeedback?.date === today ? personalFeedback : null;
  const undo = feedback?.undo;
  const canUndo = undo && canUndoPersonal(state, undo);

  async function quickLogPersonal(task: PersonalTask, reachTarget: boolean) {
    if (personalLock.current) return;
    personalLock.current = true;
    setPersonalBusy(true);
    let snapshot: PersonalUndo | undefined;
    const saved = await update(s => {
      const id = `${task.date}:${task.habitId}`;
      const before = s.personalEntries.find(entry => entry.id === id);
      if (reachTarget && before && before.value >= before.target) return s;
      const next = recordPersonal(s, task.habitId, task.date,
        reachTarget ? { reachTarget: true } : { increment: 1 });
      const after = next.personalEntries.find(entry => entry.id === id);
      if (after) snapshot = { before, after };
      return next;
    });
    if (saved && snapshot) {
      setPersonalFeedback({
        date: task.date,
        text: reachTarget ? `${task.title}: günlük hedef tamamlandı.` : `${task.title}: +1 ${task.unit} kaydedildi.`,
        undo: snapshot,
      });
    }
    personalLock.current = false;
    setPersonalBusy(false);
  }

  async function undoQuickLog(snapshot: PersonalUndo) {
    if (personalLock.current) return;
    personalLock.current = true;
    setPersonalBusy(true);
    let changed = false;
    const saved = await update(s => {
      const next = undoPersonalRecord(s, snapshot);
      changed = next !== s;
      return next;
    });
    if (saved) {
      setPersonalFeedback({
        date: snapshot.after.date,
        text: changed ? "Kişisel kayıt geri alındı." : "Kayıt daha sonra değiştirildi. Son düzenleme korundu.",
      });
    }
    personalLock.current = false;
    setPersonalBusy(false);
  }
  const weeklyComplete = state.personalHabits.some((habit) => habit.active && inHabitPeriod(habit, today) && weeklyProgress(state, habit.id, today)?.met);
  const proposals = paused ? [] : proposeAdaptation(state),
    view = state.settings.planView,
    next = nextTask(tasks, clock),
    visibleTasks =
      view === "all"
        ? tasks
        : view === "focus"
          ? next
            ? [next]
            : []
          : tasks.filter(
              (t) => t.status === "pending" || t.status === "snoozed",
            );
  const setView = (planView: typeof view) =>
    void update((s) => ({
      ...s,
      settings: { ...s.settings, planView },
    }));
  const openTask = (task: Task | PersonalTask) => {
    if (task.personal) setPersonalSelected(task);
    else open(task.habitId, task.habitId);
  };
  return (
    <>
      <div className="page-heading">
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
          <p>Mükemmel olmak zorunda değilsin. Bir adım yeter.</p>
        </div>
        <button
          className="icon-button heading-calendar"
          onClick={() => open("sleep")}
          aria-label="Uyku ve günlük kayıt"
        >
          <CalendarDays size={21} />
        </button>
      </div>
      <PlanBreakControl />
      <UpcomingPlan today={today} />
      {!paused && <DailyCoach key={today} state={state} tasks={tasks.filter((task): task is Task => !task.personal)} clock={clock} today={today} open={open} />}
      <div
        className="segmented task-filter"
        role="group"
        aria-label="Günlük plan görünümü"
      >
        {(
          [
            ["focus", "Tek adım"],
            ["remaining", "Kalan adımlar"],
            ["all", "Tüm adımlar"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            aria-pressed={view === id}
            className={view === id ? "selected" : ""}
            onClick={() => setView(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {view !== "focus" && tasks.length > 0 && !paused && (
        <section className="hero">
          <div className="hero-copy">
            <span className="hero-tag">
              <Sparkles size={14} /> KÜÇÜK ADIMLAR, İYİ GÜNLER
            </span>
            <h2>
              {done === 0 ? (
                <>
                  Bugün biraz
                  <br />
                  kendine yaklaş.
                </>
              ) : done === tasks.length ? (
                <>
                  Küçük adımların
                  <br />
                  bir güne dönüştü.
                </>
              ) : (
                <>
                  Bir adım attın.
                  <br />
                  Gerisi kendi hızında.
                </>
              )}
            </h2>
            <p>
              {done === 0
                ? "Başlamak için büyük bir enerjiye ihtiyacın yok. Yalnızca birkaç dakika."
                : `${done} alışkanlığına zaman ayırdın. Yaptığın her şey ilerlemenin bir parçası.`}
            </p>
            <button
              onClick={() => {
                const task = next;
                if (task) openTask(task);
                else open("breathing");
              }}
            >
              Planındaki adımı aç <ArrowUpRight size={17} />
            </button>
          </div>
          <Plant />
        </section>
      )}
      {!paused && (
        <div className="daily-progress">
          <div
            className="progress-ring"
            style={{ "--angle": `${progress * 3.6}deg` } as React.CSSProperties}
          >
            <span>
              {tasks.length ? (
                <>
                  {progress}
                  <small>%</small>
                </>
              ) : (
                "—"
              )}
            </span>
          </div>
          <div>
            <h3>Her küçük adım sayılır</h3>
            <p>
              <strong>{done}</strong> / {tasks.length} günlük adım tamamlandı
            </p>
          </div>
          <span className="progress-decoration">✦</span>
        </div>
      )}
      {next && view !== "focus" && (
        <section className="card next-step" aria-label="Plandaki sıradaki adım">
          {next.personal ? (
            <span className="icon-box sage">
              <Leaf size={21} />
            </span>
          ) : (
            <HabitIcon id={next.habitId} />
          )}
          <div>
            <span className="eyebrow">SIRADAKİ KÜÇÜK ADIM</span>
            <strong className="next-title">{next.title}</strong>
            <p>
              {next.time} · {next.target} {next.unit}
            </p>
          </div>
          <button
            className="icon-button"
            aria-label="Sıradaki adımı aç"
            onClick={() => openTask(next)}
          >
            <ArrowUpRight size={21} />
          </button>
        </section>
      )}
      <SectionTitle
        title={view === "focus" ? "Şimdi tek bir adım" : "Bugünün akışı"}
        sub={
          view === "focus"
            ? "Yalnız sıradaki adım. Diğer hedeflerin aynı kalır."
            : "Birer birer, kendi ritminde."
        }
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
      <div className={`timeline ${view === "focus" ? "focus-plan" : ""}`}>
        {visibleTasks.length === 0 ? (
          <div className="plan-empty">
            <Empty>
              {paused
                ? "Planın bugün molada. Günlük notunu yazabilir veya Başlat ekranındaki rehberlere istediğin zaman ulaşabilirsin."
                : tasks.length === 0
                  ? weeklyComplete ? "Bu haftanın kişisel hedefi tamam. İstersen haftalık kartından ek kayıt yapabilirsin; bugün yeni bir adım zorunlu değil." : "Bugün planında adım yok. Bir alışkanlık seçebilir veya tekrar günlerini düzenleyebilirsin."
                  : done === tasks.length
                    ? "Bugünkü adımların tamamlandı. Kendine ayırdığın zaman değerli."
                    : "Kalan adım yok. Bugün atladıklarına Tüm adımlar’dan yeniden dönebilirsin."}
            </Empty>
            {!paused && <><Button
              variant="secondary"
              onClick={tasks.length === 0 ? manageHabits : () => setView("all")}
            >
              {tasks.length === 0 ? "Alışkanlık seç" : "Planı gözden geçir"}
            </Button>
            <Button variant="ghost" onClick={() => open("breathing")}>
              Kısa bir nefes molası
            </Button></>}
          </div>
        ) : (
          visibleTasks.map((task) =>
            task.personal ? (
              <PersonalTaskCard
                key={task.id}
                task={task}
                busy={personalBusy}
                quickLog={reachTarget => void quickLogPersonal(task, reachTarget)}
                edit={() => setPersonalSelected(task)}
              />
            ) : (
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
                            ? "Bugün olmadı; yarın yeniden deneyebilirsin"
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
                  <TaskProgress state={state} task={task} />
                  {state.habits.find((habit) => habit.id === task.habitId)
                    ?.cue && (
                    <p className="habit-cue task-cue">
                      ↳{" "}
                      {
                        state.habits.find((habit) => habit.id === task.habitId)
                          ?.cue
                      }
                    </p>
                  )}
                  <div className="task-footer">
                    <button onClick={() => open(task.habitId, task.habitId)}>
                      {task.status === "done"
                        ? "Yeniden aç"
                        : "Başlat / devam et"}{" "}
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
            ),
          )
        )}
      </div>
      <WeeklyGoals />
      <SectionTitle
        title="Gününe bir not düş"
        sub="Küçük kayıtlar, büyük resmi görmeni sağlar."
      />
      <div className="quick-grid">
        {state.habits.some((h) => h.id === "water" && h.active) && (
          <button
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
                    return task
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
            <span className="quick-icon blue">💧</span>
            <strong>{waterBusy ? "Kaydediliyor…" : "Su ekle"}</strong>
            <small>
              {water} / {state.settings.waterGoal} ml
            </small>
            <Plus size={16} />
          </button>
        )}
        {state.habits.some((h) => h.id === "smoking" && h.active) && (
          <button onClick={() => open("smoking", "smoking")}>
            <span className="quick-icon lavender">↘</span>
            <strong>Sigara kaydı</strong>
            <small>{smokeRecords.length ? `Bugün ${smoke} adet` : "Kayıt yok"}</small>
            <Plus size={16} />
          </button>
        )}
        <button onClick={() => open("voice")}>
          <span className="quick-icon sage">
            <Mic size={21} />
          </span>
          <strong>Konuş veya yaz</strong>
          <small>Gününü kolayca kaydet</small>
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
      <ReflectionCard date={today} />
      {feedback && (
        <div className="personal-undo">
          <p role="status">{undo && !canUndo ? "Kayıt daha sonra değiştirildi. Son düzenleme korundu." : feedback.text}</p>
          <div className="button-row">
            {canUndo && <Button variant="secondary" disabled={personalBusy}
              onClick={() => void undoQuickLog(undo)}>Kişisel kaydı geri al</Button>}
            <Button variant="ghost" onClick={() => setPersonalFeedback(null)}>Bildirimi kapat</Button>
          </div>
        </div>
      )}
      <BackupReminder />
      {view !== "focus" && (
        <Card className="coach-note">
          <span className="coach-star">✧</span>
          <div>
            <span className="eyebrow">SANA KÜÇÜK BİR HATIRLATMA</span>
            <p>
              {study > 0
                ? `Bugün ${Math.round(study)} dakika çalıştın. Zaman ayırmayı başardın; hedefin tamamı olmasa da bu süre değerli.`
                : state.habits.find((h) => h.id === "study")?.active
                  ? `Bugün yalnızca ${state.habits.find((h) => h.id === "study")?.target ?? 10} dakika ile başlayabilirsin. Başlamanın zor geldiği günler için 2 dakika deneme seçeneği de var.`
                  : next
                    ? `${next.title} için ${next.target} ${next.unit} ayırabilirsin. Bugün zor geliyorsa planını küçültmek de bir seçenektir.`
                    : "Bugün kendine alan açabilirsin. İstersen kısa bir nefes molasıyla devam et."}
            </p>
          </div>
        </Card>
      )}
      {view !== "focus" &&
        proposals.map((p) => (
          <Card className="proposal" key={p.id}>
            <Sparkles size={20} />
            <h3>
              {state.habits.find((h) => h.id === p.habitId)?.title}: {p.target}{" "}
              dk önerisi
            </h3>
            <p>{p.reason}</p>
            <div className="button-row">
              <Button
                onClick={() =>
                  void update((s) => ({
                    ...s,
                    habits: s.habits.map((h) =>
                      h.id === p.habitId
                        ? { ...h, target: p.target, level: p.level }
                        : h,
                    ),
                    acceptedProposals: [...s.acceptedProposals, p.id],
                  }))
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
      {personalSelected && (
        <Modal
          title="Kişisel alışkanlık kaydı"
          onClose={() => setPersonalSelected(null)}
        >
          <PersonalLog
            key={personalSelected.id}
            habitId={personalSelected.habitId}
            initialDate={personalSelected.date}
            onSaved={() => setPersonalSelected(null)}
          />
        </Modal>
      )}
      {selected && (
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
