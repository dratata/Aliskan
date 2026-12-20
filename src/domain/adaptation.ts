import type {AppState,Proposal} from './types';
import {localDate,shiftDate} from './dates';
import { isPlanPaused } from "./breaks";
export function studyPlan(target:number):number[]{target=Math.max(2,Math.min(120,Math.round(target)));if(target<=30){const result=[];while(target>0){const t=Math.min(10,target);result.push(t);target-=t}return result}if(target<=45){const result=[10,10,10];for(let i=0;target>30;i=(i+1)%3){const d=Math.min(5,target-30);result[i]+=d;target-=d}return result}const n=Math.ceil(target/25),base=Math.floor(target/n);return Array.from({length:n},(_,i)=>base+(i<target%n?1:0))}
const nextStudy=(t:number)=>{if(t<30)return Math.min(30,t+10);if(t<45)return t+5;if(t<65)return 65;return Math.min(120,t+10)};
export function proposeAdaptation(state: AppState): Proposal[] {
  const today = localDate(), previous = shiftDate(today, -1), proposals: Proposal[] = [];
  const day = new Date(today + "T12:00").getDay();
  const planned = state.habits.filter(h => h.active && h.days.includes(day) && !isPlanPaused(state, today, h.id));
  const load = planned.reduce((sum, h) =>
    sum + (["study", "exerciseLunch", "exerciseEvening", "family"].includes(h.id) ? h.target : 0), 0);
  let raised = state.acceptedProposals.some(id => id.startsWith(today + ":"));
  for (const h of planned) {
    if (!["study", "exerciseLunch", "exerciseEvening"].includes(h.id)) continue;
    if (state.acceptedProposals.some(id => id.startsWith(today + ":" + h.id + ":"))) continue;
    const study = h.id === "study";
    const records = state.events.filter(e => e.date === previous &&
      (study ? e.type === "study" : e.type === "exercise" && e.data.habitId === h.id));
    const total = records.reduce((sum, e) => sum + e.value, 0);
    const pain = !study && records.some(e => e.data.pain === true);
    const strenuous = !study && records.some(e => Number(e.data.effort) >= 8);
    const tolerated = study || records.every(e => typeof e.data.effort === "number"
      && e.data.effort <= 5 && e.data.assessed === true && e.data.pain === false);
    const skipped = (date: string) => state.taskStates.some(t =>
      t.habitId === h.id && t.status === "skipped" && t.date === date);
    let target = h.target, reason = "";
    if (pain || strenuous || (skipped(previous) && skipped(shiftDate(today, -2)))) {
      target = Math.max(Math.min(study ? 2 : 1, h.target), Math.floor(h.target * 0.75));
      reason = pain ? "Dün ağrı kaydettin. Ağrı veren hareketi bırak. Kendini hazır hissettiğinde daha kısa bir hedef seçebilirsin."
        : "Son günler zorlayıcıydı. Daha kısa bir hedefle devam edebilirsin.";
    } else if (total >= h.target && !raised && tolerated && !skipped(previous)) {
      // Exercise controls accept half-minute increments. Never round an increase up.
      const increment = Math.floor(Math.min(1, h.target * 0.1) * 2) / 2;
      target = Math.min(h.max, study ? nextStudy(h.target) : h.target + increment);
      if (load + target - h.target > 210) continue;
      reason = "Dün " + Number(total.toFixed(1)).toLocaleString("tr-TR") + " dakika " +
        (study ? "çalıştın." : "hareket ettin ve zorlanma puanın düşüktü.") + " Bugün süreyi biraz artırabilirsin.";
    }
    if (target === h.target) continue;
    const id = [today, h.id, target].join(":");
    if (state.rejectedProposals.includes(id) || state.acceptedProposals.includes(id)) continue;
    const direction = target > h.target ? "up" : "down";
    proposals.push({ id, habitId: h.id, target, level: h.level + Number(direction === "up"), reason, direction });
    if (direction === "up") raised = true;
  }
  return proposals;
}
