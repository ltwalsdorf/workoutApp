import { useSyncExternalStore } from 'react'
import Templates from './screens/Templates'
import TemplateEdit from './screens/TemplateEdit'
import Backup from './screens/Backup'
import Workout from './screens/Workout'
import Home from './screens/Home'
import Routines, { RoutineEdit } from './screens/Routine'
import { inProgress } from './logic'
import { useData } from './store'
import './styles.css'

const useHashPath = () =>
  useSyncExternalStore(
    cb => (addEventListener('hashchange', cb), () => removeEventListener('hashchange', cb)),
    () => location.hash.slice(1) || '/',
  )

export const go = (path: string) => (location.hash = path)

const tabs = [
  { path: '/', label: 'Home', icon: '⌂' },
  { path: '/templates', label: 'Templates', icon: '☰' },
  { path: '/routine', label: 'Routine', icon: '↻' },
  { path: '/history', label: 'History', icon: '◷' },
]

export default function App() {
  const path = useHashPath()
  const [, section, id] = path.split('/')

  let screen
  if (section === 'templates' && id) screen = <TemplateEdit key={id} id={id} />
  else if (section === 'templates') screen = <Templates />
  else if (section === 'backup') screen = <Backup />
  else if (section === 'workout') screen = <Workout />
  else if (!section) screen = <Home />
  else if (section === 'routine' && id) screen = <RoutineEdit key={id} id={id} />
  else if (section === 'routine') screen = <Routines />
  else screen = <Soon title={tabs.find(t => t.path === `/${section ?? ''}`)?.label ?? 'Lift'} />

  return (
    <>
      <main>
        {section !== 'workout' && <ResumeBanner />}
        {screen}
      </main>
      <nav className="bottom">
        {tabs.map(t => (
          <a key={t.path} href={`#${t.path}`} className={`/${section ?? ''}` === t.path ? 'on' : ''}>
            <i aria-hidden="true">{t.icon}</i>
            {t.label}
          </a>
        ))}
      </nav>
    </>
  )
}

function ResumeBanner() {
  const w = inProgress(useData())
  if (!w) return null
  const done = w.exercises.filter(e => e.done).length
  return (
    <a className="resume" href="#/workout">
      <span><b>{w.name}</b> in progress · {done}/{w.exercises.length} done</span>
      <span className="pill">Resume</span>
    </a>
  )
}

// Placeholder until the screen is built.
function Soon({ title }: { title: string }) {
  return (
    <>
      <div className="appbar"><h1>{title}</h1></div>
      <p className="empty">Coming soon.</p>
      <a className="pill text" href="#/backup" style={{ alignSelf: 'center' }}>Backup &amp; restore</a>
    </>
  )
}
