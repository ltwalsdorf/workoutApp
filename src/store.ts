import { useSyncExternalStore } from 'react'
import { emptyData, parseBackup, type Data } from './logic'

const KEY = 'lift-data'

function load(): Data {
  const raw = localStorage.getItem(KEY)
  if (!raw) return emptyData()
  try {
    return parseBackup(raw)
  } catch {
    // Never overwrite data we can't read: keep a copy, then start fresh.
    localStorage.setItem(`${KEY}-unreadable-${Date.now()}`, raw)
    return emptyData()
  }
}

let data = load()
const listeners = new Set<() => void>()

/** Change data through a draft copy; saved to the phone on every change. */
export function update(change: (draft: Data) => void) {
  const draft = structuredClone(data)
  change(draft) // if this throws, nothing is saved
  replace(draft)
}

function replace(next: Data) {
  localStorage.setItem(KEY, JSON.stringify(next))
  data = next
  listeners.forEach(l => l())
}

export function useData(): Data {
  return useSyncExternalStore(
    l => (listeners.add(l), () => listeners.delete(l)),
    () => data,
  )
}

export const exportBackup = () => JSON.stringify(data, null, 1)

export function importBackup(json: string) {
  replace(parseBackup(json))
}
