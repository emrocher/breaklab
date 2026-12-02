import { useEffect, useState } from 'react'
import { Disc3, Download, FolderOpen, Pause, Pencil, Play, Rows3 } from 'lucide-react'
import { preview, stopPreview } from '../audio/engine'
import { getSource } from '../audio/sources'
import { listProjets, listSons, onSons, type Projet, type Son } from '../store/db'
import { SonNom, SonSuppr } from '../ui/SonEdit'
import { addClip, ouvrirProjet, type Project } from '../studio/project'
import { ListeProjets } from '../studio/Projets'
import { beat, type Pattern } from '../beat/store'
import { addToQueue } from '../dj/queue'
import { keyFr } from '../audio/loops'
import type { Page } from '../Home'

const TYPE: Record<Son['kind'], string> = { import: 'Importé', beat: 'Beat', mix: 'Morceau', set: 'DJ set' }
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export function Mes({ go }: { go: (p: Page) => void }) {
  const [sons, setSons] = useState<Son[]>([]), [proj, setProj] = useState<Projet[]>([]), [cur, setCur] = useState<string | null>(null)
  useEffect(() => { const u = () => { void listSons().then(setSons); void listProjets().then(setProj) }; u(); return onSons(u) }, [])
  useEffect(() => () => stopPreview(), [])
  const play = async (s: Son) => { if (cur === s.id) { stopPreview(); setCur(null); return } stopPreview(); setCur(s.id); preview(s.id, await getSource(`my:${s.id}`), { onEnd: () => setCur((c) => (c === s.id ? null : c)) }) }
  const dl = (s: Son) => { const a = document.createElement('a'); a.href = URL.createObjectURL(s.blob); a.download = s.nom + (s.blob.type.includes('wav') ? '.wav' : s.blob.type.includes('mp4') ? '.m4a' : s.blob.type.includes('webm') ? '.webm' : '.mp3'); a.click() }
  return (
    <div className="page">
      <h1 className="ttl">Mes <em>sons</em></h1>
      <p className="muted intro">Tout reste gardé dans ce navigateur, sur cet appareil.</p>
      <ul className="list big">
        {sons.map((s) => <li key={s.id} className={cur === s.id ? 'on' : ''}>
          <button className="ico play" onClick={() => void play(s)} aria-label={cur === s.id ? 'Arrêter' : 'Écouter'}>{cur === s.id ? <Pause size={15} /> : <Play size={15} />}</button>
          <SonNom s={s} /><span className="chip g">{TYPE[s.kind]}</span><span className="num">{fmt(s.dur)}</span><span className="num">{s.bpm}</span><span className="num k" title={keyFr(s.key)}>{s.key ? `${s.key} · ${s.camelot}` : '—'}</span>
          <span className="acts">
            {s.kind === 'beat' && <button className="tbtn" onClick={() => { beat.set(s.pattern as Pattern); go('beat') }}><Pencil size={14} /> Rouvrir</button>}
            {s.projet && proj.some((x) => x.id === s.projet) && <button className="tbtn rouv" onClick={() => { void ouvrirProjet(proj.find((x) => x.id === s.projet)!.data as Project).then(() => go('studio')) }} title="Rouvre le projet avec toutes ses pistes"><FolderOpen size={14} /> Rouvrir les pistes</button>}
            <button className="tbtn" onClick={() => { void addClip(`my:${s.id}`).then(() => go('studio')) }} title="Ajoute ce son en un seul bloc dans le Studio"><Rows3 size={14} /> Studio</button>
            <button className="tbtn" onClick={() => { addToQueue(`my:${s.id}`); go('dj') }}><Disc3 size={14} /> DJ</button>
            <button className="ico" onClick={() => dl(s)} aria-label={`Télécharger ${s.nom}`} title="Télécharger"><Download size={14} /></button><SonSuppr s={s} />
          </span></li>)}
        {!sons.length && <li className="vide">Rien pour l’instant. Importe un morceau dans le Studio ou enregistre un beat.</li>}
      </ul>
      <h2 className="ttl mid">Projets du <em>Studio</em></h2>
      <div className="mesProj"><ListeProjets onOpen={(x) => { void ouvrirProjet(x.data as Project).then(() => go('studio')) }} /></div>
    </div>
  )
}
