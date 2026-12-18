import { taskProgress } from "../domain/progress";
import type { AppState, Task } from "../domain/types";

export function TaskProgress({ state, task }: { state: AppState; task: Task }) {
  const progress = taskProgress(state, task);
  if (!progress) return null;
  const format = (value: number) =>
    value.toLocaleString("tr-TR", { maximumFractionDigits: 1 });
  return (
    <div className="task-record-progress">
      <span>
        Kayıt: {format(progress.value)} / {format(progress.target)}{" "}
        {progress.unit}
        {progress.value > 0 &&
        progress.value < progress.target &&
        task.status !== "done"
          ? ` · ${format(progress.target - progress.value)} ${progress.unit} kaldı`
          : ""}
      </span>
      <div
        role="progressbar"
        aria-label={`${task.title} kayıt ilerlemesi`}
        aria-valuenow={progress.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={`${format(progress.value)} / ${format(progress.target)} ${progress.unit}`}
      >
        <i style={{ width: `${progress.percent}%` }} />
      </div>
      {task.status === "done" && progress.value < progress.target && (
        <small>Plan işaretlendi; ayrıntılı kayıt hedeften ayrı tutulur.</small>
      )}
    </div>
  );
}
