import type { ExerciseTimerState } from './timerLogic'

// Data model and business rules. Functions that change data mutate a draft
// passed in by store.update(), so they stay plain and easy to test.

export type Metric = 'reps' | 'weight' | 'time'

export interface Range {
  min: number
  max: number
}

/** One set's values. A missing field means it wasn't logged. Time is in seconds, weight in lbs. */
export interface SetLog {
  reps?: number
  weight?: number
  time?: number
}

export interface Exercise {
  id: string
  name: string
  metrics: Metric[] // sets are always tracked; these are the optional extras
}

export interface Target {
  exerciseId: string
  sets: Range
  reps?: Range
  weight?: number
  time?: number
  notes?: string
}

export interface Template {
  id: string
  name: string
  categoryId?: string
  favorite: boolean
  notes: string
  exercises: Target[]
}

export interface Category {
  id: string
  name: string
}

export interface Routine {
  id: string
  name: string
  templateIds: string[] // a template may appear more than once (e.g. A, B, A)
  next: number // index into templateIds of the recommended template
}

export interface WorkoutExercise {
  exerciseId: string
  target?: Target // copied from the template so later template edits don't rewrite history
  sets: SetLog[]
  done: boolean
  timer?: ExerciseTimerState // transient, only for the active workout
}

export interface Workout {
  id: string
  name: string // copied from the template so history survives the template being deleted
  templateId?: string
  startedAt: string // ISO
  finishedAt?: string // missing = in progress
  exercises: WorkoutExercise[]
  notes: string
}

export interface Data {
  version: 2
  exercises: Exercise[]
  templates: Template[]
  categories: Category[]
  routines: Routine[]
  workouts: Workout[]
}

export const emptyData = (): Data => ({
  version: 2,
  exercises: [],
  templates: [],
  categories: [],
  routines: [],
  workouts: [],
})

export const newId = () => crypto.randomUUID()

// ---------- Exercises ----------

/** Same name (ignoring case and spaces) = same exercise, so last values carry across templates. */
export function findOrAddExercise(d: Data, name: string, metrics: Metric[]): Exercise {
  const key = name.trim().toLowerCase()
  const found = d.exercises.find(e => e.name.trim().toLowerCase() === key)
  if (found) return found
  const ex: Exercise = { id: newId(), name: name.trim(), metrics }
  d.exercises.push(ex)
  return ex
}

const hasValue = (s: SetLog) => s.reps != null || s.weight != null || s.time != null

/**
 * Most recent logged values for an exercise from finished workouts. Empty sets are ignored,
 * so a workout with no logged values leaves the previous numbers in place.
 * `before` limits the search to workouts started earlier (for viewing an old workout).
 */
export function lastValues(
  d: Data,
  exerciseId: string,
  before?: string,
): { date: string; sets: SetLog[] } | undefined {
  let best: { date: string; sets: SetLog[] } | undefined
  for (const w of d.workouts) {
    if (!w.finishedAt || (before && w.startedAt >= before)) continue
    if (best && w.startedAt <= best.date) continue
    for (const we of w.exercises) {
      if (we.exerciseId !== exerciseId) continue
      const sets = we.sets.filter(hasValue)
      if (sets.length) best = { date: w.startedAt, sets }
    }
  }
  return best
}

// ---------- Templates & routine ----------

export const logCount = (d: Data, templateId: string) =>
  d.workouts.filter(w => w.finishedAt && w.templateId === templateId).length

/** The most recent time a template was finished (ISO), if ever. */
export const lastDone = (d: Data, templateId: string) =>
  d.workouts
    .filter(w => w.finishedAt && w.templateId === templateId)
    .reduce<string | undefined>((latest, w) => (!latest || w.startedAt > latest ? w.startedAt : latest), undefined)

export function recommended(d: Data, r: Routine): Template | undefined {
  if (!r.templateIds.length) return undefined
  return d.templates.find(t => t.id === r.templateIds[r.next % r.templateIds.length])
}

export function skipRecommended(r: Routine) {
  if (r.templateIds.length) r.next = (r.next + 1) % r.templateIds.length
}

export function addRoutine(d: Data, name: string, templateIds: string[] = []): Routine {
  const r: Routine = { id: newId(), name, templateIds, next: 0 }
  d.routines.push(r)
  return r
}

// Routine editing keeps `next` on the same entry.

export const routineAdd = (r: Routine, templateId: string) => void r.templateIds.push(templateId)

export function routineMove(r: Routine, i: number, by: -1 | 1) {
  const to = i + by
  if (to < 0 || to >= r.templateIds.length) return
  ;[r.templateIds[i], r.templateIds[to]] = [r.templateIds[to], r.templateIds[i]]
  if (r.next === i) r.next = to
  else if (r.next === to) r.next = i
}

/** Removing the next entry makes the one after it next. An emptied routine stays, ready for new entries. */
export function routineRemove(r: Routine, i: number) {
  r.templateIds.splice(i, 1)
  if (i < r.next) r.next--
  r.next = r.templateIds.length ? r.next % r.templateIds.length : 0
}

export function routineSetNext(r: Routine, i: number) {
  if (i >= 0 && i < r.templateIds.length) r.next = i
}

/** Finished workouts keep their copied name and targets; the template leaves every routine. */
export function deleteTemplate(d: Data, id: string) {
  d.templates = d.templates.filter(t => t.id !== id)
  for (const r of d.routines) {
    const kept = r.templateIds.filter(t => t !== id)
    // Entries kept before the recommended slot = its new index (or the next one's, if it was deleted).
    const next = r.templateIds.slice(0, r.next).filter(t => t !== id).length
    r.templateIds = kept
    r.next = kept.length ? next % kept.length : 0
  }
}

/**
 * The value to suggest for one field of set i, in order: the latest set logged above it today,
 * the same set last session (or its last set), then the template target. A rep range target
 * (e.g. 8–12) isn't a single number, so it's not suggested.
 */
export function suggestion(
  today: SetLog[],
  i: number,
  m: Metric,
  last: SetLog[] | undefined,
  target: Target | undefined,
): number | undefined {
  for (let j = i - 1; j >= 0; j--) if (hasValue(today[j])) {
    if (today[j][m] != null) return today[j][m]
    break // the set above has other fields logged but not this one: fall back
  }
  const prev = last?.[i] ?? last?.[last.length - 1]
  if (prev?.[m] != null) return prev[m]
  if (m === 'reps') return target?.reps && target.reps.min === target.reps.max ? target.reps.min : undefined
  return m === 'weight' ? target?.weight : target?.time
}

// ---------- Workouts ----------

/** Checking off an exercise accepts every available numeric hint, without changing
 * entered values. Compute all hints before filling so that accepting a hint in
 * one row cannot change the prediction that was displayed in a later row. */
export function toggleExerciseDone(d: Data, w: Workout, index: number) {
  const we = w.exercises[index]
  we.done = !we.done
  if (!we.done) return
  const metrics = d.exercises.find(e => e.id === we.exerciseId)?.metrics ?? []
  const last = lastValues(d, we.exerciseId, w.startedAt)?.sets
  we.sets = we.sets.map((s, i) => {
    const filled = { ...s }
    for (const m of metrics) {
      if (s[m] != null) continue
      const v = suggestion(we.sets, i, m, last, we.target)
      if (v != null) filled[m] = v
    }
    return filled
  })
  delete we.timer
}


export const inProgress = (d: Data) => d.workouts.find(w => !w.finishedAt)

const emptySets = (t?: Target): SetLog[] => Array.from({ length: t?.sets.min ?? 1 }, () => ({}))

export type StartFrom = { templateId: string } | { workoutId: string } | 'empty'

export function startWorkout(d: Data, from: StartFrom, now = new Date().toISOString()): Workout {
  if (inProgress(d)) throw new Error('Finish or discard the current workout first.')
  let w: Workout = { id: newId(), name: 'Workout', startedAt: now, exercises: [], notes: '' }
  if (from !== 'empty' && 'templateId' in from) {
    const t = d.templates.find(t => t.id === from.templateId)
    if (!t) throw new Error('Template not found.')
    w = {
      ...w,
      name: t.name,
      templateId: t.id,
      exercises: t.exercises.map(target => ({
        exerciseId: target.exerciseId,
        target: structuredClone(target),
        sets: emptySets(target),
        done: false,
      })),
    }
  } else if (from !== 'empty') {
    const past = d.workouts.find(p => p.id === from.workoutId)
    if (!past) throw new Error('Workout not found.')
    w = {
      ...w,
      name: past.name,
      templateId: past.templateId,
      exercises: past.exercises.map(e => ({
        exerciseId: e.exerciseId,
        target: structuredClone(e.target),
        sets: e.sets.length ? e.sets.map(() => ({})) : emptySets(e.target), // as many sets as last time
        done: false,
      })),
    }
  }
  d.workouts.push(w)
  return w
}

/** Finishing a template advances every routine it's next in, however the workout was started. */
export function finishWorkout(d: Data, now = new Date().toISOString()) {
  const w = inProgress(d)
  if (!w) return
  const advance = w.templateId ? d.routines.filter(r => recommended(d, r)?.id === w.templateId) : []
  w.finishedAt = now
  for (const exercise of w.exercises) delete exercise.timer
  advance.forEach(skipRecommended)
}

export function discardWorkout(d: Data) {
  d.workouts = d.workouts.filter(w => w.finishedAt)
}

export function moveExercise(w: Workout, index: number, by: -1 | 1) {
  const to = index + by
  if (to < 0 || to >= w.exercises.length) return
  ;[w.exercises[index], w.exercises[to]] = [w.exercises[to], w.exercises[index]]
}

// ---------- Input parsing & formatting ----------

/** "8-12" → {8, 12}; "10" → {10, 10}. Returns undefined for anything else. */
export function parseRange(text: string): Range | undefined {
  const m = text.trim().match(/^(\d+)\s*(?:[-–]\s*(\d+))?$/)
  if (!m) return undefined
  const a = Number(m[1])
  const b = m[2] ? Number(m[2]) : a
  return { min: Math.min(a, b), max: Math.max(a, b) }
}

export const formatRange = (r: Range) => (r.min === r.max ? `${r.min}` : `${r.min}–${r.max}`)

/** "0:45", "1:30" or plain seconds "45" → seconds. */
export function parseTime(text: string): number | undefined {
  const m = text.trim().match(/^(?:(\d+):)?(\d+)$/)
  if (!m) return undefined
  return m[1] ? Number(m[1]) * 60 + Number(m[2]) : Number(m[2])
}

export const formatTime = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

export const formatSet = (s: SetLog) =>
  [s.reps != null && `${s.reps}`, s.weight != null && `${s.weight} lbs`, s.time != null && formatTime(s.time)]
    .filter(Boolean)
    .join(' × ')

/** Identical sets collapse to "3 × 10 × 120 lbs"; otherwise "10 × 120 lbs, 9 × 120 lbs". */
export function formatSets(sets: SetLog[]): string {
  const each = sets.map(formatSet)
  if (each.length > 1 && each.every(s => s === each[0])) return `${each.length} × ${each[0]}`
  return each.join(', ')
}

// ---------- Backup ----------

/** Validates an imported backup before it replaces anything. Throws with a readable message. */
export function parseBackup(json: string): Data {
  let d: unknown
  try {
    d = JSON.parse(json)
  } catch {
    throw new Error("This file isn't a Lift backup (not valid JSON).")
  }
  const o = d as Omit<Partial<Data>, 'version'> & { version?: number; routine?: Omit<Routine, 'id' | 'name'> }
  if (!o || typeof o !== 'object' || (o.version !== 1 && o.version !== 2)) throw new Error("This file isn't a Lift backup.")
  if (o.version === 1) {
    // Version 1 had at most one unnamed routine.
    const r = o.routine
    if (r != null && !(Array.isArray(r.templateIds) && Number.isInteger(r.next)))
      throw new Error('Backup has a damaged routine.')
    o.routines = r ? [{ id: newId(), name: 'My routine', templateIds: r.templateIds, next: r.next }] : []
    delete o.routine
    o.version = 2
  }
  for (const key of ['exercises', 'templates', 'categories', 'routines', 'workouts'] as const) {
    if (!Array.isArray(o[key])) throw new Error(`Backup is missing its ${key} list.`)
    if (!o[key]!.every((x: { id?: unknown }) => typeof x?.id === 'string'))
      throw new Error(`Backup has a damaged entry in ${key}.`)
  }
  if (!o.routines!.every(r => Array.isArray(r.templateIds) && Number.isInteger(r.next)))
    throw new Error('Backup has a damaged routine.')
  return o as Data // version is 2 here
}
