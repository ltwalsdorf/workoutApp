import { useState } from 'react'
import { go } from '../App'
import { parseBackup, type Data } from '../logic'
import { exportBackup, importBackup, useData } from '../store'

const summary = (d: Data) => {
  const t = d.templates.length
  const w = d.workouts.filter(w => w.finishedAt).length
  return `${t} template${t === 1 ? '' : 's'}, ${w} logged workout${w === 1 ? '' : 's'}`
}

export default function Backup() {
  const d = useData()
  const [pending, setPending] = useState<{ name: string; json: string; data: Data }>()
  const [error, setError] = useState('')
  const [done, setDone] = useState('')

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportBackup()], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `lift-backup-${new Date().toLocaleDateString('en-CA')}.json` // en-CA = local YYYY-MM-DD
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000) // revoking at once can cancel the download
    setDone('Backup downloaded. Check your Downloads folder.')
  }

  const pick = async (file: File | undefined) => {
    setError('')
    setDone('')
    setPending(undefined)
    if (!file) return
    const json = await file.text()
    try {
      setPending({ name: file.name, json, data: parseBackup(json) })
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const restore = () => {
    importBackup(pending!.json)
    setPending(undefined)
    setDone('Backup restored.')
  }

  return (
    <>
      <div className="appbar">
        <button className="iconbtn" aria-label="Back" onClick={() => history.back()}>←</button>
        <h1 className="small">Backup &amp; restore</h1>
      </div>

      <div className="card">
        <b>Save a backup</b>
        <p className="muted">Downloads all your templates, routine and workout history as one file ({summary(d)}).</p>
        <button className="pill" onClick={download}>Download backup</button>
      </div>

      <div className="card">
        <b>Restore from a backup</b>
        <p className="muted">Replaces everything in the app with the contents of a backup file.</p>
        <label className="pill tonal filepick">
          Choose backup file
          <input id="backup-file" type="file" accept=".json,application/json" onChange={e => { pick(e.target.files?.[0]); e.target.value = '' }} />
        </label>

        {error && <p className="error" role="alert">{error}</p>}

        {pending && (
          <div className="confirm" role="alert">
            <p><b>{pending.name}</b> has {summary(pending.data)}.</p>
            <p>Restoring replaces what's in the app now ({summary(d)}). Download a backup first if you might want it back.</p>
            <div className="actions">
              <button className="pill outline grow" onClick={() => setPending(undefined)}>Cancel</button>
              <button className="pill grow" onClick={restore}>Replace my data</button>
            </div>
          </div>
        )}
      </div>

      {done && <p className="ok" role="status">{done}</p>}

      {done === 'Backup restored.' && <button className="pill text" onClick={() => go('/templates')}>Go to templates</button>}
    </>
  )
}
