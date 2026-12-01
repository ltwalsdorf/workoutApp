import { useState } from 'react'
import type { Exercise } from './logic'

/** Text field that suggests saved exercises as you type (native <datalist> is unreliable on Android). */
export default function ExerciseNameInput({ id, label, value, exercises, placeholder, onChange, onEnter, bad }: {
  id: string
  label: string
  value: string
  exercises: Exercise[]
  placeholder: string
  onChange: (name: string) => void
  onEnter?: () => void
  bad?: boolean
}) {
  const [focused, setFocused] = useState(false)
  const q = value.trim().toLowerCase()
  const matches = q
    ? exercises
        .filter(e => e.name.toLowerCase().includes(q) && e.name.toLowerCase() !== q)
        .sort((a, b) => Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q)))
        .slice(0, 6)
    : []

  return (
    <div className={`field suggest ${bad ? 'bad' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={value}
        autoComplete="off"
        placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={e => e.key === 'Enter' && onEnter?.()}
      />
      {focused && matches.length > 0 && (
        <ul className="suggestions" aria-label="Saved exercises">
          {matches.map(e => (
            <li key={e.id}>
              {/* preventDefault keeps focus in the input so the list doesn't close before the tap lands */}
              <button type="button" onPointerDown={ev => ev.preventDefault()} onClick={() => onChange(e.name)}>
                {e.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
