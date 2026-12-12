import { useState, useEffect } from "react";
import { ArrowUpRight, Sparkles } from "lucide-react";
import type { AppState, Task, TimerState } from "../domain/types";
import { suggestStep, type Budget } from "../domain/coaching";
import { timerRoute } from "../domain/timers";
import { remainingSeconds } from "../domain/sessions";
import type { OpenModule } from "../app/navigation";

function SessionClock({ timer }: { timer: TimerState }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!timer.running) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [timer.deadline, timer.running]);
  const seconds = timer.running && timer.deadline ? remainingSeconds(timer.deadline, now) : timer.remaining;
  if (!seconds) return <p>Süre doldu. Rehberden oturumunu tamamlayabilirsin.</p>;
  return <p><b>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</b> kaldı · {timer.running ? "Devam ediyor" : "Duraklatıldı"}</p>;
}

function Landscape() {
  return (
    <svg className="horizon" viewBox="0 0 260 204" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="sun-glow">
          <stop stopColor="#ffda96" stopOpacity=".32" />
          <stop offset="1" stopColor="#ffda96" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="175" cy="92" r="92" fill="url(#sun-glow)" />
      <g fill="none" stroke="#ffe4ac" strokeOpacity=".32">
        <circle cx="175" cy="92" r="51" />
        <circle cx="175" cy="92" r="66" strokeDasharray="2 6" />
      </g>
      <circle cx="175" cy="92" r="34" fill="#ffdaa1" />
      <path fill="#92aa91" d="M0 159Q38 125 70 127T143 110T215 105T269 88V204H0Z" />
      <path fill="#699383" d="M0 127Q54 94 115 127T211 134L264 117V204H0Z" />
      <path fill="#42766d" d="M0 151Q62 184 127 149T203 128Q234 128 260 111V204H0Z" />
      <path fill="#29574e" d="M0 162Q75 139 145 169T260 142V204H0Z" />
      <path fill="#143d37" d="M11 204Q103 183 165 179T260 151V204Z" />
      <path d="M102 68q5 -3 10 2q3 -6 9 -6m-7 -12q4 -1 7 2q3 -4 7 -4" fill="none" stroke="#fff2cf" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function DailyCoach({ state, tasks, clock, today, open }: {
  state: AppState; tasks: Task[]; clock: string; today: string; open: OpenModule;
}) {
  const [budget, setBudget] = useState<Budget>(0);
  const timer = state.timer && !state.timer.saved ? state.timer : null;
  const route = timer && timerRoute(timer);
  const step = suggestStep(state, tasks, today, clock, budget);
  const title = timer && route
    ? route.mode === "break" ? "Çalışma molası" : timer.topic ||
      ({ study: "Odak süren", routine: "Rutinine dön", exercise: "Hareket zamanı",
        breathing: "Nefes molası", delay: "İsteğe bir mola" })[timer.kind]
    : step.title;
  const go = () => {
    if (timer && route) open(route.id, route.habit, { timerId: timer.id, mode: route.mode });
    else open(step.id, step.id === "breathing" ? undefined : step.id, { minutes: step.minutes });
  };
  return (
    <section className="day-coach" aria-label={route ? "Kaldığın oturum" : "Sıradaki küçük adım"}>
      <div className="day-scene">
        <Landscape />
        <div className="day-copy">
          <span className="day-caption"><Sparkles size={15} />{route ? "KALDIĞIN YERDEN" : budget ? "SANA UYGUN ADIM" : "GÜNÜN ÖNERİSİ"}
            {!route && step.time && <time>{step.time}</time>}
          </span>
          <div aria-live="polite" aria-atomic="true">
            <h2>{title}</h2>
            {!route && <p>{step.reason}</p>}
          </div>
          {route && timer && <SessionClock timer={timer} />}
          <button onClick={go}>{route ? "Oturumuna dön" : "Küçük bir adımla başla"} <ArrowUpRight size={18} /></button>
        </div>
      </div>
      {!route && <div className="budget" role="group" aria-label="Ayırabileceğin süre">
        {([0, 2, 5, 10] as const).map(n => (
          <button key={n} aria-pressed={budget === n} onClick={() => setBudget(n)}>
            {n ? n + " dk" : "Planım"}
          </button>
        ))}
      </div>}
    </section>
  );
}
