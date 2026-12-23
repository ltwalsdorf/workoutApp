import { useEffect, useState } from 'react'
import { go } from '../App'
import {
  discardWorkout, findOrAddExercise, finishWorkout, formatRange, formatSet, formatSets, formatTime, inProgress,
  lastValues, moveExercise, parseTime, suggestion, type Data, type Metric, type SetLog, type Target, type Workout as W,
} from '../logic'
import { update, useData } from '../store'
import ExerciseNameInput from '../ExerciseNameInput'
import { startAndOpen } from './Templates'
import { useFlip } from '../useFlip'
import ExerciseTimer from '../ExerciseTimer'
import { initialTimerDuration } from '../timerLogic'

type Edit = (change: (w: W, d: Data) => void) => void

/** Edits one workout (live or past); saved immediately. */
const editWorkout = (id: string): Edit => change =>
  update(d => {
    const w = d.workouts.find(w => w.id === id)
    if (w) change(w, d)
  })

export const formatMinutes = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`)
const minutesBetween = (a: string, b: string) => Math.max(0, Math.floor((Date.parse(b) - Date.parse(a)) / 60_000))
export const duration = (w: W) => (w.finishedAt ? formatMinutes(minutesBetween(w.startedAt, w.finishedAt)) : '')

const targetSummary = (t: Target | undefined) => {
  if (!t) return 'Added this session'
  return [
    `${formatRange(t.sets)} × ${t.reps ? formatRange(t.reps) : 'sets'}`.replace(' × sets', ' sets'),
    t.weight != null && `${t.weight} lbs`,
    t.time != null && formatTime(t.time),
  ]
    .filter(Boolean)
    .join(' · ')
}

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })

function useMinutesSince(iso: string) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])
  return Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000))
}

/** The live workout, or a past one (by id) opened from History for viewing and editing. */
export default function Workout({ id }: { id?: string }) {
  const d = useData()
  const w = id ? d.workouts.find(w => w.id === id) : inProgress(d)
  const [open, setOpen] = useState<number | null>(null)
  const [discardArmed, setDiscardArmed] = useState(false)
  const [deleteArmed, setDeleteArmed] = useState(false)
  const [finishArmed, setFinishArmed] = useState(false)
  const [editing, setEditing] = useState(false) // past workouts open read-only
  const flip = useFlip()

  // A confirm that waits forever would let a stray tap much later finish the workout.
  useEffect(() => {
    if (!finishArmed) return
    const t = setTimeout(() => setFinishArmed(false), 4000)
    return () => clearTimeout(t)
  }, [finishArmed])

  if (!w && id) {
    return (
      <div className="empty">
        <p>This workout no longer exists.</p>
        <button className="pill" onClick={() => go('/history')}>Back to history</button>
      </div>
    )
  }

  if (!w) {
    return (
      <>
        <div className="appbar"><h1>Workout</h1></div>
        <div className="empty">
          <p>No workout in progress.</p>
          <button className="pill" onClick={() => go('/templates')}>Choose a template</button>
        </div>
      </>
    )
  }

  const doneCount = w.exercises.filter(e => e.done).length
  const past = !!w.finishedAt
  const readOnly = past && !editing
  const edit = editWorkout(w.id)

  // Stable per-card keys so a moved card keeps its DOM node (needed to animate it).
  const seen = new Map<string, number>()
  const keys = w.exercises.map(e => {
    const n = seen.get(e.exerciseId) ?? 0
    seen.set(e.exerciseId, n + 1)
    return `${e.exerciseId}#${n}`
  })

  const toggleDone = (i: number) => {
    edit(w => {
      const exercise = w.exercises[i]
      exercise.done = !exercise.done
      if (exercise.done) delete exercise.timer
    })
    if (!w.exercises[i].done && open === i) setOpen(null) // collapse what was just checked off
  }

  const move = (i: number, by: -1 | 1) => {
    flip.snapshot(keys[i])
    edit(w => moveExercise(w, i, by))
    if (open === i) setOpen(i + by)
    else if (open === i + by) setOpen(i)
  }

  const notDone = w.exercises.length - doneCount

  // Unchecked exercises need a second tap, so a half-done workout isn't finished by accident.
  const finish = () => {
    if (notDone && !finishArmed) return setFinishArmed(true)
    update(d => finishWorkout(d))
    go('/')
  }

  const discard = () => {
    if (!discardArmed) return setDiscardArmed(true)
    update(discardWorkout)
    go('/')
  }

  const remove = () => {
    if (!deleteArmed) return setDeleteArmed(true)
    update(d => void (d.workouts = d.workouts.filter(x => x.id !== w.id)))
    go('/history')
  }

  return (
    <>
      <div className="appbar sticky stack">
        <div className="appbar">
          {past && <button className="iconbtn" aria-label="Back to history" onClick={() => go('/history')}>←</button>}
          <h1 className="small">{w.name}</h1>
          {past ? (
            <>
              <span className="time">{shortDate(w.startedAt)} · {duration(w)}</span>
              <button className="pill tonal small" onClick={() => { setEditing(!editing); setOpen(null) }}>
                {editing ? 'Done' : 'Edit'}
              </button>
            </>
          ) : (
            <Elapsed since={w.startedAt} />
          )}
        </div>
        <div className="bar" role="progressbar" aria-label="Exercises done" aria-valuemin={0} aria-valuemax={w.exercises.length} aria-valuenow={doneCount}>
          <i style={{ width: `${w.exercises.length ? (doneCount / w.exercises.length) * 100 : 0}%` }} />
        </div>
      </div>

      {readOnly ? (
        <WorkoutSummary data={d} workout={w} />
      ) : (
        <>
      {w.exercises.length === 0 && <p className="empty">No exercises yet. Add one below.</p>}

      {w.exercises.map((we, i) => {
        const ex = d.exercises.find(e => e.id === we.exerciseId)
        const name = ex?.name ?? 'Exercise'
        const logged = we.sets.filter(s => s.reps != null || s.weight != null || s.time != null)
        const isOpen = open === i
        return (
          <div
            key={keys[i]}
            ref={flip.ref(keys[i])}
            className={`card ex ${we.done ? 'done' : ''} ${isOpen ? 'open' : ''}`}
          >
            <div className="top">
              <button
                className={`cb ${we.done ? 'on' : ''}`}
                role="checkbox"
                aria-checked={we.done}
                aria-label={`${name} done`}
                onClick={() => toggleDone(i)}
              >
                {we.done ? '✓' : ''}
              </button>
              <button className="t" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)}>
                <b>{name}</b>
                <small>{we.done && logged.length ? formatSets(logged) : targetSummary(we.target)}</small>
              </button>
              <button className="iconbtn small" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => move(i, -1)}>▲</button>
              <button className="iconbtn small" aria-label={`Move ${name} down`} disabled={i === w.exercises.length - 1} onClick={() => move(i, 1)}>▼</button>
            </div>
            {!past && !we.done && ex?.metrics.includes('time') && (
              <div hidden={!isOpen}>
                <ExerciseTimer name={name} defaultDuration={initialTimerDuration(we.target, we.sets, lastValues(d, we.exerciseId, w.startedAt)?.sets)}
                  saved={we.timer} onChange={timer => edit(w => { w.exercises[i].timer = timer })} />
              </div>
            )}
            {isOpen && ex && <ExerciseDetail index={i} data={d} workout={w} edit={edit} metrics={ex.metrics} onRemoved={() => setOpen(null)} />}
          </div>
        )
      })}

      <AddExercise data={d} edit={edit} />

      <label className="field">
        <span>Workout notes</span>
        <textarea id="workout-notes" value={w.notes} onChange={e => edit(w => (w.notes = e.target.value))} placeholder="e.g. Left shoulder tight, went light on rows" />
      </label>
        </>
      )}

      {past ? (
        <div className="actions">
          {!inProgress(d) && (
            <button className="pill tonal grow" onClick={() => startAndOpen({ workoutId: w.id })}>Do this again</button>
          )}
          <button className={`pill danger grow ${deleteArmed ? 'armed' : ''}`} onClick={remove}>
            {deleteArmed ? 'Tap again to delete' : 'Delete workout'}
          </button>
        </div>
      ) : (
        <>
          <div className="actions">
            <button className={`pill danger grow ${discardArmed ? 'armed' : ''}`} onClick={discard}>
              {discardArmed ? 'Tap again to discard' : 'Discard workout'}
            </button>
          </div>
          <div style={{ height: 64 }} aria-hidden="true" />{/* room above the floating Finish button */}
          <button className={`fab ${finishArmed && notDone ? 'armed' : ''}`} onClick={finish} aria-live="polite">
            {finishArmed && notDone ? `${notDone} not done · Tap again to finish` : 'Finish'}
          </button>
        </>
      )}
    </>
  )
}

const hasValue = (s: SetLog) => s.reps != null || s.weight != null || s.time != null

/** Read-only view of a past workout: the exercises checked off, set by set, and the notes. */
function WorkoutSummary({ data, workout }: { data: Data; workout: W }) {
  const done = workout.exercises.filter(we => we.done)
  return (
    <>
      {done.length === 0 && <p className="empty">No exercises were checked off.</p>}
      {done.map((we, i) => {
        const name = data.exercises.find(e => e.id === we.exerciseId)?.name ?? 'Exercise'
        const logged = we.sets.map((s, n) => ({ s, n })).filter(({ s }) => hasValue(s))
        return (
          <div key={i} className="card ex view">
            <span className="t">
              <b>{name}</b>
              <small>{targetSummary(we.target)}</small>
            </span>
            {logged.length > 0 ? (
              <ol className="setlist">
                {logged.map(({ s, n }) => (
                  <li key={n}><span>Set {n + 1}</span><b>{formatSet(s)}</b></li>
                ))}
              </ol>
            ) : (
              <p className="muted">No numbers logged.</p>
            )}
          </div>
        )
      })}
      {workout.notes.trim() && (
        <div className="card notes-view">
          <span className="muted">Workout notes</span>
          <p>{workout.notes}</p>
        </div>
      )}
    </>
  )
}

function Elapsed({ since }: { since: string }) {
  const m = useMinutesSince(since)
  return <span className="time" aria-label={`${m} minutes elapsed`}>{formatMinutes(m)}</span>
}

function ExerciseDetail({ index, data, workout, edit, metrics, onRemoved }: {
  index: number; data: Data; workout: W; edit: Edit; metrics: Metric[]; onRemoved: () => void
}) {
  const we = workout.exercises[index]
  const last = lastValues(data, we.exerciseId, workout.startedAt)
  const [removeArmed, setRemoveArmed] = useState(false)

  const suggest = (i: number, m: Metric) => suggestion(we.sets, i, m, last?.sets, we.target)

  // Grey hint: the suggested number, or the template's rep range when there's nothing to copy.
  const hint = (i: number, m: Metric): string => {
    const v = suggest(i, m)
    if (v != null) return show(m, v)
    return m === 'reps' && we.target?.reps ? formatRange(we.target.reps) : ''
  }

  // ✓ copies the row's hints in (only fields with a single suggested number).
  const accept = (i: number) =>
    edit(w => {
      const s = w.exercises[index].sets[i]
      for (const m of metrics) {
        const v = suggest(i, m)
        if (v != null) s[m] = v
      }
    })

  const setValue = (i: number, m: Metric, v: number | undefined) =>
    edit(w => {
      const s = w.exercises[index].sets[i]
      if (v == null) delete s[m]
      else s[m] = v
    })

  const remove = () => {
    if (!removeArmed) return setRemoveArmed(true)
    edit(w => w.exercises.splice(index, 1))
    onRemoved()
  }

  return (
    <>
      <div className="lastk">
        <span>Last time{last ? ` · ${shortDate(last.date)}` : ''}</span>
        <b>{last ? formatSets(last.sets) : 'Not logged yet'}</b>
      </div>
      {we.target?.notes && <p className="muted">{we.target.notes}</p>}

      {metrics.length > 0 ? (
        we.sets.map((s, i) => (
          <div key={i} className="setrow">
            <span className="n">Set {i + 1}</span>
            {metrics.map(m => (
              <NumberField key={m} id={`set-${index}-${i}-${m}`} metric={m} value={s[m]} hint={hint(i, m)} onChange={v => setValue(i, m, v)} />
            ))}
            {(() => {
              const fill = metrics.flatMap(m => {
                const v = suggest(i, m)
                return v == null ? [] : [`${show(m, v)} ${UNIT[m] === 'time' ? '' : UNIT[m]}`.trim()]
              })
              const logged = metrics.some(m => s[m] != null)
              return (
                <button
                  className="accept"
                  aria-label={fill.length ? `Use ${fill.join(' × ')} for set ${i + 1}` : `Nothing to copy into set ${i + 1}`}
                  disabled={logged || !fill.length}
                  onClick={() => accept(i)}
                >
                  ✓
                </button>
              )
            })()}
          </div>
        ))
      ) : (
        <p className="muted">{we.sets.length} sets. Check it off when done.</p>
      )}

      <div className="actions">
        <button className="pill text" onClick={() => edit(w => w.exercises[index].sets.push({}))}>+ Add set</button>
        <button className="pill text" disabled={we.sets.length <= 1} onClick={() => edit(w => w.exercises[index].sets.pop())}>− Remove set</button>
        <button className={`pill text ${removeArmed ? 'danger-text' : ''}`} onClick={remove}>
          {removeArmed ? 'Tap again to remove' : 'Remove exercise'}
        </button>
      </div>
    </>
  )
}

const UNIT: Record<Metric, string> = { reps: 'reps', weight: 'lbs', time: 'time' }

function parse(m: Metric, text: string): number | undefined | 'bad' {
  const t = text.trim()
  if (t === '') return undefined
  if (m === 'time') return parseTime(t) ?? 'bad'
  const n = Number(t)
  if (!Number.isFinite(n) || n < 0 || (m === 'reps' && !Number.isInteger(n))) return 'bad'
  return n
}

const show = (m: Metric, v: number | undefined) => (v == null ? '' : m === 'time' ? formatTime(v) : `${v}`)

/** Keeps half-typed text (like "1:") locally; saves as soon as the text is a valid number. */
function NumberField({ id, metric, value, hint, onChange }: {
  id: string; metric: Metric; value: number | undefined; hint: string; onChange: (v: number | undefined) => void
}) {
  const [text, setText] = useState(show(metric, value))
  const [focused, setFocused] = useState(false)
  const shown = focused ? text : show(metric, value)
  const bad = parse(metric, shown) === 'bad'
  return (
    <label className={`fld ${bad ? 'bad' : ''}`}>
      <input
        id={id}
        inputMode={metric === 'weight' ? 'decimal' : metric === 'reps' ? 'numeric' : 'text'}
        value={shown}
        placeholder={hint}
        aria-label={UNIT[metric]}
        onFocus={() => { setText(show(metric, value)); setFocused(true) }}
        onBlur={() => setFocused(false)}
        onChange={e => {
          setText(e.target.value)
          const v = parse(metric, e.target.value)
          if (v !== 'bad') onChange(v)
        }}
      />
      <small>{UNIT[metric]}</small>
    </label>
  )
}

const DEFAULT_METRICS: Metric[] = ['reps', 'weight']

function AddExercise({ data, edit }: { data: Data; edit: Edit }) {
  const [name, setName] = useState('')
  const [metrics, setMetrics] = useState<Metric[]>(DEFAULT_METRICS)
  const existing = data.exercises.find(e => e.name.toLowerCase() === name.trim().toLowerCase())

  const add = () => {
    if (!name.trim()) return
    edit((w, d) => {
      const ex = findOrAddExercise(d, name, metrics)
      w.exercises.push({ exerciseId: ex.id, sets: [{}, {}, {}] as SetLog[], done: false })
    })
    setName('')
    setMetrics(DEFAULT_METRICS)
  }

  return (
    <div className="card add">
      <div className="row">
        <ExerciseNameInput id="add-exercise" label="Add an exercise to this workout" value={name}
          exercises={data.exercises} placeholder="e.g. Hammer Curl" onChange={setName} onEnter={add} />
        <button className="pill tonal" onClick={add} disabled={!name.trim()}>Add</button>
      </div>
      {name.trim() && !existing && (
        <div className="toggles" role="group" aria-label="Track">
          <span>New exercise. Track: Sets +</span>
          {(['reps', 'weight', 'time'] as Metric[]).map(m => (
            <button key={m} className={`chip ${metrics.includes(m) ? 'on' : ''}`} aria-pressed={metrics.includes(m)}
              onClick={() => setMetrics(ms => (ms.includes(m) ? ms.filter(x => x !== m) : [...ms, m]))}>
              {m === 'reps' ? 'Reps' : m === 'weight' ? 'Weight' : 'Time'}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
