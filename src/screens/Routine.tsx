import { useState } from 'react'
import { go } from '../App'
import {
  addRoutine, lastDone, recommended, routineAdd, routineMove, routineRemove, routineSetNext, type Data, type Routine,
} from '../logic'
import { update, useData } from '../store'
import { byFavoriteThenName, categoryName } from './Templates'
import { useFlip } from '../useFlip'

export const dayLabel = (iso: string) => {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000)
  if (days === 0) return 'today'
  if (days === 1) return 'yesterday'
  return new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

/** Edits one routine inside a draft; ignored if it was deleted meanwhile. */
const editRoutine = (id: string, change: (r: Routine, d: Data) => void) =>
  update(d => {
    const r = d.routines.find(r => r.id === id)
    if (r) change(r, d)
  })

export default function Routines() {
  const d = useData()
  const [name, setName] = useState('')

  const create = () => {
    const n = name.trim()
    if (!n) return
    let id = ''
    update(d => void (id = addRoutine(d, n).id))
    setName('')
    go(`/routine/${id}`)
  }

  return (
    <>
      <div className="appbar"><h1>Routines</h1></div>
      <p className="muted">
        A routine is the order you rotate through templates, like Upper A → Lower A → Upper B → Lower B.
        Each routine gets its own Next up card on Home, and moves on each time you finish its next workout.
      </p>

      {d.routines.length > 0 && (
        <div className="list">
          {d.routines.map(r => {
            const next = recommended(d, r)
            const n = r.templateIds.length
            return (
              <a key={r.id} className="li" href={`#/routine/${r.id}`} style={{ textDecoration: 'none' }}>
                <span className="t">
                  <b>{r.name}</b>
                  <small>{n ? `${n} workout${n === 1 ? '' : 's'} · next: ${next?.name ?? '—'}` : 'No workouts yet'}</small>
                </span>
                <span aria-hidden="true" className="chev">›</span>
              </a>
            )
          })}
        </div>
      )}

      <div className="card">
        <div className="row">
          <label className="field">
            <span>New routine</span>
            <input id="new-routine" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && create()}
              placeholder={d.routines.length ? 'e.g. Home' : 'e.g. Gym'} />
          </label>
          <button className="pill" onClick={create} disabled={!name.trim()}>Create</button>
        </div>
      </div>
    </>
  )
}

export function RoutineEdit({ id }: { id: string }) {
  const d = useData()
  const r = d.routines.find(r => r.id === id)
  const [deleteArmed, setDeleteArmed] = useState(false)
  const flip = useFlip()
  const templates = [...d.templates].sort(byFavoriteThenName)

  if (!r) {
    return (
      <div className="empty">
        <p>This routine no longer exists.</p>
        <button className="pill" onClick={() => go('/routine')}>Back to routines</button>
      </div>
    )
  }

  const remove = () => {
    if (!deleteArmed) return setDeleteArmed(true)
    update(d => void (d.routines = d.routines.filter(x => x.id !== id)))
    go('/routine')
  }

  return (
    <>
      <div className="appbar">
        <button className="iconbtn" aria-label="Back to routines" onClick={() => go('/routine')}>←</button>
        <label className="field grow-title">
          <span>Routine name</span>
          <input id="routine-name" value={r.name} onChange={e => editRoutine(id, r => (r.name = e.target.value))}
            onBlur={e => !e.target.value.trim() && editRoutine(id, r => (r.name = 'Routine'))} />
        </label>
      </div>

      {r.templateIds.length ? (
        <>
          <p className="muted">Tap a workout to make it next. Finishing the next workout moves the routine along; doing a different one doesn't.</p>
          <ol className="list routine">
            {r.templateIds.map((tid, i, all) => {
              // Stable key (nth time this template appears) so a moved row keeps its node and can slide.
              const key = `${tid}#${all.slice(0, i).filter(x => x === tid).length}`
              const move = (by: -1 | 1) => {
                flip.snapshot(key)
                editRoutine(id, r => routineMove(r, i, by))
              }
              const t = d.templates.find(t => t.id === tid)
              const name = t?.name ?? 'Deleted template'
              const isNext = i === r.next
              const at = t && lastDone(d, t.id)
              const cat = t && categoryName(d, t)
              return (
                <li key={key} ref={flip.ref(key)} className={`li ${isNext ? 'next' : ''}`}>
                  <button
                    className="pick"
                    aria-pressed={isNext}
                    aria-label={`${name}${isNext ? ', next up' : ''}, ${at ? `last done ${dayLabel(at)}` : 'never done'}${isNext ? '' : '. Tap to make it next'}`}
                    onClick={() => editRoutine(id, r => routineSetNext(r, i))}
                  >
                    <span className="num" aria-hidden="true">{i + 1}</span>
                    <span className="t">
                      <b>{name}{cat && <span className="cat"> · {cat}</span>}</b>
                      <small>
                        {isNext && <span className="nextlabel">Next up · </span>}
                        {at ? `Last done ${dayLabel(at)}` : 'Never done'}
                      </small>
                    </span>
                  </button>
                  <button className="iconbtn small" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => move(-1)}>▲</button>
                  <button className="iconbtn small" aria-label={`Move ${name} down`} disabled={i === r.templateIds.length - 1} onClick={() => move(1)}>▼</button>
                  <button className="iconbtn small" aria-label={`Remove ${name} from routine`} onClick={() => editRoutine(id, r => routineRemove(r, i))}>✕</button>
                </li>
              )
            })}
          </ol>
        </>
      ) : (
        <p className="muted">No workouts in this routine yet. Add templates below in the order you do them.</p>
      )}

      <div className="section-h"><h2>{r.templateIds.length ? 'Add another' : 'Add templates'}</h2></div>
      {templates.length ? (
        <div className="chips wrap" role="group" aria-label="Add a template to the routine">
          {templates.map(t => (
            <button key={t.id} className="chip" onClick={() => editRoutine(id, r => routineAdd(r, t.id))}>+ {t.name}</button>
          ))}
        </div>
      ) : (
        <p className="muted">You don't have any templates yet. <a href="#/templates/new">Create one</a> first.</p>
      )}

      <div className="actions">
        <button className={`pill danger grow ${deleteArmed ? 'armed' : ''}`} onClick={remove}>
          {deleteArmed ? 'Tap again to delete this routine' : 'Delete routine'}
        </button>
      </div>
    </>
  )
}
