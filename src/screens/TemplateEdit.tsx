import { useState } from 'react'
import { go } from '../App'
import {
  deleteTemplate, findOrAddExercise, formatRange, formatTime, newId, parseRange, parseTime,
  type Metric, type Target,
} from '../logic'
import { update, useData } from '../store'

interface Row {
  key: string
  name: string
  metrics: Metric[]
  sets: string
  reps: string
  weight: string
  time: string
  notes: string
}

const METRICS: { id: Metric; label: string }[] = [
  { id: 'reps', label: 'Reps' },
  { id: 'weight', label: 'Weight' },
  { id: 'time', label: 'Time' },
]

const blankRow = (): Row => ({
  key: newId(), name: '', metrics: ['reps', 'weight'], sets: '3', reps: '8-12', weight: '', time: '', notes: '',
})

const parseWeight = (s: string) => (s.trim() === '' || !Number.isFinite(Number(s)) || Number(s) < 0 ? undefined : Number(s))

/** Returns the field names that are invalid for a row. Blank optional targets are fine. */
function rowErrors(r: Row): string[] {
  const bad: string[] = []
  if (!r.name.trim()) bad.push('name')
  const sets = parseRange(r.sets)
  if (!sets || sets.min < 1) bad.push('sets')
  if (r.metrics.includes('reps') && r.reps.trim() && !parseRange(r.reps)) bad.push('reps')
  if (r.metrics.includes('weight') && r.weight.trim() && parseWeight(r.weight) == null) bad.push('weight')
  if (r.metrics.includes('time') && r.time.trim() && parseTime(r.time) == null) bad.push('time')
  return bad
}

export default function TemplateEdit({ id }: { id: string }) {
  const d = useData()
  const existing = d.templates.find(t => t.id === id)
  const isNew = id === 'new'

  const [name, setName] = useState(existing?.name ?? '')
  const [category, setCategory] = useState(existing?.categoryId ?? '')
  const [newCategory, setNewCategory] = useState('')
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [rows, setRows] = useState<Row[]>(() =>
    existing
      ? existing.exercises.map(t => {
          const ex = d.exercises.find(e => e.id === t.exerciseId)
          return {
            key: newId(),
            name: ex?.name ?? '',
            metrics: ex?.metrics ?? [],
            sets: formatRange(t.sets),
            reps: t.reps ? formatRange(t.reps) : '',
            weight: t.weight != null ? String(t.weight) : '',
            time: t.time != null ? formatTime(t.time) : '',
            notes: t.notes ?? '',
          }
        })
      : [blankRow()],
  )
  const [showErrors, setShowErrors] = useState(false)
  const [deleteArmed, setDeleteArmed] = useState(false)

  if (!existing && !isNew) {
    return (
      <div className="empty">
        <p>This template no longer exists.</p>
        <button className="pill" onClick={() => go('/templates')}>Back to templates</button>
      </div>
    )
  }

  const editRow = (key: string, patch: Partial<Row>) =>
    setRows(rs => rs.map(r => (r.key === key ? { ...r, ...patch } : r)))

  const setRowName = (key: string, value: string) => {
    // Picking an existing exercise brings its tracked fields with it.
    const match = d.exercises.find(e => e.name.toLowerCase() === value.trim().toLowerCase())
    editRow(key, match ? { name: value, metrics: match.metrics } : { name: value })
  }

  const toggleMetric = (r: Row, m: Metric) =>
    editRow(r.key, { metrics: r.metrics.includes(m) ? r.metrics.filter(x => x !== m) : [...r.metrics, m] })

  const move = (i: number, by: -1 | 1) =>
    setRows(rs => {
      const next = [...rs]
      ;[next[i], next[i + by]] = [next[i + by], next[i]]
      return next
    })

  const kept = rows.filter(r => r.name.trim() || rows.length === 1) // drop untouched blank rows
  const errors = new Map(kept.map(r => [r.key, rowErrors(r)]))
  const nameBad = !name.trim()
  const categoryBad = category === '__new' && !newCategory.trim()
  const valid = !nameBad && !categoryBad && [...errors.values()].every(e => e.length === 0)
  const bad = (r: Row, field: string) => (showErrors && errors.get(r.key)?.includes(field) ? 'bad' : '')

  const save = () => {
    if (!valid) {
      setShowErrors(true)
      // Bring the first problem into view; the message alone may be off-screen.
      requestAnimationFrame(() => document.querySelector<HTMLElement>('.field.bad input')?.focus())
      return
    }
    const templateId = isNew ? newId() : id
    update(d => {
      let categoryId: string | undefined = category || undefined
      if (category === '__new') {
        const n = newCategory.trim()
        const found = d.categories.find(c => c.name.toLowerCase() === n.toLowerCase())
        categoryId = found?.id ?? newId()
        if (!found) d.categories.push({ id: categoryId, name: n })
      }
      const exercises: Target[] = kept.map(r => {
        const ex = findOrAddExercise(d, r.name, r.metrics)
        ex.metrics = r.metrics // tracked fields are shared by every template using this exercise
        const has = (m: Metric) => r.metrics.includes(m)
        return {
          exerciseId: ex.id,
          sets: parseRange(r.sets)!,
          reps: has('reps') && r.reps.trim() ? parseRange(r.reps) : undefined,
          weight: has('weight') ? parseWeight(r.weight) : undefined,
          time: has('time') && r.time.trim() ? parseTime(r.time) : undefined,
          notes: r.notes.trim() || undefined,
        }
      })
      const t = d.templates.find(t => t.id === templateId)
      const fields = { name: name.trim(), categoryId, notes: notes.trim(), exercises }
      if (t) Object.assign(t, fields)
      else d.templates.push({ id: templateId, favorite: false, ...fields })
    })
    go('/templates')
  }

  const duplicate = () => {
    const copyId = newId()
    update(d => {
      const t = d.templates.find(t => t.id === id)!
      d.templates.push({ ...structuredClone(t), id: copyId, name: `${t.name} (copy)`, favorite: false })
    })
    go(`/templates/${copyId}`)
  }

  const remove = () => {
    if (!deleteArmed) return setDeleteArmed(true)
    update(d => deleteTemplate(d, id))
    go('/templates')
  }

  return (
    <>
      <div className="appbar sticky">
        <button className="iconbtn" aria-label="Back to templates" onClick={() => go('/templates')}>←</button>
        <h1 className="small">{isNew ? 'New template' : 'Edit template'}</h1>
        <button className="pill" onClick={save}>Save</button>
      </div>

      <label className={`field ${showErrors && nameBad ? 'bad' : ''}`}>
        <span>Name</span>
        <input id="tpl-name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Pull A" autoFocus={isNew} />
      </label>

      <div className="row">
        <label className="field">
          <span>Category</span>
          <select id="tpl-category" value={category} onChange={e => setCategory(e.target.value)}>
            <option value="">None</option>
            {d.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            <option value="__new">+ New category…</option>
          </select>
        </label>
        {category === '__new' && (
          <label className={`field ${showErrors && categoryBad ? 'bad' : ''}`}>
            <span>New category</span>
            <input id="tpl-new-category" value={newCategory} onChange={e => setNewCategory(e.target.value)} placeholder="e.g. Pull" autoFocus />
          </label>
        )}
      </div>

      <label className="field">
        <span>Notes</span>
        <textarea id="tpl-notes" value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g. Warm up with band pull-aparts" />
      </label>

      <div className="section-h"><h2>Exercises</h2></div>

      <datalist id="exercise-names">
        {d.exercises.map(e => <option key={e.id} value={e.name} />)}
      </datalist>

      {rows.map((r, i) => (
        <div key={r.key} className="card">
          <div className="head">
            <label className={`field ${bad(r, 'name')}`}>
              <span>Exercise</span>
              <input
                id={`ex-name-${r.key}`}
                list="exercise-names"
                value={r.name}
                onChange={e => setRowName(r.key, e.target.value)}
                placeholder="e.g. Seated Cable Row"
              />
            </label>
            <button className="iconbtn small" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>▲</button>
            <button className="iconbtn small" aria-label="Move down" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>▼</button>
            <button
              className="iconbtn small"
              aria-label={`Remove ${r.name || 'exercise'}`}
              onClick={() => setRows(rs => rs.filter(x => x.key !== r.key))}
            >
              ✕
            </button>
          </div>

          <div className="toggles" role="group" aria-label="Track">
            <span>Track: Sets +</span>
            {METRICS.map(m => (
              <button
                key={m.id}
                className={`chip ${r.metrics.includes(m.id) ? 'on' : ''}`}
                aria-pressed={r.metrics.includes(m.id)}
                onClick={() => toggleMetric(r, m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="row">
            <label className={`field ${bad(r, 'sets')}`}>
              <span>Sets</span>
              <input id={`ex-sets-${r.key}`} inputMode="numeric" value={r.sets} onChange={e => editRow(r.key, { sets: e.target.value })} placeholder="e.g. 3-4" />
            </label>
            {r.metrics.includes('reps') && (
              <label className={`field ${bad(r, 'reps')}`}>
                <span>Reps</span>
                <input id={`ex-reps-${r.key}`} inputMode="numeric" value={r.reps} onChange={e => editRow(r.key, { reps: e.target.value })} placeholder="e.g. 8-12" />
              </label>
            )}
            {r.metrics.includes('weight') && (
              <label className={`field ${bad(r, 'weight')}`}>
                <span>Lbs</span>
                <input id={`ex-weight-${r.key}`} inputMode="decimal" value={r.weight} onChange={e => editRow(r.key, { weight: e.target.value })} placeholder="Optional" />
              </label>
            )}
            {r.metrics.includes('time') && (
              <label className={`field ${bad(r, 'time')}`}>
                <span>Time</span>
                <input id={`ex-time-${r.key}`} value={r.time} onChange={e => editRow(r.key, { time: e.target.value })} placeholder="e.g. 0:45" />
              </label>
            )}
          </div>

          <label className="field">
            <span>Exercise notes</span>
            <input id={`ex-notes-${r.key}`} value={r.notes} onChange={e => editRow(r.key, { notes: e.target.value })} placeholder="Optional" />
          </label>
        </div>
      ))}

      <button className="pill tonal" onClick={() => setRows(rs => [...rs, blankRow()])}>+ Add exercise</button>

      {showErrors && !valid && <p className="error" role="alert">Fix the fields outlined in red, then save again.</p>}

      {!isNew && (
        <div className="actions">
          <button className="pill outline grow" onClick={duplicate}>Duplicate</button>
          <button className={`pill danger grow ${deleteArmed ? 'armed' : ''}`} onClick={remove}>
            {deleteArmed ? 'Tap again to delete' : 'Delete template'}
          </button>
        </div>
      )}
    </>
  )
}
