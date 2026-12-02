import { memo, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Copy, Dices, Eraser, Minus, Piano, Play, Plus, Save, Send, Square, Trash2 } from 'lucide-react'
import { SHOTS, getShot, sonHasard } from '../audio/oneshots'
import { preview, toWav } from '../audio/engine'
import { scan } from '../audio/scan'
import { FxRack } from '../ui/FxRack'
import { SonPicker } from '../ui/SonPicker'
import { VolBar } from '../ui/VolBar'
import { Editeur } from './Editeur'
import { putSon, uid, type Son } from '../store/db'
import { addClip } from '../studio/project'
import { BeatPlayer, renderBeat, VEL } from './engine'
import { beat, GENRES, PRESETS, type Genre, type Pattern, type Row } from './store'
import type { Page } from '../Home'

const HUE = ['#39ff14', '#ff2bd6', '#c58bff', '#19e3ff', '#7ef0ff', '#ffd400', '#ff7a00', '#ff5d5d', '#a7ff3a', '#8a7bff', '#ff7ae0', '#f4f2ff']
const short = (id: string) => SHOTS.find((s) => s.id === id)?.nom ?? id

const Grid = memo(function Grid({ steps, notes, vels, page, color, row }: { steps: number[]; notes: number[]; vels: (number | null)[]; page: number; color: string; row: number }) {
  const cells = []
  for (let i = 0; i < 16; i++) { const n = page * 16 + i, v = steps[n], f = vels[n]; cells.push(<button key={i} data-r={row} data-s={n} className={`st l${v} ${i % 4 === 0 ? 'q' : ''}`} style={v ? { ['--c' as string]: color, opacity: f === null ? undefined : 0.35 + 0.65 * (f / Math.max(VEL[1], 1)) } : undefined} aria-label={`Temps ${i + 1}`} aria-pressed={!!v}>{v > 0 && notes[n] !== 0 && <small>{notes[n] > 0 ? '+' : ''}{notes[n]}</small>}</button>) }
  return <div className="stepRow">{cells}</div>
})

export function Beat({ go }: { go: (p: Page) => void }) {
  const p = useSyncExternalStore(beat.subscribe, beat.get)
  const player = useRef<BeatPlayer | null>(null)
  const [on, setOn] = useState(false)
  const [page, setPage] = useState(0)
  const [msg, setMsg] = useState('')
  const [edit, setEdit] = useState<string | null>(null), [genre, setGenre] = useState<Genre>('Jungle'), [pres, setPres] = useState(-1)
  const head2 = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLDivElement>(null), grid = useRef<HTMLDivElement>(null)
  const pageR = useRef(page); pageR.current = page
  const paint = useRef<number | null>(null)

  const set = useCallback((m: Partial<Pattern>) => beat.set({ ...beat.get(), ...m }), [])
  const up = (id: string, m: Partial<Row>) => set({ rows: beat.get().rows.map((r) => (r.id === id ? { ...r, ...m } : r)) })
  const setStep = (r: number, s: number, v: number) => { const rows = beat.get().rows.slice(); const x = rows[r]; if (x.steps[s] === v) return; const st = x.steps.slice(); st[s] = v; rows[r] = { ...x, steps: st }; set({ rows }) }
  const toggle = async () => {
    if (!player.current) player.current = new BeatPlayer()
    if (on) { player.current.stop(); setOn(false); if (head.current) head.current.style.opacity = '0' } else { await player.current.start(); setOn(true) }
  }
  useEffect(() => () => player.current?.dispose(), [])
  useEffect(() => {
    if (!on) return; let id = 0
    const f = () => { const s = player.current?.now() ?? -1, el = head.current; if (el) { const vis = s >= 0 && Math.floor(s / 16) === pageR.current; el.style.opacity = vis ? '1' : '0'; el.style.transform = `translateX(${(s % 16) * 100}%)` } const e2 = head2.current; if (e2 && el) { e2.style.opacity = el.style.opacity; e2.style.transform = el.style.transform } id = requestAnimationFrame(f) }
    id = requestAnimationFrame(f); return () => cancelAnimationFrame(id)
  }, [on])
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'Space' && !(e.target as HTMLElement).matches('input,select,textarea')) { e.preventDefault(); void toggle() } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) })
  useEffect(() => { if (page >= p.bars) setPage(0) }, [p.bars, page])
  useEffect(() => { if (edit) document.querySelector('.edit')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [edit])

  const flash = (t: string) => { setMsg(t); window.setTimeout(() => setMsg(''), 3200) }
  const sauver = async (): Promise<Son> => {
    flash('Enregistrement…'); const pt = beat.get(), b = await renderBeat(pt), r = await scan(b)
    const s: Son = { id: uid(), nom: `${pt.nom} ${pt.bpm}`, kind: 'beat', blob: toWav(b), bpm: pt.bpm, key: r.key, camelot: r.camelot, beat0: 0, dur: b.duration, created: Date.now(), pattern: pt }
    await putSon(s); flash('Gardé dans Mes sons'); return s
  }
  const vers = async () => { const s = await sauver(); await addClip(`my:${s.id}`); player.current?.stop(); setOn(false); go('studio') }
  const hasard = () => { set({ rows: beat.get().rows.map((r) => ({ ...r, src: sonHasard(r.src) })) }); flash('Nouveaux sons tirés au hasard') }
  const copier = () => set({ rows: beat.get().rows.map((r) => { const st = r.steps.slice(), no = r.notes.slice(), ve = r.vels.slice(); for (let b = 0; b < 4; b++) if (b !== page) for (let i = 0; i < 16; i++) { st[b * 16 + i] = st[page * 16 + i]; no[b * 16 + i] = no[page * 16 + i]; ve[b * 16 + i] = ve[page * 16 + i] } return { ...r, steps: st, notes: no, vels: ve } }) })

  const dn = (e: React.PointerEvent) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('.st'); if (!t) return
    const r = +t.dataset.r!, s = +t.dataset.s!, cur = beat.get().rows[r].steps[s]
    if (e.altKey || e.button === 2) { setStep(r, s, cur === 0 ? 2 : cur === 2 ? 3 : cur === 3 ? 1 : 2); return }
    paint.current = cur ? 0 : 1; setStep(r, s, paint.current); grid.current?.releasePointerCapture?.(e.pointerId)
  }
  const mv = (e: React.PointerEvent) => { if (paint.current === null) return; const t = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('.st'); if (t) setStep(+t.dataset.r!, +t.dataset.s!, paint.current) }
  useEffect(() => { const u = () => { paint.current = null }; addEventListener('pointerup', u); return () => removeEventListener('pointerup', u) }, [])

  const editRow = p.rows.find((r) => r.id === edit) ?? null
  const ecoute = async (r: Row) => preview('row', await getShot(r.src), { rate: Math.pow(2, r.pitch / 12) })

  return (
    <div className="beat">
      <div className="bTop">
        <h1 className="ttl small">Beat <em>Maker</em></h1>
        <button className={`bigPlay ${on ? 'on' : ''}`} onClick={() => void toggle()} aria-label={on ? 'Arrêter' : 'Lancer'}>{on ? <Square size={22} fill="currentColor" /> : <Play size={24} fill="currentColor" />}</button>
        <div className="bpmBox"><small>BPM</small><div><button className="ico" onClick={() => set({ bpm: Math.max(60, p.bpm - 1) })} aria-label="Baisser le BPM"><Minus size={15} /></button><input type="number" min={60} max={240} value={p.bpm} onChange={(e) => set({ bpm: Math.min(240, Math.max(60, +e.target.value || 60)) })} aria-label="BPM" /><button className="ico" onClick={() => set({ bpm: Math.min(240, p.bpm + 1) })} aria-label="Augmenter le BPM"><Plus size={15} /></button></div></div>
        <label className="sw"><small>Swing</small><input type="range" min={0} max={0.5} step={0.01} value={p.swing} onChange={(e) => set({ swing: +e.target.value })} /></label>
        <div className="seg"><small>Mesures</small><div>{[1, 2, 4].map((n) => <button key={n} className={p.bars === n ? 'on' : ''} onClick={() => set({ bars: n })}>{n}</button>)}</div></div>
      </div>
      <div className="bPres">
        <b>Presets</b>
        <div className="seg2" role="tablist">{GENRES.map((g) => <button key={g} role="tab" aria-selected={genre === g} className={genre === g ? 'on' : ''} onClick={() => setGenre(g)}>{g}</button>)}</div>
        <div className="pList">{PRESETS.map((x, i) => x.genre === genre && <button key={x.nom} className={pres === i ? 'on' : ''} onClick={() => { beat.preset(i); setPres(i); setPage(0) }}>{x.nom}</button>)}</div>
      </div>
      <div className="bPages">
        {p.bars > 1 && Array.from({ length: p.bars }, (_, i) => <button key={i} className={page === i ? 'on' : ''} onClick={() => setPage(i)}>Mesure {i + 1}</button>)}
        {p.bars > 1 && <button className="tool" onClick={copier}><Copy size={14} /> Copier sur les autres</button>}
        <button className="tool" onClick={hasard}><Dices size={14} /> Sons au hasard</button>
        <button className="tool" onClick={() => set({ rows: beat.get().rows.map((r) => ({ ...r, steps: new Array(64).fill(0), notes: new Array(64).fill(0), vels: new Array(64).fill(null) })) })}><Eraser size={14} /> Effacer</button>
        <span className="hint">Clic pour poser, glisser pour peindre, Option+clic pour accent ou ghost</span>
      </div>
      <div className="seq" onContextMenu={(e) => { if ((e.target as HTMLElement).closest('.st')) e.preventDefault() }}>
        <div className="heads">
          <div className="headsSp" aria-hidden />
          {p.rows.map((r) => (
            <div className="rh" key={r.id}>
              <button className="ico tiny" onClick={() => void ecoute(r)} aria-label={`Écouter ${short(r.src)}`}><Play size={12} /></button>
              <SonPicker value={r.src} label={`Changer le son : ${short(r.src)}`} onChange={(id) => { up(r.id, { src: id }); void getShot(id).then((b) => preview('row', b)) }} />
              <button className={`ms ${r.mute ? 'm' : ''}`} onClick={() => up(r.id, { mute: !r.mute })} aria-pressed={r.mute} aria-label="Muet">M</button>
              <button className={`ms ${r.solo ? 's' : ''}`} onClick={() => up(r.id, { solo: !r.solo })} aria-pressed={r.solo} aria-label="Solo">S</button>
              <VolBar value={r.vol} color={HUE[p.rows.indexOf(r) % HUE.length]} label={`Volume de ${short(r.src)}`} onChange={(v) => up(r.id, { vol: v })} />
              <button className={`ico tiny ${edit === r.id ? 'pOn' : ''}`} onClick={() => setEdit((x) => (x === r.id ? null : r.id))} aria-pressed={edit === r.id} aria-label={`Ouvrir les notes de ${short(r.src)}`} title="Ton et force de chaque coup"><Piano size={14} /></button>
              <button className="ico tiny ghost" onClick={() => set({ rows: beat.get().rows.filter((x) => x.id !== r.id) })} aria-label="Retirer la ligne"><Trash2 size={12} /></button>
            </div>
          ))}
          <button className="tool addRow" onClick={() => set({ rows: [...beat.get().rows, beat.newRow('ac-shk-1')] })}><Plus size={14} /> Ajouter une ligne</button>
        </div>
        <div className="grid" ref={grid} onPointerDown={dn} onPointerMove={mv}>
          <div className="head" ref={head} aria-hidden />
          <div className="stepNums" aria-hidden>{Array.from({ length: 16 }, (_, i) => <span key={i} className={i % 4 === 0 ? 'b' : ''}>{i % 4 === 0 ? i / 4 + 1 : '·'}</span>)}</div>
          {p.rows.map((r, i) => <Grid key={r.id} steps={r.steps} notes={r.notes} vels={r.vels} page={page} color={HUE[i % HUE.length]} row={i} />)}
        </div>
      </div>
      {editRow && <Editeur key={editRow.id} r={editRow} color={HUE[p.rows.indexOf(editRow) % HUE.length]} page={page} head={head2} onClose={() => setEdit(null)} />}
      <div className="bBot">
        <div className="bFx"><h3>Effets du beat</h3><FxRack fx={p.fx} onChange={(fx) => set({ fx })} /></div>
        <div className="bSave"><input value={p.nom} onChange={(e) => set({ nom: e.target.value })} aria-label="Nom du beat" /><button className="cta alt" onClick={() => void sauver()}><Save size={16} /> Enregistrer</button><button className="cta" onClick={() => void vers()}><Send size={16} /> Envoyer au Studio</button>{msg && <p className="muted">{msg}</p>}</div>
      </div>
    </div>
  )
}
