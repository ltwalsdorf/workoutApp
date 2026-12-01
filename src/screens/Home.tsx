import { go } from '../App'
import { inProgress, logCount, recommended, skipRecommended, type Data } from '../logic'
import { update, useData } from '../store'
import { byFavoriteThenName, startAndOpen, TemplateRow } from './Templates'

const HOME_TEMPLATES = 4

const lastDone = (d: Data, templateId: string) =>
  d.workouts
    .filter(w => w.finishedAt && w.templateId === templateId)
    .reduce<string | undefined>((latest, w) => (!latest || w.startedAt > latest ? w.startedAt : latest), undefined)

const dayLabel = (iso: string) => {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000)
  if (days === 0) return 'today'
  if (days === 1) return 'yesterday'
  return new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

export default function Home() {
  const d = useData()
  const next = recommended(d)
  const busy = !!inProgress(d)
  const templates = [...d.templates].sort(byFavoriteThenName)
  const recent = d.workouts
    .filter(w => w.finishedAt)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .slice(0, 3)

  if (d.templates.length === 0 && d.workouts.length === 0) {
    return (
      <>
        <div className="appbar"><h1>Lift</h1></div>
        <div className="empty">
          <p>Welcome. Start by making a template: a saved workout you can start any time.</p>
          <button className="pill" onClick={() => go('/templates/new')}>Create your first template</button>
          <a className="pill text" href="#/backup">Restore from a backup</a>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="appbar"><h1>Lift</h1></div>

      {next && d.routine && (
        <section className="hero" aria-label="Next up">
          <small>Next in your routine · {d.routine.next + 1} of {d.routine.templateIds.length}</small>
          <h2>{next.name}</h2>
          <span className="meta">
            {next.exercises.length} exercise{next.exercises.length === 1 ? '' : 's'}
            {(() => {
              const at = lastDone(d, next.id)
              return at ? ` · last done ${dayLabel(at)}` : ' · not done yet'
            })()}
          </span>
          <div className="row">
            {busy ? (
              <button className="pill light" onClick={() => go('/workout')}>Resume current workout</button>
            ) : (
              <button className="pill light" onClick={() => startAndOpen({ templateId: next.id })}>Start workout</button>
            )}
            {d.routine.templateIds.length > 1 && (
              <button className="pill ghost" onClick={() => update(skipRecommended)}>Skip</button>
            )}
          </div>
        </section>
      )}

      <div className="section-h">
        <h2>Templates</h2>
        <span className="actions">
          <a className="pill text" href="#/templates/new">+ New</a>
          {templates.length > HOME_TEMPLATES && <a className="pill text" href="#/templates">See all</a>}
        </span>
      </div>
      {templates.length > 0 ? (
        <div className="list">
          {templates.slice(0, HOME_TEMPLATES).map(t => <TemplateRow key={t.id} d={d} t={t} />)}
        </div>
      ) : (
        <p className="muted">No templates yet.</p>
      )}

      <div className="section-h">
        <h2>Recent workouts</h2>
        {recent.length > 0 && <a className="pill text" href="#/history">More</a>}
      </div>
      {recent.length > 0 ? (
        <div className="list">
          {recent.map(w => {
            const done = w.exercises.filter(e => e.done).length
            return (
              <div key={w.id} className="li">
                <span className="t">
                  <b>{w.name}</b>
                  <small>{dayLabel(w.startedAt)} · {done}/{w.exercises.length} exercises</small>
                </span>
                {w.templateId && <span className="count">{logCount(d, w.templateId)} logged</span>}
              </div>
            )
          })}
        </div>
      ) : (
        <p className="muted">Finished workouts show up here.</p>
      )}

      <div className="actions" style={{ justifyContent: 'center' }}>
        {!busy && <button className="pill text" onClick={() => startAndOpen('empty')}>Start an empty workout</button>}
        <a className="pill text" href="#/backup">Backup &amp; restore</a>
      </div>
    </>
  )
}
