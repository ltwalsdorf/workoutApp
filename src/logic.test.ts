import { describe, expect, it } from 'vitest'
import {
  deleteTemplate, discardWorkout, emptyData, findOrAddExercise, finishWorkout, inProgress, lastValues,
  logCount, moveExercise, newId, parseBackup, parseRange, parseTime, formatTime, formatSets, recommended, addRoutine,
  skipRecommended, startWorkout, suggestion, toggleExerciseDone, routineAdd, routineMove, routineRemove, routineSetNext, lastDone, type Data,
} from './logic'

function ppl() {
  const d = emptyData()
  const row = findOrAddExercise(d, 'Seated Cable Row', ['reps', 'weight'])
  const add = (name: string) => {
    const t = { id: newId(), name, favorite: false, notes: '', exercises: [{ exerciseId: row.id, sets: { min: 3, max: 4 } }] }
    d.templates.push(t)
    return t
  }
  const [push, pull, legs] = [add('Push A'), add('Pull A'), add('Legs')]
  const r = addRoutine(d, 'PPL', [push.id, pull.id, legs.id])
  return { d, r, row, push, pull, legs }
}

const doWorkout = (d: Data, templateId: string, at: string) => {
  startWorkout(d, { templateId }, at)
  finishWorkout(d, at)
}

describe('routine', () => {
  it('advances only when the recommended template is finished, and loops', () => {
    const { d, r, push, pull, legs } = ppl()
    expect(recommended(d, r)?.id).toBe(push.id)
    doWorkout(d, legs.id, '2026-11-01') // a different workout, even one in the routine
    expect(recommended(d, r)?.id).toBe(push.id)
    doWorkout(d, push.id, '2026-11-02')
    expect(recommended(d, r)?.id).toBe(pull.id)
    doWorkout(d, pull.id, '2026-11-03')
    doWorkout(d, legs.id, '2026-11-04')
    expect(recommended(d, r)?.id).toBe(push.id)
  })

  it('does not advance on an empty workout or a discard', () => {
    const { d, r, push } = ppl()
    startWorkout(d, 'empty')
    finishWorkout(d)
    startWorkout(d, { templateId: push.id })
    discardWorkout(d)
    expect(recommended(d, r)?.id).toBe(push.id)
    expect(inProgress(d)).toBeUndefined()
  })

  it('skip moves to the next template without logging', () => {
    const { d, r, pull } = ppl()
    skipRecommended(r)
    expect(recommended(d, r)?.id).toBe(pull.id)
    expect(d.workouts).toHaveLength(0)
  })

  it('each routine advances on its own; one finish advances every routine it is next in', () => {
    const { d, r: gym, push, pull, legs } = ppl()
    const home = addRoutine(d, 'Home', [legs.id, push.id])
    doWorkout(d, legs.id, '2026-11-01')
    expect(recommended(d, home)?.id).toBe(push.id)
    expect(recommended(d, gym)?.id).toBe(push.id) // gym's next was Push, so it stays
    doWorkout(d, push.id, '2026-11-02') // next in both
    expect(recommended(d, gym)?.id).toBe(pull.id)
    expect(recommended(d, home)?.id).toBe(legs.id)
  })

  it('deleting a template removes it from every routine; the next one moves up', () => {
    const { d, r, push, pull, legs } = ppl()
    const other = addRoutine(d, 'Other', [pull.id])
    skipRecommended(r) // pull
    deleteTemplate(d, pull.id)
    expect(recommended(d, r)?.id).toBe(legs.id)
    expect(other.templateIds).toEqual([])
    expect(recommended(d, other)).toBeUndefined()
    deleteTemplate(d, push.id)
    deleteTemplate(d, legs.id)
    expect(d.routines).toHaveLength(2) // routines stay, empty
  })

  it('last done is the latest finished workout of that template', () => {
    const { d, push } = ppl()
    expect(lastDone(d, push.id)).toBeUndefined()
    doWorkout(d, push.id, '2026-11-02')
    doWorkout(d, push.id, '2026-11-05')
    startWorkout(d, { templateId: push.id }, '2026-11-07') // in progress doesn't count
    expect(lastDone(d, push.id)).toBe('2026-11-05')
  })
})

describe('routine editing', () => {
  const names = (d: Data, ids: string[]) => ids.map(id => d.templates.find(t => t.id === id)?.name)

  it('add appends; a new routine starts at its first entry', () => {
    const { d, push, pull } = ppl()
    const r = addRoutine(d, 'New')
    routineAdd(r, pull.id)
    routineAdd(r, push.id)
    expect(names(d, r.templateIds)).toEqual(['Pull A', 'Push A'])
    expect(recommended(d, r)?.id).toBe(pull.id)
  })

  it('moving keeps next on the same entry', () => {
    const { d, r, push } = ppl() // Push, Pull, Legs; next = Push
    routineMove(r, 0, 1)
    expect(names(d, r.templateIds)).toEqual(['Pull A', 'Push A', 'Legs'])
    expect(recommended(d, r)?.id).toBe(push.id)
    routineMove(r, 0, 1) // moves Pull down past Push
    expect(r.next).toBe(0)
    routineMove(r, 2, 1) // out of bounds: no change
    expect(names(d, r.templateIds)).toEqual(['Push A', 'Pull A', 'Legs'])
  })

  it('removing: before next shifts it, next itself passes to the following entry, last entry wraps', () => {
    const { d, r, pull, legs, push } = ppl()
    routineSetNext(r, 1) // Pull
    routineRemove(r, 0) // Push removed before next
    expect(recommended(d, r)?.id).toBe(pull.id)
    routineRemove(r, 0) // removing next (Pull) -> Legs
    expect(recommended(d, r)?.id).toBe(legs.id)
    routineAdd(r, push.id) // Legs, Push
    routineSetNext(r, 1)
    routineRemove(r, 1) // removing next at the end wraps to the start
    expect(recommended(d, r)?.id).toBe(legs.id)
    routineRemove(r, 0)
    expect(r).toMatchObject({ templateIds: [], next: 0 })
    expect(recommended(d, r)).toBeUndefined()
  })

  it('a template can appear twice and next is tracked by position', () => {
    const { d, r, push, pull } = ppl()
    routineAdd(r, push.id) // Push, Pull, Legs, Push
    routineSetNext(r, 3)
    routineRemove(r, 0)
    expect(r.next).toBe(2)
    expect(recommended(d, r)?.id).toBe(push.id)
    skipRecommended(r)
    expect(recommended(d, r)?.id).toBe(pull.id) // wraps to the start
  })
})

describe('workouts', () => {
  it('only one workout can be in progress', () => {
    const { d, push } = ppl()
    startWorkout(d, { templateId: push.id })
    expect(() => startWorkout(d, 'empty')).toThrow()
  })

  it('starts with the template minimum number of empty sets and a copied target', () => {
    const { d, push } = ppl()
    const w = startWorkout(d, { templateId: push.id })
    expect(w.exercises[0].sets).toEqual([{}, {}, {}])
    push.exercises[0].sets = { min: 5, max: 5 } // editing the template later...
    expect(w.exercises[0].target?.sets.min).toBe(3) // ...doesn't change the workout
  })

  it('repeating a past workout copies its exercises but not its values', () => {
    const { d, push } = ppl()
    const past = startWorkout(d, { templateId: push.id }, '2026-11-01')
    past.exercises[0].sets[0] = { reps: 10, weight: 120 }
    past.exercises[0].done = true
    finishWorkout(d)
    const again = startWorkout(d, { workoutId: past.id })
    expect(again.name).toBe('Push A')
    expect(again.exercises[0]).toMatchObject({ done: false, sets: [{}, {}, {}] })
    discardWorkout(d)
    past.exercises[0].sets.push({ reps: 8, weight: 120 }) // did a 4th set that time
    expect(startWorkout(d, { workoutId: past.id }).exercises[0].sets).toHaveLength(4)
  })

  it('moves exercises up and down within bounds', () => {
    const { d, row } = ppl()
    const w = startWorkout(d, 'empty')
    const other = findOrAddExercise(d, 'Face Pull', ['reps'])
    w.exercises = [row.id, other.id].map(exerciseId => ({ exerciseId, sets: [], done: false }))
    moveExercise(w, 0, -1)
    expect(w.exercises[0].exerciseId).toBe(row.id)
    moveExercise(w, 0, 1)
    expect(w.exercises.map(e => e.exerciseId)).toEqual([other.id, row.id])
  })

  it('counts finished workouts per template; history keeps the name after delete', () => {
    const { d, push } = ppl()
    doWorkout(d, push.id, '2026-11-01')
    doWorkout(d, push.id, '2026-11-02')
    startWorkout(d, { templateId: push.id }) // in progress doesn't count
    expect(logCount(d, push.id)).toBe(2)
    deleteTemplate(d, push.id)
    expect(d.workouts[0].name).toBe('Push A')
  })
})

describe('last values', () => {
  it('uses the latest finished workout with values; empty check-offs keep the old numbers', () => {
    const { d, push, pull, row } = ppl()
    const w1 = startWorkout(d, { templateId: push.id }, '2026-11-01')
    w1.exercises[0].sets = [{ reps: 10, weight: 120 }, { reps: 10, weight: 120 }, {}]
    finishWorkout(d)
    const w2 = startWorkout(d, { templateId: pull.id }, '2026-11-03') // same exercise, other template
    w2.exercises[0].done = true // checked off with nothing typed
    finishWorkout(d)
    expect(lastValues(d, row.id)).toEqual({ date: '2026-11-01', sets: [{ reps: 10, weight: 120 }, { reps: 10, weight: 120 }] })

    const w3 = startWorkout(d, { templateId: push.id }, '2026-11-05')
    w3.exercises[0].sets = [{ reps: 12, weight: 125 }]
    expect(lastValues(d, row.id)?.date).toBe('2026-11-01') // in progress isn't "last"
    finishWorkout(d)
    expect(lastValues(d, row.id)?.date).toBe('2026-11-05')
    expect(lastValues(d, row.id, '2026-11-05')?.date).toBe('2026-11-01') // viewing an old workout
  })

  it('exercise names match regardless of case and spacing', () => {
    const d = emptyData()
    const a = findOrAddExercise(d, 'Leg Extension', ['reps', 'weight'])
    expect(findOrAddExercise(d, '  leg extension ', ['reps']).id).toBe(a.id)
    expect(d.exercises).toHaveLength(1)
  })
})

describe('set suggestions', () => {
  const last = [{ reps: 8, weight: 135 }, { reps: 7, weight: 145 }, { reps: 7, weight: 145 }]
  const target = { exerciseId: 'x', sets: { min: 3, max: 3 }, reps: { min: 5, max: 8 }, weight: 135 }

  it('nothing logged today: same set from last session, then its last set', () => {
    expect(suggestion([{}, {}, {}], 1, 'weight', last, target)).toBe(145)
    expect(suggestion([{}, {}, {}, {}], 3, 'reps', last, target)).toBe(7)
  })

  it('once a set is logged today, later sets follow it', () => {
    const today = [{ reps: 8, weight: 135 }, {}, {}]
    expect(suggestion(today, 1, 'weight', last, target)).toBe(135)
    expect(suggestion(today, 2, 'reps', last, target)).toBe(8) // skips the empty set 2
  })

  it('a logged set missing this field falls back instead of skipping further up', () => {
    const today = [{ reps: 8, weight: 135 }, { reps: 6 }, {}]
    expect(suggestion(today, 2, 'reps', last, target)).toBe(6)
    expect(suggestion(today, 2, 'weight', last, target)).toBe(145) // last session's set 3
  })

  it('no history: template weight; a rep range is not a single number', () => {
    expect(suggestion([{}], 0, 'weight', undefined, target)).toBe(135)
    expect(suggestion([{}], 0, 'reps', undefined, target)).toBeUndefined()
    expect(suggestion([{}], 0, 'reps', undefined, { ...target, reps: { min: 10, max: 10 } })).toBe(10)
    expect(suggestion([{}], 0, 'time', undefined, undefined)).toBeUndefined()
  })
})

describe('exercise completion', () => {
  it('fills each blank with its currently displayed prediction, preserving manual values and zero', () => {
    const { d, push } = ppl()
    const past = startWorkout(d, { templateId: push.id }, '2026-11-01')
    past.exercises[0].sets = [{ reps: 10, weight: 120 }, { reps: 8, weight: 125 }, { reps: 6, weight: 130 }]
    finishWorkout(d, '2026-11-01T01:00:00Z')
    const w = startWorkout(d, { templateId: push.id }, '2026-11-02')
    const we = w.exercises[0]
    we.sets = [{}, { reps: 0 }, { weight: 140 }]
    toggleExerciseDone(d, w, 0)
    expect(we.done).toBe(true)
    expect(we.sets).toEqual([{ reps: 10, weight: 120 }, { reps: 0, weight: 125 }, { reps: 0, weight: 140 }])
    toggleExerciseDone(d, w, 0)
    expect(we.done).toBe(false)
    expect(we.sets[1]).toEqual({ reps: 0, weight: 125 })
  })

  it('accepts distinct historical predictions even when the whole card is empty', () => {
    const { d, push, row } = ppl()
    const past = startWorkout(d, { templateId: push.id }, '2026-11-01')
    const historicalSets = [{ reps: 10, weight: 120 }, { reps: 8, weight: 125 }, { reps: 6, weight: 130 }]
    past.exercises[0].sets = historicalSets
    finishWorkout(d, '2026-11-01T01:00:00Z')
    const w = startWorkout(d, { templateId: push.id }, '2026-11-02')
    toggleExerciseDone(d, w, 0)
    expect(w.exercises[0].sets).toEqual(historicalSets)
    finishWorkout(d, '2026-11-02T01:00:00Z')
    expect(lastValues(d, row.id)?.sets).toEqual(historicalSets)
  })

  it('uses earlier entered sets and targets, including time, but never invents values for unspecified fields', () => {
    const { d, push, row } = ppl()
    row.metrics = ['reps', 'weight', 'time']
    Object.assign(push.exercises[0], { reps: { min: 8, max: 12 }, time: 45 })
    const w = startWorkout(d, { templateId: push.id })
    w.exercises[0].sets = [{ weight: 100 }, {}, {}]
    toggleExerciseDone(d, w, 0)
    expect(w.exercises[0].sets).toEqual([{ weight: 100, time: 45 }, { weight: 100, time: 45 }, { weight: 100, time: 45 }])
  })

  it('checks off sets-only exercises without adding untracked metrics', () => {
    const { d, push, row } = ppl()
    row.metrics = []
    const w = startWorkout(d, { templateId: push.id })
    toggleExerciseDone(d, w, 0)
    expect(w.exercises[0]).toMatchObject({ done: true, sets: [{}, {}, {}] })
  })
})

describe('parsing', () => {
  it('ranges', () => {
    expect(parseRange('8-12')).toEqual({ min: 8, max: 12 })
    expect(parseRange(' 3 ')).toEqual({ min: 3, max: 3 })
    expect(parseRange('12–8')).toEqual({ min: 8, max: 12 })
    expect(parseRange('abc')).toBeUndefined()
    expect(parseRange('')).toBeUndefined()
  })

  it('times', () => {
    expect(parseTime('0:45')).toBe(45)
    expect(parseTime('1:30')).toBe(90)
    expect(parseTime('45')).toBe(45)
    expect(parseTime('1:x')).toBeUndefined()
    expect(formatTime(90)).toBe('1:30')
    expect(formatTime(45)).toBe('0:45')
  })

  it('set summaries', () => {
    expect(formatSets([{ reps: 10, weight: 120 }, { reps: 10, weight: 120 }, { reps: 10, weight: 120 }])).toBe('3 × 10 × 120 lbs')
    expect(formatSets([{ reps: 10, weight: 120 }, { reps: 9, weight: 120 }])).toBe('10 × 120 lbs, 9 × 120 lbs')
    expect(formatSets([{ time: 45 }, { time: 45 }])).toBe('2 × 0:45')
    expect(formatSets([{ weight: 90 }])).toBe('90 lbs')
  })

  it('backups round-trip and bad files are rejected', () => {
    const { d } = ppl()
    expect(parseBackup(JSON.stringify(d))).toEqual(d)
    expect(() => parseBackup('not json')).toThrow(/not valid JSON/)
    expect(() => parseBackup('{"version":3}')).toThrow(/isn't a Lift backup/)
    expect(() => parseBackup(JSON.stringify({ ...d, workouts: [{}] }))).toThrow(/damaged entry in workouts/)
    expect(() => parseBackup(JSON.stringify({ ...d, routines: [{ id: 'x', next: 0 }] }))).toThrow(/damaged routine/)
  })

  it('version 1 backups (one unnamed routine) are upgraded', () => {
    const { d } = ppl()
    const { routines, ...rest } = d
    const v1 = { ...rest, version: 1, routine: { templateIds: routines[0].templateIds, next: 1 } }
    const up = parseBackup(JSON.stringify(v1))
    expect(up.version).toBe(2)
    expect(up).not.toHaveProperty('routine')
    expect(up.routines).toEqual([{ id: expect.any(String), name: 'My routine', templateIds: routines[0].templateIds, next: 1 }])
    expect(parseBackup(JSON.stringify({ ...rest, version: 1 })).routines).toEqual([])
    expect(() => parseBackup(JSON.stringify({ ...rest, version: 1, routine: { next: 0 } }))).toThrow(/damaged routine/)
  })
})
