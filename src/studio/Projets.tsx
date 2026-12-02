import { useEffect, useMemo, useState } from 'react'
import { Check, CopyPlus, FolderOpen, Pencil, Search, Trash2 } from 'lucide-react'
import { sansAccent } from '../audio/oneshots'
import { delProjet, listProjets, onSons, putProjet, uid, type Projet } from '../store/db'
import { studio, type Project } from './project'

function Ligne({ x, tous, ouvert, onOpen }: { x: Projet; tous: Projet[]; ouvert: boolean; onOpen: (x: Projet) => void }) {
  const [edit, setEdit] = useState(false), [v, setV] = useState(x.nom), [sur, setSur] = useState(false), d = x.data as Project
  useEffect(() => { if (!sur) return; const t = setTimeout(() => setSur(false), 3500); return () => clearTimeout(t) }, [sur])
  const ok = () => { setEdit(false); const n = v.trim(); if (!n || n === x.nom) { setV(x.nom); return } void putProjet({ ...x, nom: n, data: { ...d, nom: n } }); if (studio.get().id === x.id) studio.live({ ...studio.get(), nom: n }) }
  const copie = () => { const noms = new Set(tous.map((p) => p.nom)); let n = `${x.nom} (copie)`, i = 2; while (noms.has(n)) n = `${x.nom} (copie ${i++})`; const id = uid(); void putProjet({ id, nom: n, data: { ...d, id, nom: n }, updated: Date.now() }) }
  const pistes = d.tracks.filter((t) => d.clips.some((c) => c.track === t.id)).length
  return (
    <li className={ouvert ? 'cur' : ''}>
      <div className="pjN">
        {edit ? <input autoFocus value={v} aria-label="Nouveau nom du projet" onChange={(e) => setV(e.target.value)} onBlur={ok} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') ok(); if (e.key === 'Escape') { setV(x.nom); setEdit(false) } }} /> : <b title={x.nom}>{x.nom}</b>}
        <small>{pistes} {pistes > 1 ? 'pistes' : 'piste'} · {d.clips.length} {d.clips.length > 1 ? 'sons' : 'son'} · {d.bpm} BPM · {new Date(x.updated).toLocaleDateString('fr-FR')}</small>
      </div>
      {ouvert ? <em>Ouvert</em> : <button className="tbtn" onClick={() => onOpen(x)}><FolderOpen size={14} /> Ouvrir</button>}
      <button className="ico" onClick={() => { setV(x.nom); setEdit(true) }} aria-label={`Renommer ${x.nom}`} title="Renommer"><Pencil size={14} /></button>
      <button className="ico" onClick={copie} aria-label={`Dupliquer ${x.nom}`} title="Dupliquer"><CopyPlus size={14} /></button>
      <button className={`pjDel ${sur ? 'sur' : ''}`} onClick={() => { if (sur) void delProjet(x.id); else setSur(true) }} aria-label={sur ? `Confirmer la suppression de ${x.nom}` : `Supprimer ${x.nom}`} title="Supprimer">{sur ? <><Check size={14} /> Confirmer</> : <Trash2 size={14} />}</button>
    </li>
  )
}

/** Tous les projets gardés : ouvrir, renommer, dupliquer, supprimer. */
export function ListeProjets({ onOpen, ouvertId }: { onOpen: (x: Projet) => void; ouvertId?: string }) {
  const [l, setL] = useState<Projet[] | null>(null), [q, setQ] = useState('')
  useEffect(() => { const u = () => { void listProjets().then(setL) }; u(); return onSons(u) }, [])
  const vus = useMemo(() => { const w = sansAccent(q).split(/\s+/).filter(Boolean); return (l ?? []).filter((x) => w.every((m) => sansAccent(x.nom).includes(m))) }, [l, q])
  if (!l) return null
  return <div className="projL">
    {l.length > 4 && <div className="libS"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un projet…" aria-label="Chercher un projet" /></div>}
    <ul>{vus.map((x) => <Ligne key={x.id} x={x} tous={l} ouvert={x.id === ouvertId} onOpen={onOpen} />)}{!l.length && <li className="vide">Aucun projet gardé pour l’instant.</li>}{!!l.length && !vus.length && <li className="vide">Aucun projet trouvé.</li>}</ul>
  </div>
}
