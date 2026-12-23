import type { SetLog, Target } from './logic'

/** Timer state belongs to the in-progress exercise, not to its logged sets. */
export interface ExerciseTimerState {
  duration: number // seconds
  remainingMs: number
  endsAt?: number // epoch milliseconds; survives backgrounding/reloading
}

export const validDuration = (seconds: number | undefined): seconds is number =>
  seconds != null && Number.isInteger(seconds) && seconds > 0 && seconds <= 86399

export function initialTimerDuration(target: Target | undefined, today: SetLog[], last: SetLog[] | undefined): number {
  if (validDuration(target?.time)) return target.time
  for (const set of [...today].reverse()) if (validDuration(set.time)) return set.time
  for (const set of last ?? []) if (validDuration(set.time)) return set.time
  return 60
}

export const readyTimer = (duration: number): ExerciseTimerState => ({ duration, remainingMs: duration * 1000 })

export function timerRemaining(timer: ExerciseTimerState, now: number): number {
  return Math.max(0, Math.min(timer.duration * 1000, timer.endsAt == null ? timer.remainingMs : timer.endsAt - now))
}

export function toggleTimer(timer: ExerciseTimerState, now: number): ExerciseTimerState {
  const remaining = timerRemaining(timer, now)
  if (timer.endsAt != null && remaining > 0) return { duration: timer.duration, remainingMs: remaining }
  const remainingMs = remaining > 0 ? remaining : timer.duration * 1000
  return { duration: timer.duration, remainingMs, endsAt: now + remainingMs }
}

// Ignore damaged optional state rather than jeopardizing older workouts or backups.
export function isValidTimer(timer: ExerciseTimerState | undefined): timer is ExerciseTimerState {
  return !!timer && validDuration(timer.duration) && Number.isFinite(timer.remainingMs) && timer.remainingMs >= 0 &&
    timer.remainingMs <= timer.duration * 1000 && (timer.endsAt == null || Number.isFinite(timer.endsAt))
}
