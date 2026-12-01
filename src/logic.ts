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
  templateIds: string[]
  next: number // index into templateIds of the recommended template
}

export interface WorkoutExercise {
  exerciseId: string
  target?: Target // copied from the template so later template edits don't rewrite history
  sets: SetLog[]
  done: boolean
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
  version: 1
  exercises: Exercise[]
  templates: Template[]
  categories: Category[]
  routine?: Routine
  workouts: Workout[]
}

export const emptyData = (): Data => ({
  version: 1,
  exercises: [],
  templates: [],
  categories: [],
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
 * so checking an exercise off without values leaves the previous numbers in place.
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

export function recommended(d: Data): Template | undefined {
  const r = d.routine
  if (!r?.templateIds.length) return undefined
  return d.templates.find(t => t.id === r.templateIds[r.next % r.templateIds.length])
}

export function skipRecommended(d: Data) {
  const r = d.routine
  if (r?.templateIds.length) r.next = (r.next + 1) % r.templateIds.length
}

export function setRoutine(d: Data, templateIds: string[]) {
  const current = recommended(d)?.id
  const keep = current ? templateIds.indexOf(current) : -1
  d.routine = templateIds.length ? { templateIds, next: Math.max(keep, 0) } : undefined
}

// Routine editing. A template may appear more than once (e.g. A, B, A); `next` stays on the same entry.

export function routineAdd(d: Data, templateId: string) {
  if (d.routine) d.routine.templateIds.push(templateId)
  else d.routine = { templateIds: [templateId], next: 0 }
}

export function routineMove(d: Data, i: number, by: -1 | 1) {
  const r = d.routine
  const to = i + by
  if (!r || to < 0 || to >= r.templateIds.length) return
  ;[r.templateIds[i], r.templateIds[to]] = [r.templateIds[to], r.templateIds[i]]
  if (r.next === i) r.next = to
  else if (r.next === to) r.next = i
}

/** Removing the next entry makes the one after it next. Removing the last entry clears the routine. */
export function routineRemove(d: Data, i: number) {
  const r = d.routine
  if (!r) return
  r.templateIds.splice(i, 1)
  if (!r.templateIds.length) return void (d.routine = undefined)
  if (i < r.next) r.next--
  r.next %= r.templateIds.length
}

export function routineSetNext(d: Data, i: number) {
  if (d.routine && i >= 0 && i < d.routine.templateIds.length) d.routine.next = i
}

/** Finished workouts keep their copied name and targets; the template leaves the routine. */
export function deleteTemplate(d: Data, id: string) {
  d.templates = d.templates.filter(t => t.id !== id)
  const r = d.routine
  if (!r) return
  const kept = r.templateIds.filter(t => t !== id)
  // Entries kept before the recommended slot = its new index (or the next one's, if it was deleted).
  const next = r.templateIds.slice(0, r.next).filter(t => t !== id).length
  d.routine = kept.length ? { templateIds: kept, next: next % kept.length } : undefined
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
        sets: emptySets(e.target),
        done: false,
      })),
    }
  }
  d.workouts.push(w)
  return w
}

/** Finishing the recommended template (however it was started) advances the routine. */
export function finishWorkout(d: Data, now = new Date().toISOString()) {
  const w = inProgress(d)
  if (!w) return
  const wasRecommended = w.templateId != null && w.templateId === recommended(d)?.id
  w.finishedAt = now
  if (wasRecommended) skipRecommended(d)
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
  const o = d as Partial<Data>
  if (!o || typeof o !== 'object' || o.version !== 1) throw new Error("This file isn't a Lift backup.")
  for (const key of ['exercises', 'templates', 'categories', 'workouts'] as const) {
    if (!Array.isArray(o[key])) throw new Error(`Backup is missing its ${key} list.`)
    if (!o[key]!.every((x: { id?: unknown }) => typeof x?.id === 'string'))
      throw new Error(`Backup has a damaged entry in ${key}.`)
  }
  const r = o.routine
  if (r != null && !(Array.isArray(r.templateIds) && Number.isInteger(r.next)))
    throw new Error('Backup has a damaged routine.')
  return o as Data
}
