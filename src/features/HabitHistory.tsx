import { useStore } from "../app/Store";
import { useState } from "react";
import { Button } from "../components/UI";
import { habitHistory } from "../domain/habitHistory";
import type { PersonalHabit } from "../domain/types";

const shortDate = (date:string) => new Date(date+"T12:00").toLocaleDateString("tr-TR", {day:"numeric",month:"short"});

export function HabitHistory({habit,today}:{habit:PersonalHabit;today:string}) {
  const {state} = useStore();
  const [periodsBack, setPeriodsBack] = useState(0);
  const {weeks,recent,previous,total,comparable,hasEarlierEntries} = habitHistory(state,habit,today,periodsBack);
  const diff = recent - previous;
  return <section className="stack habit-history" aria-label="Kişisel ilerleme">
    <div className="button-row" role="group" aria-label="İlerleme dönemi">
      <Button variant="secondary" disabled={!hasEarlierEntries} onClick={() => setPeriodsBack(n => n+1)}>Önceki 8 hafta</Button>
      <Button variant="secondary" disabled={periodsBack === 0} onClick={() => setPeriodsBack(n => n-1)}>Sonraki 8 hafta</Button>
    </div>
    <div className="month-totals" aria-live="polite">
      <span className="eyebrow">{shortDate(weeks[4].first)} – {shortDate(weeks[7].last)} {weeks[7].last.slice(0,4)}</span>
      <h2>{recent} gün hedefe ulaştın</h2>
      <p>{!weeks.slice(4).some(w => w.recorded)
        ? "Bu dönemde henüz kayıt yok."
        : comparable
        ? "Önceki 28 günde " + previous + " gün. " + (diff ? Math.abs(diff) + " gün " + (diff > 0 ? "artış" : "azalış") + " var." : "İki dönem eşit.")
        : "Önceki 28 günde karşılaştırılacak kayıt yok."}</p>
    </div>
    <h3>8 haftada hedefe ulaştığın günler</h3>
    {habit.endDate && habit.endDate < today && <p>Dönem alışkanlığın bitiş tarihinde sona eriyor.</p>}
    <div className="history-weeks">
      {weeks.map((w,i) => <div key={w.first}>
        <span>{shortDate(w.first)} – {shortDate(w.last)}</span>
        <div aria-hidden="true"><i style={{width:w.done/7*100+"%",background:i<4?"var(--muted)":"var(--green)"}}/></div>
        <strong>{w.recorded ? w.done+" gün" : "—"}</strong>
      </div>)}
    </div>
    <p className="help">Her satır yedi günü kapsar. Çizgi (—) kayıt olmadığını gösterir. Her gün kendi miktar hedefiyle değerlendirilir.</p>
    <strong>Tüm zamanlarda {total} farklı gün hedefine ulaştın.</strong>
  </section>;
}
