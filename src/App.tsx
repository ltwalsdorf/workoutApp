import { useSyncExternalStore } from 'react'
import Templates from './screens/Templates'
import TemplateEdit from './screens/TemplateEdit'
import Backup from './screens/Backup'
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
  else screen = <Soon title={tabs.find(t => t.path === `/${section ?? ''}`)?.label ?? 'Lift'} />

  return (
    <>
      <main>{screen}</main>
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
