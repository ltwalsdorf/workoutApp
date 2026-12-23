import { describe, expect, it } from 'vitest'
import { initialTimerDuration, isValidTimer, readyTimer, timerRemaining, toggleTimer, validDuration } from './timerLogic'
import { emptyData, finishWorkout, moveExercise, parseBackup, startWorkout } from './logic'

describe('exercise countdown', () => {
  it('defaults to positive template duration, then logged or past time, or 60 seconds', () => {
    expect(initialTimerDuration({ exerciseId: 'p', sets: { min: 3, max: 3 }, time: 45 }, [{time: 55}], [{time: 30}])).toBe(45)
    expect(initialTimerDuration(undefined, [{time: 55}], [{time: 30}])).toBe(55)
    expect(initialTimerDuration(undefined, [], [{time: 30}])).toBe(30)
    expect(initialTimerDuration(undefined, [{time: 0}], [])).toBe(60)
    expect(validDuration(Infinity)).toBe(false)
  })
  it('counts down using elapsed wall-clock time, pauses and resumes accurately', () => {
    let timer = toggleTimer(readyTimer(45), 1000)
    expect(timerRemaining(timer, 6125)).toBe(39875)
    timer = toggleTimer(timer, 6125)
    expect(timerRemaining(timer, 200000)).toBe(39875)
    timer = toggleTimer(timer, 200000)
    expect(timerRemaining(timer, 210000)).toBe(29875)
    expect(timerRemaining(timer, 240000)).toBe(0)
    expect(toggleTimer(timer, 240000)).toEqual({duration:45,remainingMs:45000,endsAt:285000})
  })
  it('preserves the timer through serialization and card reordering without creating actual set logs', () => {
    const d = emptyData()
    const w = startWorkout(d, 'empty')
    w.exercises.push({exerciseId:'plank',done:false,sets:[{}],timer:toggleTimer(readyTimer(45),1000)}, {exerciseId:'bench',done:false,sets:[{}]})
    moveExercise(w, 0, 1)
    const restored = parseBackup(JSON.stringify(d))
    expect(timerRemaining(restored.workouts[0].exercises[1].timer!, 11000)).toBe(35000)
    expect(restored.workouts[0].exercises[1].sets).toEqual([{}])
    finishWorkout(restored)
    expect(restored.workouts[0].exercises[1].timer).toBeUndefined()
    expect(restored.workouts[0].exercises[0].timer).toBeUndefined()
  })
  it('ignores corrupted optional timer state', () => {
    expect(isValidTimer(undefined)).toBe(false)
    expect(isValidTimer({duration:45,remainingMs:50000})).toBe(false)
    expect(isValidTimer(readyTimer(45))).toBe(true)
  })
})
