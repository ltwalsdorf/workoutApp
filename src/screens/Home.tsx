import { go } from '../App'
import { inProgress, lastDone, logCount, recommended, skipRecommended } from '../logic'
import { update, useData } from '../store'
import { dayLabel } from './Routine'
import { filterTemplates, startAndOpen, TemplateFilterChips, TemplateRow, type TemplateFilter } from './Templates'
import { useState } from 'react'

const HOME_TEMPLATES = 4

export default function Home() {
  const d = useData()
  const busy = !!inProgress(d)
  const [filter, setFilter] = useState<TemplateFilter>('all')
  const templates = filterTemplates(d, filter)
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

      {d.routines.map(r => {
        const next = recommended(d, r)
        if (!next) return null
        const at = lastDone(d, next.id)
        return (
          <section key={r.id} className="hero" aria-label={`Next up in ${r.name}`}>
            <small>
              <a href={`#/routine/${r.id}`}>{r.name}</a> · next up · {r.next + 1} of {r.templateIds.length}
            </small>
            <h2>{next.name}</h2>
            <span className="meta">
              {next.exercises.length} exercise{next.exercises.length === 1 ? '' : 's'}
              {at ? ` · last done ${dayLabel(at)}` : ' · not done yet'}
            </span>
            <div className="row">
              {busy ? (
                <button className="pill light" onClick={() => go('/workout')}>Resume current workout</button>
              ) : (
                <button className="pill light" onClick={() => startAndOpen({ templateId: next.id })}>Start workout</button>
              )}
              {r.templateIds.length > 1 && (
                <button className="pill ghost" onClick={() => update(d => {
                  const x = d.routines.find(x => x.id === r.id)
                  if (x) skipRecommended(x)
                })}>Skip</button>
              )}
            </div>
          </section>
        )
      })}

      <div className="section-h">
        <h2>Templates</h2>
        <span className="actions">
          <a className="pill text" href="#/templates/new">+ New</a>
          {templates.length > HOME_TEMPLATES && <a className="pill text" href="#/templates">See all</a>}
        </span>
      </div>
      {d.templates.length > 0 && <TemplateFilterChips d={d} value={filter} onChange={setFilter} />}
      {templates.length > 0 ? (
        <div className="list">
          {templates.slice(0, HOME_TEMPLATES).map(t => <TemplateRow key={t.id} d={d} t={t} />)}
        </div>
      ) : (
        <p className="muted">{d.templates.length ? 'No templates here yet.' : 'No templates yet.'}</p>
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
              <a key={w.id} className="li" href={`#/history/${w.id}`} style={{ textDecoration: 'none' }}>
                <span className="t">
                  <b>{w.name}</b>
                  <small>{dayLabel(w.startedAt)} · {done}/{w.exercises.length} exercises</small>
                </span>
                {w.templateId && <span className="count">{logCount(d, w.templateId)} logged</span>}
              </a>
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
