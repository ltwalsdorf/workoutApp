import { useEffect, useState, useRef } from 'react'
import { formatTime, parseTime } from './logic'
import { isValidTimer, readyTimer, timerRemaining, toggleTimer, validDuration, type ExerciseTimerState } from './timerLogic'

export default function ExerciseTimer({ name, defaultDuration, saved, onChange }: {
  name: string; defaultDuration: number; saved: ExerciseTimerState | undefined
  onChange: (timer: ExerciseTimerState) => void
}) {
  const timer = isValidTimer(saved) ? saved : readyTimer(defaultDuration)
  const [now, setNow] = useState(Date.now)
  const remaining = timerRemaining(timer, now)
  const running = timer.endsAt != null && remaining > 0
  const done = remaining === 0
  const ready = !running && remaining === timer.duration * 1000
  const [draft, setDraft] = useState<string | null>(null)
  const alerted = useRef<number | undefined>(undefined)

  // Use a wall-clock deadline, not interval ticks, so returning from a locked
  // or backgrounded phone shows the correct remaining time.
  useEffect(() => {
    if (timer.endsAt == null || done) return
    const tick = () => setNow(Date.now())
    tick()
    const id = window.setInterval(tick, 200)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [timer.endsAt, done])

  useEffect(() => {
    if (!done || timer.endsAt == null || alerted.current === timer.endsAt) return
    alerted.current = timer.endsAt
    // A deadline that elapsed before the card was mounted needn't buzz on reopen.
    if (Date.now() - timer.endsAt < 1500 && document.visibilityState === 'visible') navigator.vibrate?.([150, 100, 150])
  }, [done, timer.endsAt])

  const change = (next: ExerciseTimerState) => {
    setNow(Date.now())
    onChange(next)
  }
  const commitDuration = () => {
    if (draft == null) return
    const seconds = parseTime(draft)
    if (validDuration(seconds)) change(readyTimer(seconds))
    setDraft(null)
  }
  const startPause = () => {
    const seconds = draft == null ? undefined : parseTime(draft)
    const current = draft != null && validDuration(seconds) ? readyTimer(seconds) : timer
    setDraft(null)
    change(toggleTimer(current, Date.now()))
  }
  const status = done ? 'Time complete!' : running ? 'Timer running' : ready ? 'Ready · tap time to edit' : 'Paused'

  return (
    <div className={`exercise-timer${done ? ' complete' : ''}`} role="group" aria-label={`${name} timer`}>
      <div className="timer-controls">
        {ready ? (
          <input className="timer-clock" aria-label={`${name} timer duration`} inputMode="text" value={draft ?? formatTime(timer.duration)}
            onFocus={e => { setDraft(formatTime(timer.duration)); e.currentTarget.select() }}
            onBlur={commitDuration} onChange={e => setDraft(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
        ) : (
          <span className="timer-clock" role="timer" aria-label={`${name} time remaining`}>{formatTime(Math.ceil(remaining / 1000))}</span>
        )}
        <button className="pill timer-start" onClick={startPause}>{running ? 'Ⅱ Pause' : done ? '▶ Restart' : ready ? '▶ Start' : '▶ Resume'}</button>
        <button className="pill outline timer-reset" onClick={() => { setDraft(null); change(readyTimer(timer.duration)) }}>Reset</button>
      </div>
      <div className="timer-track" aria-hidden="true"><i style={{ width: `${remaining / (timer.duration * 1000) * 100}%` }} /></div>
      <span className="timer-status" role="status">{status}</span>
    </div>
  )
}
