import { useEffect, useState } from 'react'
import { Check, Pencil, Trash2 } from 'lucide-react'
import { delSon, putSon, type Son } from '../store/db'
import { studio } from '../studio/project'
import { queue } from '../dj/queue'

/** Nom d'un son, modifiable sur place. */
export function SonNom({ s }: { s: Son }) {
  const [edit, setEdit] = useState(false), [v, setV] = useState(s.nom)
  const ok = () => { setEdit(false); const n = v.trim(); if (!n || n === s.nom) { setV(s.nom); return } void putSon({ ...s, nom: n }); const q = studio.get(), src = `my:${s.id}`; if (q.clips.some((c) => c.src === src)) studio.live({ ...q, clips: q.clips.map((c) => (c.src === src ? { ...c, nom: n } : c)) }) }
  if (edit) return <input className="renom" autoFocus value={v} onChange={(e) => setV(e.target.value)} onBlur={ok} onKeyDown={(e) => { if (e.key === 'Enter') ok(); if (e.key === 'Escape') { setV(s.nom); setEdit(false) } e.stopPropagation() }} aria-label="Nouveau nom" />
  return <span className="nomEd"><span className="nom">{s.nom}</span><button onClick={() => { setV(s.nom); setEdit(true) }} aria-label={`Renommer ${s.nom}`}><Pencil size={13} /><em>Renommer</em></button></span>
}

/** Suppression en deux clics, qui retire aussi le son du Studio et du set. */
export function SonSuppr({ s }: { s: Son }) {
  const [sur, setSur] = useState(false)
  useEffect(() => { if (!sur) return; const t = setTimeout(() => setSur(false), 3500); return () => clearTimeout(t) }, [sur])
  const go = () => { if (!sur) { setSur(true); return } const src = `my:${s.id}`, q = studio.get(); if (q.clips.some((c) => c.src === src)) studio.commit({ ...q, clips: q.clips.filter((c) => c.src !== src) }); queue.set(queue.get().filter((x) => x.src !== src)); void delSon(s.id) }
  return <button className={`suppr ${sur ? 'sur' : ''}`} onClick={go} aria-label={sur ? `Confirmer la suppression de ${s.nom}` : `Supprimer ${s.nom}`}>{sur ? <Check size={14} /> : <Trash2 size={14} />}<em>{sur ? 'Confirmer' : 'Supprimer'}</em></button>
}
