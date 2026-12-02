import { useEffect, useMemo, useState } from 'react'
import { Minus, Pause, Play, Plus, Search, X } from 'lucide-react'
import { CATS, SHOTS, sansAccent } from '../audio/oneshots'
import { LOOPS, keyFr, type Loop } from '../audio/loops'
import { getSource } from '../audio/sources'
import { preview, setPreviewRate, stopPreview } from '../audio/engine'
import { listSons, onSons, type Son } from '../store/db'
import { SonNom, SonSuppr } from './SonEdit'

type Onglet = 'break' | 'bass' | 'stab' | 'pad' | 'shot' | 'mes'
const ONGLETS: [Onglet, string][] = [['break', 'Breaks'], ['bass', 'Basses'], ['stab', 'Stabs'], ['pad', 'Nappes'], ['shot', 'Sons seuls'], ['mes', 'Mes sons']]
export const KEYS = [...new Set(LOOPS.map((l) => l.key).filter(Boolean) as string[])].sort()

/** Sons voisins sur la roue Camelot : même numéro, ou ±1. */
function compat(a: string | null, b: string | null) {
  if (!a || !b) return false; const n = (s: string) => +s.slice(0, -1), l = (s: string) => s.slice(-1)
  if (a === b) return true; if (n(a) === n(b)) return true
  const d = Math.abs(n(a) - n(b)); return l(a) === l(b) && (d === 1 || d === 11)
}

export function Bibliotheque({ compact, onAdd, addLabel = 'Ajouter', actions }: { compact?: boolean; onAdd?: (src: string) => void; addLabel?: string; actions?: (src: string) => React.ReactNode }) {
  const [tab, setTab] = useState<Onglet>('break')
  const [genre, setGenre] = useState('Tous')
  const [key, setKey] = useState('')
  const [compatOn, setCompat] = useState(false)
  const [cat, setCat] = useState('kick')
  const [bpm, setBpm] = useState<number | null>(null)
  const [cur, setCur] = useState<string | null>(null)
  const [mes, setMes] = useState<Son[]>([])
  const [q, setQ] = useState('')
  useEffect(() => { const up = () => { void listSons().then(setMes) }; up(); return onSons(up) }, [])
  useEffect(() => () => stopPreview(), [])

  const loops = useMemo(() => LOOPS.filter((l) => l.kind === tab && (genre === 'Tous' || l.genre === genre) && (!key || (compatOn ? compat(l.camelot, LOOPS.find((x) => x.key === key)?.camelot ?? null) : l.key === key))), [tab, genre, key, compatOn])

  const mots = useMemo(() => sansAccent(q).split(/\s+/).filter(Boolean), [q])
  const tient = (t: string) => { const n = sansAccent(t); return mots.every((m) => n.includes(m)) }
  const NK: Record<string, string> = { break: 'Break', bass: 'Basse', stab: 'Stab', pad: 'Nappe' }
  const trouves = useMemo(() => mots.length ? { l: LOOPS.filter((x) => tient(`${x.nom} ${x.genre} ${NK[x.kind]} ${x.key ?? ''} ${x.bpm}`)).slice(0, 60), s: SHOTS.filter((x) => tient(`${x.nom} ${CATS.find(([k]) => k === x.cat)?.[1] ?? ''}`)).slice(0, 60), m: mes.filter((x) => tient(`${x.nom} ${x.kind}`)) } : null, [mots, mes])
  const ecoute = async (id: string, srcBpm: number | null, loop: boolean) => {
    if (cur === id) { stopPreview(); setCur(null); return }
    stopPreview(); setCur(id)
    try { const b = await getSource(id); preview(id, b, { loop, rate: bpm && srcBpm ? bpm / srcBpm : 1, onEnd: () => setCur((c) => (c === id ? null : c)) }) } catch { setCur(null) }
  }
  const changeBpm = (v: number | null) => { setBpm(v); const l = LOOPS.find((x) => `loop:${x.id}` === cur); if (l) setPreviewRate(v ? v / l.bpm : 1) }
  const ligne = (id: string, nom: string, info: React.ReactNode, srcBpm: number | null, loop: boolean, son?: Son) => (
    <li key={id} draggable={!!onAdd} onDragStart={(e) => { e.dataTransfer.setData('text/x-src', id); e.dataTransfer.effectAllowed = 'copy' }} className={cur === id ? 'on' : ''}>
      <button className="ico play" onClick={() => void ecoute(id, srcBpm, loop)} aria-label={`${cur === id ? 'Arrêter' : 'Écouter'} ${nom}`}>{cur === id ? <Pause size={15} /> : <Play size={15} />}</button>
      {son ? <SonNom s={son} /> : <span className="nom">{nom}</span>}{info}
      {son && <SonSuppr s={son} />}
      {onAdd && <button className="add" onClick={() => onAdd(id)} aria-label={`${addLabel} ${nom}`}><Plus size={15} />{!compact && addLabel}</button>}
      {actions?.(id)}
    </li>
  )
  const loopInfo = (l: Loop) => <><span className="chip g">{l.genre}</span><span className="num">{l.bpm}</span><span className="num k">{l.key ? `${l.key} · ${l.camelot}` : '—'}</span></>

  return (
    <div className={`lib ${compact ? 'compact' : ''}`}>
      <div className="libS"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher : kick, basse, techno, 174…" aria-label="Chercher un son" />{q && <button onClick={() => setQ('')} aria-label="Effacer la recherche"><X size={14} /></button>}</div>
      {!trouves && <>
      <div className="tabs" role="tablist">{ONGLETS.map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>)}</div>
      {tab === 'shot' ? <div className="filt">{CATS.map(([k, n]) => <button key={k} className={cat === k ? 'on' : ''} onClick={() => setCat(k)}>{n}</button>)}</div>
        : tab !== 'mes' && <div className="filt">
          {['Tous', 'Jungle', 'DnB', 'Dub', 'Techno', 'House'].map((g) => <button key={g} className={genre === g ? 'on' : ''} onClick={() => setGenre(g)}>{g}</button>)}
          {tab !== 'break' && <>
            <select value={key} onChange={(e) => setKey(e.target.value)} aria-label="Tonalité"><option value="">Toutes les keys</option>{KEYS.map((k) => <option key={k} value={k}>{keyFr(k)}</option>)}</select>
            {key && <button className={compatOn ? 'on' : ''} onClick={() => setCompat((c) => !c)} title="Affiche aussi les tonalités qui se mélangent bien">Compatibles</button>}
          </>}
        </div>}
      {tab !== 'shot' && <div className="bpmBar">
        <span>BPM d’écoute</span>
        <button className="ico" onClick={() => changeBpm((bpm ?? 170) - 1)} aria-label="Baisser le BPM"><Minus size={14} /></button>
        <input type="range" min={60} max={200} value={bpm ?? 170} onChange={(e) => changeBpm(+e.target.value)} aria-label="BPM d'écoute" />
        <button className="ico" onClick={() => changeBpm((bpm ?? 170) + 1)} aria-label="Augmenter le BPM"><Plus size={14} /></button>
        <b>{bpm ?? 'Origine'}</b>{bpm && <button className="lnk" onClick={() => changeBpm(null)}>Origine</button>}
      </div>}
      </>}
      {trouves ? <ul className="list">
        {trouves.l.map((l) => ligne(`loop:${l.id}`, l.nom, <><span className="chip">{NK[l.kind]}</span>{loopInfo(l)}</>, l.bpm, true))}
        {trouves.s.map((s) => ligne(`shot:${s.id}`, s.nom, <span className="chip">{CATS.find(([k]) => k === s.cat)?.[1]}</span>, null, false))}
        {trouves.m.map((s) => ligne(`my:${s.id}`, s.nom, <span className="chip g">Mes sons</span>, s.bpm, false, s))}
        {!trouves.l.length && !trouves.s.length && !trouves.m.length && <li className="vide">Aucun son trouvé.</li>}
      </ul> : <ul className="list">
        {tab === 'shot' && SHOTS.filter((s) => s.cat === cat).map((s) => ligne(`shot:${s.id}`, s.nom, <span className="chip">{s.origine}</span>, null, false))}
        {tab !== 'shot' && tab !== 'mes' && loops.map((l) => ligne(`loop:${l.id}`, l.nom, loopInfo(l), l.bpm, true))}
        {tab === 'mes' && mes.map((s) => ligne(`my:${s.id}`, s.nom, <><span className="chip g">{s.kind}</span><span className="num">{s.bpm}</span><span className="num k">{s.key ? `${s.key} · ${s.camelot}` : '—'}</span></>, s.bpm, false, s))}
        {tab === 'mes' && !mes.length && <li className="vide">Tes sons importés et enregistrés arriveront ici.</li>}
        {tab !== 'shot' && tab !== 'mes' && !loops.length && <li className="vide">Rien avec ces filtres.</li>}
      </ul>}
    </div>
  )
}
