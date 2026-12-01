import { useState } from 'react'
import { go } from '../App'
import { inProgress, logCount, startWorkout, type Data, type StartFrom, type Template } from '../logic'
import { update, useData } from '../store'

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase()

export const categoryName = (d: Data, t: Template) => d.categories.find(c => c.id === t.categoryId)?.name

export const byFavoriteThenName = (a: Template, b: Template) =>
  Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name)

export const startAndOpen = (from: StartFrom) => {
  update(d => void startWorkout(d, from))
  go('/workout')
}

const toggleFav = (id: string) =>
  update(d => {
    const t = d.templates.find(t => t.id === id)!
    t.favorite = !t.favorite
  })

/** One template in a list: tap to edit, Start (hidden while a workout is in progress), star. */
export function TemplateRow({ d, t }: { d: Data; t: Template }) {
  const cat = categoryName(d, t)
  const n = t.exercises.length
  const logged = logCount(d, t.id)
  return (
    <div className="li">
      <span className="ic" aria-hidden="true">{initials(t.name)}</span>
      <a className="t" href={`#/templates/${t.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
        <b>{t.name}</b>
        <small>{[cat, `${n} exercise${n === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</small>
      </a>
      {logged > 0 && <span className="count">{logged} logged</span>}
      {!inProgress(d) && (
        <button className="pill tonal small" aria-label={`Start ${t.name}`} onClick={() => startAndOpen({ templateId: t.id })}>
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
}

/** 'all', 'fav', or a category id. */
export type TemplateFilter = string

/** Templates matching the filter, favorites first. */
export const filterTemplates = (d: Data, filter: TemplateFilter) =>
  d.templates
    .filter(t => filter === 'all' || (filter === 'fav' ? t.favorite : t.categoryId === filter))
    .sort(byFavoriteThenName)

export function TemplateFilterChips({ d, value, onChange }: { d: Data; value: TemplateFilter; onChange: (f: TemplateFilter) => void }) {
  const chip = (id: TemplateFilter, label: string) => (
    <button key={id} className={`chip ${value === id ? 'on' : ''}`} aria-pressed={value === id} onClick={() => onChange(id)}>
      {label}
    </button>
  )
  return (
    <div className="chips" role="group" aria-label="Filter templates">
      {chip('all', 'All')}
      {chip('fav', '★ Favorites')}
      {d.categories.map(c => chip(c.id, c.name))}
    </div>
  )
}

export default function Templates() {
  const d = useData()
  const [filter, setFilter] = useState<TemplateFilter>('all')
  const shown = filterTemplates(d, filter)

  const busy = !!inProgress(d)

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
          <TemplateFilterChips d={d} value={filter} onChange={setFilter} />

          {shown.length === 0 ? (
            <p className="empty">No templates here yet.</p>
          ) : (
            <div className="list">
              {shown.map(t => <TemplateRow key={t.id} d={d} t={t} />)}
            </div>
          )}
          <div className="actions" style={{ justifyContent: 'center' }}>
            {!busy && <button className="pill text" onClick={() => startAndOpen('empty')}>Start an empty workout</button>}
            <a className="pill text" href="#/backup">Backup &amp; restore</a>
          </div>
        </>
      )}
    </>
  )
}
