import { useState } from 'react'
import { routineAdd, routineMove, routineRemove, routineSetNext } from '../logic'
import { update, useData } from '../store'
import { byFavoriteThenName, categoryName } from './Templates'

export default function Routine() {
  const d = useData()
  const [clearArmed, setClearArmed] = useState(false)
  const r = d.routine
  const templates = [...d.templates].sort(byFavoriteThenName)

  const clear = () => {
    if (!clearArmed) return setClearArmed(true)
    update(d => void (d.routine = undefined))
    setClearArmed(false)
  }

  return (
    <>
      <div className="appbar"><h1>Routine</h1></div>

      {!r ? (
        <p className="muted">
          A routine is the order you rotate through your templates, like Upper A → Lower A → Upper B → Lower B.
          Home shows the next one, and it moves on each time you finish it. Add templates below to build one.
        </p>
      ) : (
        <>
          <p className="muted">Tap a workout to make it next. Finishing the next workout moves the routine along; doing a different one doesn't.</p>
          <ol className="list routine">
            {r.templateIds.map((id, i) => {
              const t = d.templates.find(t => t.id === id)
              const name = t?.name ?? 'Deleted template'
              const isNext = i === r.next
              return (
                <li key={`${id}-${i}`} className={`li ${isNext ? 'next' : ''}`}>
                  <button
                    className="pick"
                    aria-pressed={isNext}
                    aria-label={isNext ? `${name}, next up` : `Make ${name} next`}
                    onClick={() => update(d => routineSetNext(d, i))}
                  >
                    <span className="num" aria-hidden="true">{i + 1}</span>
                    <span className="t">
                      <b>{name}</b>
                      <small>{isNext ? 'Next up' : (t && categoryName(d, t)) || `${t?.exercises.length ?? 0} exercises`}</small>
                    </span>
                  </button>
                  <button className="iconbtn small" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => update(d => routineMove(d, i, -1))}>▲</button>
                  <button className="iconbtn small" aria-label={`Move ${name} down`} disabled={i === r.templateIds.length - 1} onClick={() => update(d => routineMove(d, i, 1))}>▼</button>
                  <button className="iconbtn small" aria-label={`Remove ${name} from routine`} onClick={() => update(d => routineRemove(d, i))}>✕</button>
                </li>
              )
            })}
          </ol>
        </>
      )}

      <div className="section-h"><h2>{r ? 'Add another' : 'Add templates'}</h2></div>
      {templates.length ? (
        <div className="chips wrap" role="group" aria-label="Add a template to the routine">
          {templates.map(t => (
            <button key={t.id} className="chip" onClick={() => update(d => routineAdd(d, t.id))}>+ {t.name}</button>
          ))}
        </div>
      ) : (
        <p className="muted">You don't have any templates yet. <a href="#/templates/new">Create one</a> first.</p>
      )}

      {r && (
        <div className="actions">
          <button className={`pill danger grow ${clearArmed ? 'armed' : ''}`} onClick={clear}>
            {clearArmed ? 'Tap again to remove the routine' : 'Remove routine'}
          </button>
        </div>
      )}
    </>
  )
}
