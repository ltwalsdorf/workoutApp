import { useState } from 'react'
import { go } from '../App'
import { inProgress, logCount, startWorkout, type Data, type StartFrom, type Template } from '../logic'
import { update, useData } from '../store'

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase()

export const categoryName = (d: Data, t: Template) => d.categories.find(c => c.id === t.categoryId)?.name

export default function Templates() {
  const d = useData()
  const [filter, setFilter] = useState<'all' | 'fav' | string>('all')

  const shown = d.templates
    .filter(t => filter === 'all' || (filter === 'fav' ? t.favorite : t.categoryId === filter))
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name))

  const busy = !!inProgress(d)
  const start = (from: StartFrom) => {
    update(d => void startWorkout(d, from))
    go('/workout')
  }

  const toggleFav = (id: string) =>
    update(d => {
      const t = d.templates.find(t => t.id === id)!
      t.favorite = !t.favorite
    })

  return (
    <>
      <div className="appbar">
        <h1>Templates</h1>
        <button className="pill" onClick={() => go('/templates/new')}>+ New</button>
      </div>

      {d.templates.length === 0 ? (
        <div className="empty">
          <p>No templates yet. A template is a saved workout plan you can start any time.</p>
          <button className="pill" onClick={() => go('/templates/new')}>Create your first template</button>
          <a className="pill text" href="#/backup">Restore from a backup</a>
        </div>
      ) : (
        <>
          <div className="chips" role="group" aria-label="Filter templates">
            <button className={`chip ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}>All</button>
            <button className={`chip ${filter === 'fav' ? 'on' : ''}`} onClick={() => setFilter('fav')}>★ Favorites</button>
            {d.categories.map(c => (
              <button key={c.id} className={`chip ${filter === c.id ? 'on' : ''}`} onClick={() => setFilter(c.id)}>
                {c.name}
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <p className="empty">No templates here yet.</p>
          ) : (
            <div className="list">
              {shown.map(t => {
                const cat = categoryName(d, t)
                const n = t.exercises.length
                const logged = logCount(d, t.id)
                return (
                  <div key={t.id} className="li">
                    <span className="ic" aria-hidden="true">{initials(t.name)}</span>
                    <a className="t" href={`#/templates/${t.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                      <b>{t.name}</b>
                      <small>{[cat, `${n} exercise${n === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</small>
                    </a>
                    {logged > 0 && <span className="count">{logged} logged</span>}
                    {!busy && (
                      <button className="pill tonal small" aria-label={`Start ${t.name}`} onClick={() => start({ templateId: t.id })}>
                        Start
                      </button>
                    )}
                    <button
                      className={`iconbtn star ${t.favorite ? 'on' : ''}`}
                      aria-label={t.favorite ? `Unfavorite ${t.name}` : `Favorite ${t.name}`}
                      aria-pressed={t.favorite}
                      onClick={() => toggleFav(t.id)}
                    >
                      {t.favorite ? '★' : '☆'}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
          <div className="actions" style={{ justifyContent: 'center' }}>
            {!busy && <button className="pill text" onClick={() => start('empty')}>Start an empty workout</button>}
            <a className="pill text" href="#/backup">Backup &amp; restore</a>
          </div>
        </>
      )}
    </>
  )
}
