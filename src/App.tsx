import { lazy, Suspense, useEffect, useState } from 'react'
import { Home, type Page } from './Home'
import { Bibliotheque } from './ui/Bibliotheque'
import { Beat } from './beat/Beat'
import { Studio } from './studio/Studio'
import { Mes } from './mes/Mes'

const NAV: [Page, string][] = [['sons', 'Sons'], ['beat', 'Beat Maker'], ['studio', 'Studio'], ['dj', 'DJ Set 3D'], ['pads', 'Pads'], ['mes', 'Mes sons']]
const pageOf = (): Page => (location.hash.slice(1) as Page) || 'home'

const Pads = lazy(() => import('./pads/Pads').then((m) => ({ default: m.Pads })))
const Dj = lazy(() => import('./dj/Dj').then((m) => ({ default: m.Dj })))

export default function App() {
  const [page, setPage] = useState<Page>(pageOf)
  useEffect(() => { const f = () => setPage(pageOf()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'f' || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).matches('input,select,textarea')) return
      const d = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void }, el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void }
      if (document.fullscreenElement || d.webkitFullscreenElement) { if (document.exitFullscreen) void document.exitFullscreen(); else d.webkitExitFullscreen?.() } else if (el.requestFullscreen) void el.requestFullscreen(); else el.webkitRequestFullscreen?.()
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [])
  const go = (p: Page) => { location.hash = p === 'home' ? '' : p; setPage(p) }
  return (
    <div className={`app p-${page}`}>
      <header className="top">
        <button className="logo" onClick={() => go('home')} aria-label="Accueil">BREAKLAB</button>
        <nav>{NAV.map(([p, n]) => <button key={p} className={page === p ? 'on' : ''} aria-current={page === p ? 'page' : undefined} onClick={() => go(p)}>{n}</button>)}</nav>
      </header>
      <main>
        <Suspense fallback={<p className="wait">Chargement…</p>}>
          {page === 'home' && <Home go={go} />}
          {page === 'sons' && <div className="page"><h1 className="ttl">Les <em>sons</em></h1><p className="muted intro">{`Tous gratuits. Écoute, change le BPM, cherche par key.`}</p><Bibliotheque /></div>}
          {page === 'beat' && <Beat go={go} />}
          {page === 'studio' && <Studio go={go} />}
          {page === 'mes' && <Mes go={go} />}
          {page === 'dj' && <Dj />}
          {page === 'pads' && <Pads />}
        </Suspense>
      </main>
    </div>
  )
}
