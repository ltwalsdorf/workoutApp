import { useData } from '../store'
import { duration } from './Workout'

const monthKey = (iso: string) => {
  const t = new Date(iso)
  return `${t.getFullYear()}-${t.getMonth()}`
}

export default function History() {
  const d = useData()
  const finished = d.workouts
    .filter(w => w.finishedAt)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))

  // Consecutive workouts in the same month share a heading.
  const months: { label: string; workouts: typeof finished }[] = []
  for (const w of finished) {
    const label = new Date(w.startedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    const last = months[months.length - 1]
    if (last && monthKey(last.workouts[0].startedAt) === monthKey(w.startedAt)) last.workouts.push(w)
    else months.push({ label, workouts: [w] })
  }

  return (
    <>
      <div className="appbar"><h1>History</h1></div>

      {finished.length === 0 ? (
        <p className="empty">No finished workouts yet. They show up here after you tap Finish.</p>
      ) : (
        months.map(m => (
          <section key={m.label} className="month">
            <div className="section-h">
              <h2>{m.label}</h2>
              <span className="muted">{m.workouts.length} workout{m.workouts.length === 1 ? '' : 's'}</span>
            </div>
            <div className="list">
              {m.workouts.map(w => {
                const date = new Date(w.startedAt)
                const done = w.exercises.filter(e => e.done).length
                return (
                  <a key={w.id} className="li" href={`#/history/${w.id}`} style={{ textDecoration: 'none' }}>
                    <span className="day" aria-hidden="true">
                      <b>{date.getDate()}</b>
                      <small>{date.toLocaleDateString(undefined, { weekday: 'short' })}</small>
                    </span>
                    <span className="t">
                      <b>{w.name}</b>
                      <small>
                        {date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
                        {' · '}{done}/{w.exercises.length} exercises · {duration(w)}
                      </small>
                      {w.notes.trim() && <small className="note">{w.notes.trim()}</small>}
                    </span>
                    <span aria-hidden="true" className="chev">›</span>
                  </a>
                )
              })}
            </div>
          </section>
        ))
      )}
    </>
  )
}
