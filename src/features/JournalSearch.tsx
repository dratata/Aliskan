import { useState } from "react";
import { Search } from "lucide-react";
import { useStore } from "../app/Store";
import { Field } from "../components/UI";
import { moodLabels } from "./Reflection";
import { eventLabels } from "../domain/journey";

function normalize(value: string) {
  return value.toLocaleLowerCase("tr").replaceAll("ı", "i").normalize("NFD").replace(/\p{M}/gu, "");
}

export function JournalSearch({ today, openDay }: { today: string; openDay: (date: string) => void }) {
  const {state} = useStore();
  const [query, setQuery] = useState("");
  const [mood, setMood] = useState("");
  const [limit, setLimit] = useState(8);
  const words = normalize(query.trim()).split(/\s+/);
  const active = !!(mood || query.trim());
  const matches = new Map<string,string>();
  if (active) {
    const days = new Set(state.reflections.filter(r => String(r.mood) === mood).map(r => r.date));
    function add(date: string, parts: string[]) {
      if (date > today || (mood && !days.has(date))) return;
      const line = parts.filter(Boolean).join(" · ");
      const normalized = normalize(line);
      if (words.every(word => normalized.includes(word)) && !matches.has(date)) matches.set(date,line);
    }
    for (const r of state.reflections) add(r.date,[r.note,r.obstacle,r.nextStep,r.mood ? moodLabels[r.mood-1] : ""]);
    for (const e of state.personalEntries) add(e.date,[e.title,e.note]);
    for (const e of state.events) add(e.date,[eventLabels[e.type][0],String(e.data.description ?? e.data.topic ?? "")]);
  }
  const results = [...matches.keys()].sort().reverse();
  return <details className="journal-search">
    <summary><Search size={17}/> Tüm aylarda ara</summary>
    <Field label="Kayıtlarda ve notlarda ara">
      <input type="search" placeholder="Örn. yürüyüş, kitap" value={query} onChange={e => {setQuery(e.target.value); setLimit(8)}}/>
    </Field>
    <Field label="Günlükteki his">
      <select value={mood} onChange={e => {setMood(e.target.value); setLimit(8)}}>
        <option value="">Tüm hisler</option>
        {moodLabels.map((label,i) => <option key={label} value={i+1}>{label}</option>)}
      </select>
    </Field>
    {active && <>
      <p role="status">{results.length ? results.length + " gün bulundu" : "Eşleşme yok. Başka bir kelime dene."}</p>
      <button onClick={() => {setQuery("");setMood("");}}>Aramayı temizle</button>
      {results.slice(0,limit).map(date => <button key={date} onClick={() => openDay(date)}>
        <strong>{new Date(date+"T12:00").toLocaleDateString("tr-TR",{dateStyle:"long"})}</strong>
        <span>{matches.get(date)}</span>
      </button>)}
      {results.length > limit && <button onClick={() => setLimit(limit+8)}>Daha eski sonuçlar</button>}
    </>}
  </details>
}

export function MonthTotals({month,habitId,today}:{month:string;habitId:string;today:string}) {
  const {state} = useStore();
  if (!state.personalHabits.some(h => h.id === habitId)) return null;
  const totals = new Map<string,number>();
  const entries = state.personalEntries.filter(e => e.habitId === habitId && e.date.startsWith(month) && e.date <= today);
  for (const e of entries) totals.set(e.unit,(totals.get(e.unit) ?? 0)+e.value);
  return <div className="month-totals" role="status">
    <strong>{entries.length} kayıtlı gün · {entries.filter(e => e.value >= e.target).length} gün hedefe ulaştın</strong>
    {entries.length > 0 && <p>Aylık toplam {Array.from(totals,([unit,n]) => n.toLocaleString("tr-TR")+" "+unit).join(" · ")}</p>}
  </div>;
}
