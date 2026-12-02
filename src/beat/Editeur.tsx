import { useRef } from 'react'
import { X } from 'lucide-react'
import { getShot } from '../audio/oneshots'
import { preview } from '../audio/engine'
import { VEL } from './engine'
import { beat, type Row } from './store'

const NOIRE = [1, 3, 6, 8, 10], KEYS = Array.from({ length: 25 }, (_, i) => 12 - i), H = 13
const noire = (s: number) => NOIRE.includes(((s % 12) + 12) % 12)
const wave = (v: number) => { const y = (1 - v) * 78 + 14, a = 5 + v * 9; return `M0 ${y} Q25 ${y - a} 50 ${y} T100 ${y}` }

/** Éditeur d'une ligne : touches de piano pour le ton, vagues pour la force de chaque coup. */
export function Editeur({ r, color, page, onClose, head }: { r: Row; color: string; page: number; onClose: () => void; head: React.RefObject<HTMLDivElement | null> }) {
  const patch = (f: (x: Row) => Row) => { const p = beat.get(); beat.set({ ...p, rows: p.rows.map((x) => (x.id === r.id ? f(x) : x)) }) }
  const joue = (semi: number, vol = 0.9) => { void getShot(r.src).then((b) => preview('note', b, { rate: Math.pow(2, (r.pitch + semi) / 12), vol })) }
  const roll = useRef<HTMLDivElement>(null), lane = useRef<HTMLDivElement>(null), down = useRef<{ s: number; semi: number; was: boolean; moved: boolean } | null>(null)
  const colAt = (e: React.PointerEvent) => { const c = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-col]'); return c ? +c.dataset.col! : null }
  const semiAt = (e: React.PointerEvent) => { const t = roll.current!.getBoundingClientRect(); return Math.max(-12, Math.min(12, 12 - Math.floor((e.clientY - t.top) / H))) }
  const pose = (s: number, semi: number) => patch((x) => { const steps = x.steps.slice(), notes = x.notes.slice(); if (!steps[s]) steps[s] = 1; notes[s] = semi; return { ...x, steps, notes } })
  const rollDn = (e: React.PointerEvent) => {
    const s = colAt(e); if (s === null) return; const semi = semiAt(e), cur = beat.get().rows.find((x) => x.id === r.id)!
    if (e.altKey || e.button === 2) { patch((x) => { const steps = x.steps.slice(); steps[s] = 0; return { ...x, steps } }); return }
    down.current = { s, semi, was: !!cur.steps[s] && cur.notes[s] === semi, moved: false }; pose(s, semi); joue(semi)
  }
  const rollMv = (e: React.PointerEvent) => { const d = down.current; if (!d) return; const s = colAt(e), semi = semiAt(e); if (s === null) return; if (s !== d.s || semi !== d.semi) { d.moved = true; d.s = s; d.semi = semi; pose(s, semi); joue(semi) } }
  const rollUp = () => { const d = down.current; down.current = null; if (d && d.was && !d.moved) patch((x) => { const steps = x.steps.slice(); steps[d.s] = 0; return { ...x, steps } }) }
  const wv = useRef<{ s: number; v: number } | null>(null)
  const setV = (e: React.PointerEvent) => { const s = colAt(e); if (s === null) return; const cur = beat.get().rows.find((x) => x.id === r.id)!; if (!cur.steps[s]) return; const t = lane.current!.getBoundingClientRect(), v = Math.max(0.05, Math.min(1, 1 - (e.clientY - t.top) / t.height)); wv.current = { s, v }; patch((x) => { const vels = x.vels.slice(); vels[s] = v; return { ...x, vels } }) }
  const cols = Array.from({ length: 16 }, (_, i) => page * 16 + i)
  return (
    <div className="edit" style={{ ['--c' as string]: color }}>
      <div className="editL">
        <header><b>Notes</b><label>Tout le son<input type="number" min={-24} max={24} value={r.pitch} onChange={(e) => patch((x) => ({ ...x, pitch: +e.target.value || 0 }))} aria-label="Hauteur de toute la ligne en demi-tons" /></label><button className="ico tiny" onClick={onClose} aria-label="Fermer l'éditeur"><X size={13} /></button></header>
        <div className="keys">{KEYS.map((s) => <button key={s} style={{ height: H }} className={`${noire(s) ? 'k' : ''} ${s === 0 ? 'z' : ''}`} onPointerDown={() => joue(s)} aria-label={`Écouter à ${s} demi-tons`}>{!noire(s) && <span>{s > 0 ? `+${s}` : s === 0 ? 'Origine' : s}</span>}</button>)}</div>
        <div className="waveLab"><b>Fort</b><small>Glisse vers le bas pour adoucir</small><b>Doux</b></div>
      </div>
      <div className="editR">
        <div className="editHd" />
        <div className="roll" ref={roll} style={{ height: H * 25 }} onPointerDown={rollDn} onPointerMove={rollMv} onPointerUp={rollUp} onContextMenu={(e) => e.preventDefault()}>
          <div className="rollL" aria-hidden>{KEYS.map((s) => <i key={s} style={{ height: H }} className={`${noire(s) ? 'k' : ''} ${s === 0 ? 'z' : ''}`} />)}</div>
          <div className="head edH" ref={head} aria-hidden />
          <div className="rollC">{cols.map((s, i) => <div key={s} data-col={s} className={i % 4 === 0 ? 'q' : ''}>{r.steps[s] > 0 && <em style={{ top: (12 - r.notes[s]) * H, height: H, opacity: 0.4 + 0.6 * (r.vels[s] ?? VEL[r.steps[s]]) }} />}</div>)}</div>
        </div>
        <div className="waves" ref={lane} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setV(e) }} onPointerMove={(e) => { if (e.buttons) setV(e) }} onPointerUp={() => { const w = wv.current; wv.current = null; if (w) { const x = beat.get().rows.find((y) => y.id === r.id)!; joue(x.notes[w.s], w.v) } }}>
          {cols.map((s) => { const v = r.steps[s] ? (r.vels[s] ?? VEL[r.steps[s]]) : 0, d = wave(v); return <div key={s} data-col={s} title={r.steps[s] ? `Force ${Math.round(v * 100)} %` : undefined}>{r.steps[s] > 0 && <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><path d={`${d} L100 100 L0 100 Z`} className="wf" /><path d={d} className="ws" /></svg>}</div> })}
        </div>
      </div>
    </div>
  )
}
