import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Dices, Search } from 'lucide-react'
import { CATS, SHOTS, sansAccent, sonHasard } from '../audio/oneshots'

/** Choix d'un son avec recherche, à la place d'une longue liste déroulante. */
export function SonPicker({ value, onChange, label }: { value: string; onChange: (id: string) => void; label: string }) {
  const [box, setBox] = useState<{ x: number; y: number; up: boolean } | null>(null), [q, setQ] = useState(''), btn = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null)
  const cur = SHOTS.find((s) => s.id === value), cat = CATS.find(([k]) => k === cur?.cat)
  const groupes = useMemo(() => { const w = sansAccent(q).split(/\s+/).filter(Boolean); return CATS.map(([k, n]) => [n, SHOTS.filter((s) => s.cat === k && w.every((m) => sansAccent(`${s.nom} ${n}`).includes(m)))] as const).filter(([, l]) => l.length) }, [q])
  useEffect(() => {
    if (!box) return; const out = (e: PointerEvent) => { if (!pop.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setBox(null) }, esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setBox(null) }
    addEventListener('pointerdown', out); addEventListener('keydown', esc); return () => { removeEventListener('pointerdown', out); removeEventListener('keydown', esc) }
  }, [box])
  useEffect(() => { if (box) pop.current?.querySelector('.on')?.scrollIntoView({ block: 'center' }) }, [box])
  const open = () => { if (box) { setBox(null); return } const r = btn.current!.getBoundingClientRect(), up = r.bottom + 380 > innerHeight && r.top > 380; setQ(''); setBox({ x: Math.min(r.left, innerWidth - 332), y: up ? r.top - 6 : r.bottom + 6, up }) }
  const pick = (id: string) => { onChange(id); setBox(null) }
  return <>
    <button ref={btn} className="pick" onClick={open} aria-label={label} aria-expanded={!!box} title={cur?.nom}><span>{cur?.nom ?? value}</span></button>
    {box && createPortal(
      <div ref={pop} className="pop" style={{ left: box.x, top: box.up ? undefined : box.y, bottom: box.up ? innerHeight - box.y : undefined }}>
        <div className="popS"><Search size={15} /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && groupes[0]) pick(groupes[0][1][0].id) }} placeholder="Chercher un son…" aria-label="Chercher un son" /></div>
        {cur && <button className="popD" onClick={() => onChange(sonHasard(value))}><Dices size={15} /> Au hasard dans {cat?.[1] ?? 'cette catégorie'}</button>}
        <div className="popL">{groupes.map(([n, l]) => <section key={n}><h4>{n}</h4>{l.map((s) => <button key={s.id} className={s.id === value ? 'on' : ''} onClick={() => pick(s.id)}>{s.nom}</button>)}</section>)}{!groupes.length && <p className="muted">Aucun son trouvé.</p>}</div>
      </div>, document.body)}
  </>
}
