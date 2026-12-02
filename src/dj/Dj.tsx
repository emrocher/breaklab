import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { BookOpen, ChevronDown, ChevronUp, Circle, Eye, Play, Power, Shuffle, SkipForward, Square, Upload, X } from 'lucide-react'
import { Bibliotheque } from '../ui/Bibliotheque'
import { Scanner } from '../ui/Scanner'
import { sourceMeta } from '../audio/sources'
import { BEATFX, dj, type Deck } from './mixer'
import { Guide } from './Guide'
import { addToQueue, queue } from './queue'
import { Scene } from './scene'

function Wave({ d, color }: { d: Deck; color: string }) {
  const r = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = r.current!, x = c.getContext('2d')!; let id = 0
    const fit = () => { c.width = c.clientWidth; c.height = c.clientHeight }; fit(); addEventListener('resize', fit)
    const draw = () => {
      id = requestAnimationFrame(draw); const W = c.width, H = c.height, mid = W / 2, span = 7, pxs = W / span; x.clearRect(0, 0, W, H)
      if (d.hi) {
        x.fillStyle = color; for (let i = 0; i < W; i += 2) { const t = d.pos + (i - mid) / pxs; if (t < 0 || t >= d.dur) continue; const v = d.hi[Math.floor(t * 150)] ?? 0, h = Math.max(1, v * (H - 6)); x.fillRect(i, (H - h) / 2, 1.5, h) }
        if (d.bpm) { const sp = 60 / d.bpm; let t = d.beat0 + Math.ceil((d.pos - mid / pxs - d.beat0) / sp) * sp; while (t < d.pos + mid / pxs) { const n = Math.round((t - d.beat0) / sp), px = mid + (t - d.pos) * pxs; x.fillStyle = n % 4 === 0 ? '#ffffffcc' : '#ffffff40'; x.fillRect(px, 0, n % 4 === 0 ? 2 : 1, H); t += sp } }
        if (d.loop) { x.fillStyle = '#ffd40038'; const a = mid + (d.loop[0] - d.pos) * pxs; x.fillRect(a, 0, (d.loop[1] - d.loop[0]) * pxs, H) }
        d.hot.forEach((h, i) => { if (h !== null) { const px = mid + (h - d.pos) * pxs; x.fillStyle = '#19e3ff'; x.fillRect(px - 1, 0, 3, H); x.font = '600 11px monospace'; x.fillText(String(i + 1), px + 4, 12) } })
      }
      x.fillStyle = '#fff'; x.fillRect(mid - 1, 0, 2, H)
    }
    draw(); return () => { cancelAnimationFrame(id); removeEventListener('resize', fit) }
  }, [d, color])
  return <canvas ref={r} className="djWave" />
}

export function Dj() {
  if (import.meta.env.DEV) Object.assign(window, { __dj: dj })
  const cv = useRef<HTMLCanvasElement>(null), scene = useRef<Scene | null>(null), fileR = useRef<HTMLInputElement>(null)
  const [decks, setDecks] = useState<[Deck, Deck] | null>(null), [hover, setHover] = useState(''), [view, setView] = useState(0), [, tick] = useState(0), [files, setFiles] = useState<File[] | null>(null), [names, setNames] = useState<Record<string, string>>({}), [tab, setTab] = useState<'file' | 'sons'>('sons'), [guide, setGuide] = useState(false)
  const q = useSyncExternalStore(queue.subscribe, queue.get)
  useEffect(() => { void dj.init().then(setDecks); const i = setInterval(() => tick((x) => x + 1), 400); return () => { clearInterval(i); dj.stopAll() } }, [])
  useEffect(() => { if (!decks) return; const s = new Scene(cv.current!, decks); s.onHover = setHover; scene.current = s; if (import.meta.env.DEV) Object.assign(window, { __scene: s }); return () => s.dispose() }, [decks])
  useEffect(() => { q.forEach((x) => { if (!names[x.src]) void sourceMeta(x.src).then((m) => setNames((n) => ({ ...n, [x.src]: m.nom }))) }) }, [q, names])

  const charger = (i: 0 | 1, src: string) => { if (decks) void decks[i].load(src).then(() => tick((x) => x + 1)) }
  const idle = () => (decks![0].playing ? 1 : 0) as 0 | 1
  const suivant = async () => { if (!decks || !q.length) return; const i = idle(); await decks[i].load(q[0].src); queue.set(q.slice(1)); dj.xf = i === 0 ? Math.min(dj.xf, -1) : dj.xf; dj.apply(); tick((x) => x + 1); return i }
  const transition = async () => {
    if (!decks) return; const i = idle(), from = decks[i ? 0 : 1], to = decks[i]
    if (!to.buf || !from.playing) { const j = await suivant(); if (j === undefined) return; if (!decks[j ? 0 : 1].playing) { dj.xf = j ? 1 : -1; dj.apply(); decks[j].setPlay(true); return } }
    else if (q.length && !to.playing && to.pos > 1) await suivant()
    dj.transition(decks[idle() ? 0 : 1], decks[decks[0].playing ? 1 : 0], dj.bars, () => tick((x) => x + 1))
  }
  useEffect(() => { if (!decks) return; const i = setInterval(() => { if (!dj.auto || dj.transiting) return; const p = decks.find((d) => d.playing); if (!p) return; const need = dj.bars * 4 * 60 / (p.curBpm ?? 170) + 3; if (p.dur - p.pos < need * p.rate && q.length) void transition() }, 500); return () => clearInterval(i) })
  const mv = (i: number, d: number) => { const a = q.slice(), j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; queue.set(a) }
  const info = (d: Deck) => d.nom ? `${d.nom}` : 'Platine vide'
  const fxtxt = decks && dj.rec ? `${Math.floor((performance.now() - dj.recT) / 60000)}:${String(Math.floor((performance.now() - dj.recT) / 1000) % 60).padStart(2, '0')}` : 'Enregistrer'
  return (
    <div className="dj">
      <div className="djW">{decks?.map((d, i) => <div key={i} className={`djWr ${i ? 'b' : 'a'}`}><span>{i ? 'B' : 'A'}</span><b title={info(d)}>{info(d)}</b><Wave d={d} color={i ? '#ff2bd6' : '#19e3ff'} /></div>)}</div>
      <div className="djC"><canvas ref={cv} /><div className="djHud"><button className="tbtn gBtn" onClick={() => setGuide((g) => !g)} aria-expanded={guide}><BookOpen size={15} /> Guide</button><span className="hov">{hover || 'Tout se joue directement sur la platine : glisse les boutons, clique les pads.'}</span><button className="tbtn" onClick={() => { const v = view ? 0 : 1; setView(v); scene.current?.setView(v) }}><Eye size={14} /> {view ? 'Vue du dessus' : 'Vue DJ'}</button><button className={`tbtn rec ${dj.rec ? 'on' : ''}`} onClick={() => { dj.toggleRec(); tick((x) => x + 1) }} aria-pressed={dj.rec}>{dj.rec ? <Square size={13} fill="currentColor" /> : <Circle size={13} fill="currentColor" />} {fxtxt}</button></div></div>
      <div className="fxBar" role="group" aria-label="Choix de l'effet">
        <button className={`tbtn fxOn ${dj.fxOn ? 'on' : ''}`} onClick={() => { dj.fxOn = !dj.fxOn; dj.fx(); tick((x) => x + 1) }} aria-pressed={dj.fxOn}><Power size={14} /> Effet</button>
        {(['A', 'B', 'A+B'] as const).map((t, i) => <button key={t} className={`fxT ${dj.fxTo === i ? 'on' : ''}`} onClick={() => { dj.fxTo = i; dj.fx(); tick((x) => x + 1) }} aria-pressed={dj.fxTo === i}>{t}</button>)}
        <i className="sep" />
        <div className="fxL">{BEATFX.map(([t, n], i) => <button key={t} className={dj.fxType === i ? 'on' : ''} onClick={() => { dj.fxType = i; dj.fx(); tick((x) => x + 1) }} aria-pressed={dj.fxType === i}>{n}</button>)}</div>
      </div>
      <div className="djB">
        <section className="djL">
          <div className="tabs"><button className={tab === 'sons' ? 'on' : ''} onClick={() => setTab('sons')}>Sons</button><button className={tab === 'file' ? 'on' : ''} onClick={() => setTab('file')}>Set ({q.length})</button><button className="tbtn imp" onClick={() => fileR.current?.click()}><Upload size={14} /> Importer</button></div>
          <input ref={fileR} type="file" accept="audio/*" multiple hidden onChange={(e) => { if (e.target.files?.length) setFiles([...e.target.files]); e.target.value = '' }} />
          {tab === 'sons' ? <div className="djLib"><Bibliotheque compact actions={(s) => <><button className="load a" onClick={() => charger(0, s)} aria-label="Charger sur A">A</button><button className="load b" onClick={() => charger(1, s)} aria-label="Charger sur B">B</button><button className="load" onClick={() => addToQueue(s)} aria-label="Ajouter au set">+Set</button></>} /></div>
            : <ol className="queue">{q.map((x, i) => <li key={x.key}><i>{i + 1}</i><span className="nom">{names[x.src] ?? '…'}</span><button className="ico tiny" onClick={() => mv(i, -1)} aria-label="Monter"><ChevronUp size={13} /></button><button className="ico tiny" onClick={() => mv(i, 1)} aria-label="Descendre"><ChevronDown size={13} /></button><button className="ico tiny" onClick={() => queue.set(q.filter((y) => y.key !== x.key))} aria-label="Retirer"><X size={13} /></button></li>)}{!q.length && <li className="vide">Ajoute des sons dans l’ordre de ton set avec +Set.</li>}</ol>}
        </section>
        <section className="djS">
          <h3>Enchaînement</h3>
          <button className="cta" disabled={!decks} onClick={() => void transition()}><Shuffle size={15} /> {dj.transiting ? 'Transition…' : 'Transition auto'}</button>
          <button className="cta alt" disabled={!q.length} onClick={() => void suivant()}><SkipForward size={15} /> Charger le suivant</button>
          <label className="sel">Durée<select value={dj.bars} onChange={(e) => { dj.bars = +e.target.value; tick((x) => x + 1) }}>{[4, 8, 16, 32].map((b) => <option key={b} value={b}>{b} mesures</option>)}</select></label>
          <button className={`tbtn ${dj.auto ? 'on' : ''}`} onClick={() => { dj.auto = !dj.auto; tick((x) => x + 1) }} aria-pressed={dj.auto}><Play size={14} /> Set automatique</button>
        </section>
      </div>
      {guide && <Guide onClose={() => setGuide(false)} onDemo={() => { charger(0, 'loop:br-deuxpas'); charger(1, 'loop:br-roller') }} />}
      {files && <Scanner action="Ajouter au set" files={files} onClose={() => setFiles(null)} onDone={(s) => { addToQueue(`my:${s.id}`); setTab('file') }} />}
    </div>
  )
}
