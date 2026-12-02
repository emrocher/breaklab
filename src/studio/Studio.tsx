import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowLeftRight, CopyPlus, Crosshair, Download, LogOut, FolderOpen, Minus, MousePointer2, Play, Plus, Redo2, Repeat, Rows3, Save, Scissors, Sparkles, Square, Trash2, Undo2, Upload, X } from 'lucide-react'
import { peaks, toWav } from '../audio/engine'
import { getSource } from '../audio/sources'
import { scan } from '../audio/scan'
import { Bibliotheque } from '../ui/Bibliotheque'
import { FxRack } from '../ui/FxRack'
import { VolBar } from '../ui/VolBar'
import { Scanner } from '../ui/Scanner'
import { listProjets, putProjet, putSon, uid, type Projet } from '../store/db'
import { ListeProjets } from './Projets'
import type { Page } from '../Home'
import { FX_DEF, newFx } from '../audio/fx'
import { addClip, clipBeats, clipRate, empty, newTrack, ouvrirProjet, STRIP0, studio, type Clip, type Project, type Strip, type Track, type Zone } from './project'
import { Player, projectEnd, renderProject } from './player'

const LANE = 66, HD = 196, ZMIN = 3, ZMAX = 240, SNAPS: [number, string][] = [[0, 'Libre'], [0.25, '1/16'], [0.5, '1/8'], [1, '1 temps'], [4, '1 mesure']]

function Wave({ c, color, width }: { c: Clip; color: string; width: number }) {
  const r = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let alive = true
    void getSource(c.src).then((b) => {
      const el = r.current; if (!el || !alive) return
      const W = Math.min(2400, Math.max(4, Math.round(width))), H = 50; el.width = W; el.height = H
      const x = el.getContext('2d')!, p = peaks(b), N = p.length, D = b.duration; x.clearRect(0, 0, W, H); x.fillStyle = color
      for (let i = 0; i < W; i++) { let t = c.off + (i / W) * c.dur; t = t % D; if (c.rev) t = D - t; const a = Math.min(N - 1, Math.floor((t / D) * N)), z = Math.min(N, a + Math.max(1, Math.ceil(c.dur / D * N / W))); let m = 0; for (let k = a; k < z; k++) if (p[k] > m) m = p[k]; const h = Math.max(1, m * H); x.fillRect(i, (H - h) / 2, 1, h) }
    }).catch(() => {})
    return () => { alive = false }
  }, [c.src, c.off, c.dur, c.rev, color, width])
  return <canvas ref={r} className="wv" />
}

export function Studio({ go }: { go: (p: Page) => void }) {
  const p = useSyncExternalStore(studio.subscribe, studio.get)
  const player = useRef<Player | null>(null); if (!player.current) player.current = new Player()
  const [on, setOn] = useState(false), [z, setZ] = useState(22), [snap, setSnap] = useState(0.25), [sel, setSel] = useState<string | null>(null), [trk, setTrk] = useState<string | null>(null), [tool, setTool] = useState<'sel' | 'cut' | 'zone'>('sel'), [selZ, setSelZ] = useState<string | null>(null), [follow, setFollow] = useState(true), [zW, setZW] = useState(22), [gOn, setGOn] = useState(false), [mesP, setMesP] = useState(false), [files, setFiles] = useState<File[] | null>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [_hd, setHd] = useState(0)
  void _hd
  const head = useRef<HTMLDivElement>(null), scroller = useRef<HTMLDivElement>(null), fileR = useRef<HTMLInputElement>(null), importTo = useRef<{ t?: string; b?: number }>({})
  const zR = useRef(z), fine = useRef(false), followR = useRef(follow), manual = useRef(0), anchor = useRef<{ b: number; x: number } | null>(null); zR.current = z; followR.current = follow
  const zones = p.zones ?? [], zone = zones.find((x) => x.id === selZ) ?? null
  const clip = p.clips.find((c) => c.id === sel) ?? null
  const track = p.tracks.find((t) => t.id === (clip?.track ?? trk)) ?? p.tracks[0]
  const up = (m: Partial<Project>) => studio.commit({ ...studio.get(), ...m })
  const upClip = (id: string, m: Partial<Clip>, live = false) => { const q = studio.get(); studio[live ? 'live' : 'commit']({ ...q, clips: q.clips.map((c) => (c.id === id ? { ...c, ...m } : c)) }) }
  const flash = (t: string) => { setMsg(t); window.setTimeout(() => setMsg(''), 3500) }
  const sn = useCallback((b: number) => (snap ? Math.round(b / snap) * snap : b), [snap])

  const toggle = useCallback(async () => { const pl = player.current!; if (pl.playing) { pl.stop(); setOn(false); setHd((x) => x + 1) } else { await pl.play(pl.head); setOn(true) } }, [])
  const retour = () => { player.current!.seek(0); setHd((x) => x + 1); pos0() }
  const pos0 = () => { if (head.current) head.current.style.transform = `translateX(${player.current!.pos() * z}px)` }
  useEffect(pos0)
  useEffect(() => { if (!on) return; let id = 0; const f = () => { const pl = player.current!, b = pl.pos(), q = studio.get(); if (head.current) head.current.style.transform = `translateX(${b * z}px)`; const el = scroller.current; if (el && followR.current && performance.now() > manual.current) { const w = el.clientWidth - HD, x = b * z; if (x < el.scrollLeft || x > el.scrollLeft + w) el.scrollLeft = Math.max(0, x - w * 0.15); else if (x > el.scrollLeft + w * 0.7) el.scrollLeft = x - w * 0.7 } if (!q.loop && q.clips.length && b > projectEnd(q) + 0.5) { pl.stop(); pl.head = 0; setOn(false); setHd((x) => x + 1); return } id = requestAnimationFrame(f) }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id) }, [on, z])
  useEffect(() => () => player.current?.dispose(), [])

  const zoomAt = useCallback((v: number, cx: number) => { const el = scroller.current; if (!el) return; const nz = Math.max(ZMIN, Math.min(ZMAX, v)), r = el.getBoundingClientRect(), x = Math.max(0, cx - r.left - HD), b = anchor.current?.b ?? (el.scrollLeft + x) / zR.current; anchor.current = { b, x }; manual.current = performance.now() + 2500; setZ(nz) }, [])
  useLayoutEffect(() => { const a = anchor.current, el = scroller.current; if (a && el) el.scrollLeft = a.b * z - a.x; anchor.current = null }, [z])
  useEffect(() => { const t = setTimeout(() => setZW(z), 140); return () => clearTimeout(t) }, [z])
  useEffect(() => {
    const el = scroller.current!; let g0 = 22, d0 = 0, z0 = 22
    const wheel = (e: WheelEvent) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomAt(zR.current * Math.exp(-e.deltaY * 0.012), e.clientX) } else manual.current = performance.now() + 2000 }
    type GE = Event & { scale: number; clientX: number }
    const gs = (e: Event) => { e.preventDefault(); g0 = zR.current }, gc = (e: Event) => { e.preventDefault(); zoomAt(g0 * (e as GE).scale, (e as GE).clientX) }
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), ts = (e: TouchEvent) => { if (e.touches.length === 2) { d0 = dist(e.touches); z0 = zR.current } }, tm = (e: TouchEvent) => { if (e.touches.length === 2 && d0) { e.preventDefault(); zoomAt(z0 * dist(e.touches) / d0, (e.touches[0].clientX + e.touches[1].clientX) / 2) } }, te = () => { d0 = 0 }
    el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('gesturestart', gs); el.addEventListener('gesturechange', gc); el.addEventListener('touchstart', ts, { passive: true }); el.addEventListener('touchmove', tm, { passive: false }); el.addEventListener('touchend', te)
    return () => { el.removeEventListener('wheel', wheel); el.removeEventListener('gesturestart', gs); el.removeEventListener('gesturechange', gc); el.removeEventListener('touchstart', ts); el.removeEventListener('touchmove', tm); el.removeEventListener('touchend', te) }
  }, [zoomAt])
  /** Suit un glissement en temps. La touche G le rend dix fois plus fin et enlève l'aimant. */
  const suivre = (e: React.PointerEvent, mv: (db: number, g: boolean, ev: PointerEvent) => void, end?: () => void) => { let last = e.clientX, acc = 0; const m = (ev: PointerEvent) => { acc += (ev.clientX - last) * (fine.current ? 0.1 : 1); last = ev.clientX; mv(acc / zR.current, fine.current, ev) }, f = () => { removeEventListener('pointermove', m); removeEventListener('pointerup', f); end?.() }; addEventListener('pointermove', m); addEventListener('pointerup', f) }
  const upZone = (id: string, m: Partial<Zone>, live = false) => { const q = studio.get(); studio[live ? 'live' : 'commit']({ ...q, zones: (q.zones ?? []).map((x) => (x.id === id ? { ...x, ...m } : x)) }) }
  const drawZone = (e: React.PointerEvent, track: string | null, el: HTMLElement) => {
    if (tool !== 'zone') return; const r = el.getBoundingClientRect(), b0 = Math.max(0, sn((e.clientX - r.left) / zR.current)), id = uid(), z0: Zone = { id, track, a: b0, b: b0 + 4, fx: [newFx('filter')] }; studio.mark(); const q0 = studio.get(); studio.live({ ...q0, zones: [...(q0.zones ?? []), z0] }); setSelZ(id); setSel(null); let moved = false
    suivre(e, (db, g) => { const t = Math.max(0, (g ? (x: number) => x : sn)(b0 + db)); if (Math.abs(t - b0) < 0.05) return; moved = true; upZone(id, { a: Math.min(b0, t), b: Math.max(b0, t) }, true) }, () => { void moved; setTool('sel') })
  }
  const dragZone = (e: React.PointerEvent, x: Zone, mode: 'move' | 'l' | 'r') => {
    e.stopPropagation(); if (tool === 'zone') return; setSelZ(x.id); setSel(null); let marked = false
    suivre(e, (db, g) => { if (!marked) { marked = true; studio.mark() } const S = g ? (v: number) => v : sn; if (mode === 'move') { const a = Math.max(0, S(x.a + db)); upZone(x.id, { a, b: a + x.b - x.a }, true) } else if (mode === 'l') upZone(x.id, { a: Math.max(0, Math.min(x.b - 0.05, S(x.a + db))) }, true); else upZone(x.id, { b: Math.max(x.a + 0.05, S(x.b + db)) }, true) })
  }
  const cutAt = useCallback((c: Clip, b: number) => { const q = studio.get(), len = clipBeats(c, q.bpm); if (b <= c.start + 0.01 || b >= c.start + len - 0.01) return; const sec = (b - c.start) * 60 / q.bpm * clipRate(c, q.bpm), r: Clip = { ...c, id: uid(), start: b, off: c.off + sec, dur: c.dur - sec, fi: 0 }; studio.commit({ ...q, clips: q.clips.map((x) => (x.id === c.id ? { ...x, dur: sec, fo: 0 } : x)).concat(r) }); setSel(r.id) }, [])
  const slice = (div: number) => { if (!clip) return; const q = studio.get(), len = clipBeats(clip, q.bpm), r = clipRate(clip, q.bpm), step = div * 60 / q.bpm * r, n = Math.ceil(len / div - 0.001), parts: Clip[] = []; for (let i = 0; i < n; i++) parts.push({ ...clip, id: uid(), start: clip.start + i * div, off: clip.off + i * step, dur: i === n - 1 ? clip.dur - i * step : step, fi: 0, fo: 0 }); studio.commit({ ...q, clips: q.clips.filter((c) => c.id !== clip.id).concat(parts) }); setSel(null); flash(`${n} morceaux à déplacer`) }
  const dup = () => { if (!clip) return; const q = studio.get(), c = { ...clip, id: uid(), start: clip.start + clipBeats(clip, q.bpm) }; studio.commit({ ...q, clips: [...q.clips, c] }); setSel(c.id) }
  const del = useCallback(() => { const q = studio.get(); if (selZ) { studio.commit({ ...q, zones: (q.zones ?? []).filter((x) => x.id !== selZ) }); setSelZ(null) } else if (sel) { studio.commit({ ...q, clips: q.clips.filter((c) => c.id !== sel) }); setSel(null) } }, [sel, selZ])
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement).matches('input,select,textarea')) return; if (e.code === 'Space') { e.preventDefault(); void toggle() } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? studio.redo() : studio.undo() } else if (e.key === 'Delete' || e.key === 'Backspace') del(); else if (e.key.toLowerCase() === 'c' && !e.metaKey) setTool((t) => (t === 'cut' ? 'sel' : 'cut')); else if (e.key.toLowerCase() === 'v' && !e.metaKey) setTool('sel'); else if (e.key.toLowerCase() === 'e' && !e.metaKey) setTool((t) => (t === 'zone' ? 'sel' : 'zone')); else if (e.key.toLowerCase() === 'g') { fine.current = true; setGOn(true) } }; const u = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'g') { fine.current = false; setGOn(false) } }; const b = () => { fine.current = false; setGOn(false) }; addEventListener('keydown', k); addEventListener('keyup', u); addEventListener('blur', b); return () => { removeEventListener('keydown', k); removeEventListener('keyup', u); removeEventListener('blur', b) } }, [toggle, del])

  const drag = (e: React.PointerEvent, c: Clip, mode: 'move' | 'l' | 'r') => {
    if (tool === 'zone') return
    e.stopPropagation(); setSel(c.id); setSelZ(null); setTrk(c.track)
    const lane = (e.currentTarget as HTMLElement).closest('.lanes') as HTMLElement
    if (tool === 'cut') { const r = lane.getBoundingClientRect(); cutAt(c, sn((e.clientX - r.left) / z)); return }
    const x0 = e.clientX, q0 = studio.get(), i0 = q0.tracks.findIndex((t) => t.id === c.track), r = clipRate(c, q0.bpm), secPerBeat = 60 / q0.bpm * r, y0 = e.clientY; let moved = false
    suivre(e, (db, g, ev) => {
      const q = studio.get(); if (!moved) { if (Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 3) return; moved = true; studio.mark() }
      const S = g ? (b: number) => b : sn; let m: Partial<Clip> = {}
      if (mode === 'move') { m = { start: Math.max(0, S(c.start + db)) }; if (!g) m.track = q.tracks[Math.max(0, Math.min(q.tracks.length - 1, i0 + Math.round((ev.clientY - y0) / LANE)))].id }
      else if (mode === 'r') { const len = Math.max(g ? 0.02 : snap || 0.1, S(c.start + clipBeats(c, q0.bpm) + db) - c.start); m = { dur: len * secPerBeat } }
      else { const st = Math.max(0, Math.min(c.start + clipBeats(c, q0.bpm) - 0.02, S(c.start + db))), d = (st - c.start) * secPerBeat; if (c.off + d < 0) return; m = { start: st, off: c.off + d, dur: c.dur - d } }
      upClip(c.id, m, true)
    })
  }
  const dropLane = async (e: React.DragEvent, tid: string, el: HTMLElement) => {
    e.preventDefault(); const r = el.getBoundingClientRect(), b = Math.max(0, sn((e.clientX - r.left) / z))
    if (e.dataTransfer.files.length) { importTo.current = { t: tid, b }; setFiles([...e.dataTransfer.files]); return }
    const s = e.dataTransfer.getData('text/x-src'); if (s) { const c = await addClip(s, tid, b); setSel(c.id) }
  }
  /** Range le morceau en cours s'il contient quelque chose, puis ouvre un studio vide. */
  const vider = async () => {
    const q = studio.get(), plein = q.clips.length > 0 || (q.zones?.length ?? 0) > 0; if (plein) await putProjet({ id: q.id, nom: q.nom, data: q, updated: Date.now() })
    const pl = player.current!; pl.stop(); pl.seek(0); setOn(false); setSel(null); setSelZ(null); setTrk(null); setTool('sel'); const n = (await listProjets()).length
    studio.load({ ...empty(), nom: `Morceau ${n + 1}` }); if (scroller.current) scroller.current.scrollLeft = 0; setHd((x) => x + 1); return plein
  }
  const ouvrir = async (x: Projet) => { const pl = player.current!; pl.stop(); pl.seek(0); setOn(false); setSel(null); setSelZ(null); setTrk(null); await ouvrirProjet(x.data as Project); if (scroller.current) scroller.current.scrollLeft = 0; setHd((v) => v + 1); setMesP(false); flash(`${x.nom} ouvert`) }
  useEffect(() => { if (!mesP) return; const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMesP(false) }; addEventListener('keydown', esc); return () => removeEventListener('keydown', esc) }, [mesP])
  const nouveau = async () => { const r = await vider(); flash(r ? 'Morceau gardé, studio vide ouvert' : 'Studio vide ouvert') }
  const quitter = async () => { await vider(); go('mes') }
  const save = async () => { await putProjet({ id: p.id, nom: p.nom, data: p, updated: Date.now() }); flash('Projet enregistré') }
  const bounce = async (dl: boolean) => { if (!p.clips.length) { flash('Pose d’abord un son sur une piste'); return } setBusy(true); flash('Fabrication du morceau…'); try { const b = await renderProject(p), blob = toWav(b), r = await scan(b); await putProjet({ id: p.id, nom: p.nom, data: p, updated: Date.now() }); await putSon({ id: uid(), projet: p.id, nom: p.nom, kind: 'mix', blob, bpm: p.bpm, key: r.key, camelot: r.camelot, beat0: 0, dur: b.duration, created: Date.now() }); if (dl) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${p.nom}.wav`; a.click() } flash('Morceau gardé dans Mes sons') } finally { setBusy(false) } }
  const zEl = (x: Zone) => <div key={x.id} className={`zn ${selZ === x.id ? 'sel' : ''}`} style={{ left: x.a * z, width: Math.max(4, (x.b - x.a) * z) }}><div className="znT" onPointerDown={(e) => dragZone(e, x, 'move')}><span>{x.fx.map((f) => FX_DEF[f.type].nom).join(' + ') || 'Sans effet'}</span><i className="hl" onPointerDown={(e) => dragZone(e, x, 'l')} /><i className="hr" onPointerDown={(e) => dragZone(e, x, 'r')} /></div></div>
  const stp = (t: Track, k: keyof Strip, v: number) => { const q = studio.get(); studio.live({ ...q, tracks: q.tracks.map((x) => (x.id === t.id ? { ...x, st: { ...(x.st ?? STRIP0), [k]: v } } : x)) }) }
  const STR: [keyof Strip, string, number, number, number, (v: number) => string][] = [['gain', 'Gain', -24, 12, 0.5, (v) => `${v > 0 ? '+' : ''}${v} dB`], ['low', 'Graves', -24, 9, 0.5, (v) => `${v > 0 ? '+' : ''}${v} dB`], ['mid', 'Médiums', -24, 9, 0.5, (v) => `${v > 0 ? '+' : ''}${v} dB`], ['high', 'Aigus', -24, 9, 0.5, (v) => `${v > 0 ? '+' : ''}${v} dB`], ['rev', 'Réverb', 0, 0.8, 0.01, (v) => `${Math.round(v * 100)} %`], ['echo', 'Écho', 0, 0.8, 0.01, (v) => `${Math.round(v * 100)} %`]]
  const end = Math.max(projectEnd(p) + 32, 128), W = end * z, bar = 4 * z, beatPx = z

  return (
    <div className="studio">
      <div className="tb">
        <button className={`bigPlay s ${on ? 'on' : ''}`} onClick={() => void toggle()} aria-label={on ? 'Arrêter' : 'Lancer'}>{on ? <Square size={17} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</button>
        <button className="tbtn newS" onClick={() => void nouveau()} title="Garde le morceau en cours et ouvre un studio vide"><Plus size={15} /> Nouveau</button>
        <button className={`tbtn ${mesP ? 'on' : ''}`} onClick={() => setMesP((v) => !v)} aria-expanded={mesP}><FolderOpen size={15} /> Mes projets</button>
        <button className="tbtn" onClick={retour}>Début</button>
        <button className={`tbtn ${p.loop ? 'on' : ''}`} onClick={() => up({ loop: !p.loop })} aria-pressed={p.loop}><Repeat size={15} /> Boucle</button>
        <div className="bpmBox s"><small>BPM</small><div><button className="ico" onClick={() => up({ bpm: Math.max(60, p.bpm - 1) })} aria-label="Baisser le BPM"><Minus size={14} /></button><input type="number" value={p.bpm} onChange={(e) => up({ bpm: Math.min(240, Math.max(40, +e.target.value || 40)) })} aria-label="BPM du projet" /><button className="ico" onClick={() => up({ bpm: Math.min(240, p.bpm + 1) })} aria-label="Augmenter le BPM"><Plus size={14} /></button></div></div>
        <i className="sep" />
        <button className={`tbtn ${tool === 'sel' ? 'on' : ''}`} onClick={() => setTool('sel')}><MousePointer2 size={15} /> Déplacer</button>
        <button className={`tbtn ${tool === 'cut' ? 'on' : ''}`} onClick={() => setTool('cut')}><Scissors size={15} /> Couper</button>
        <button className={`tbtn ${tool === 'zone' ? 'on' : ''}`} onClick={() => setTool((t) => (t === 'zone' ? 'sel' : 'zone'))} aria-pressed={tool === 'zone'} title="Trace une zone sur une piste, ou sur la ligne Tout le son (touche E)"><Sparkles size={15} /> Zone d’effet</button>
        <button className={`tbtn ${follow ? 'on' : ''}`} onClick={() => setFollow((f) => !f)} aria-pressed={follow} title="La vue suit la lecture"><Crosshair size={15} /> Suivre</button>
        <label className="sel">Aimant<select value={snap} onChange={(e) => setSnap(+e.target.value)}>{SNAPS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
        <label className="sel">Zoom<input type="range" min={0} max={1} step={0.002} value={Math.log(z / ZMIN) / Math.log(ZMAX / ZMIN)} onChange={(e) => { const r = scroller.current!.getBoundingClientRect(); zoomAt(ZMIN * Math.pow(ZMAX / ZMIN, +e.target.value), r.left + HD + (r.width - HD) / 2) }} aria-label="Zoom" /></label>
        <button className="ico" onClick={studio.undo} aria-label="Annuler"><Undo2 size={15} /></button><button className="ico" onClick={studio.redo} aria-label="Rétablir"><Redo2 size={15} /></button>
        <span className="tbMsg">{gOn ? 'G : déplacement précis, sans aimant' : msg}</span>
        <button className="tbtn imp" onClick={() => { importTo.current = {}; fileR.current?.click() }}><Upload size={15} /> Importer</button>
        <input ref={fileR} type="file" accept="audio/*" multiple hidden onChange={(e) => { if (e.target.files?.length) setFiles([...e.target.files]); e.target.value = '' }} />
      </div>
      <div className="stMain">
        <aside className="stLib"><Bibliotheque compact onAdd={(s) => void addClip(s, track.id).then((c) => setSel(c.id))} /></aside>
        <div className="tl" ref={scroller}>
          <div className="tlIn" style={{ width: W + 196 }}>
            <div className="trHd">
              <div className="rulerSp"><input value={p.nom} onChange={(e) => studio.live({ ...p, nom: e.target.value })} aria-label="Nom du morceau" /></div>
              <div className="thAll">Tout le son</div>
              {p.tracks.map((t) => (
                <div key={t.id} className={`th ${track.id === t.id ? 'on' : ''}`} style={{ height: LANE, ['--c' as string]: t.color }} onClick={() => { setTrk(t.id); setSel(null); setSelZ(null) }}>
                  <input className="thN" value={t.nom} onChange={(e) => studio.live({ ...p, tracks: p.tracks.map((x) => (x.id === t.id ? { ...x, nom: e.target.value } : x)) })} aria-label="Nom de la piste" />
                  <div className="thC">
                    <button className={`ms ${t.mute ? 'm' : ''}`} onClick={() => up({ tracks: p.tracks.map((x) => (x.id === t.id ? { ...x, mute: !x.mute } : x)) })} aria-label="Muet" aria-pressed={t.mute}>M</button>
                    <button className={`ms ${t.solo ? 's' : ''}`} onClick={() => up({ tracks: p.tracks.map((x) => (x.id === t.id ? { ...x, solo: !x.solo } : x)) })} aria-label="Solo" aria-pressed={t.solo}>S</button>
                    <VolBar value={t.vol} color={t.color} label={`Volume de ${t.nom}`} onChange={(v) => studio.live({ ...p, tracks: p.tracks.map((x) => (x.id === t.id ? { ...x, vol: v } : x)) })} />
                    {t.fx.length > 0 && <em>FX {t.fx.length}</em>}
                  </div>
                </div>
              ))}
              <button className="addT" onClick={() => up({ tracks: [...p.tracks, newTrack(p.tracks.length)] })}><Plus size={14} /> Piste</button>
            </div>
            <div className="lanes" style={{ width: W }}>
              <div className="ruler" onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); player.current!.seek(Math.max(0, sn((e.clientX - r.left) / z))); setHd((x) => x + 1) }} style={{ backgroundSize: `${bar}px 100%` }}>
                {Array.from({ length: Math.ceil(end / 4) }, (_, i) => (z >= 12 || i % 4 === 0) && <span key={i} style={{ left: i * bar }}>{i + 1}</span>)}
                {p.loop && <div className="loopZ" style={{ left: p.a * z, width: (p.b - p.a) * z }} onPointerDown={(e) => { e.stopPropagation(); const x0 = e.clientX, a0 = p.a, b0 = p.b, rEdge = e.clientX > e.currentTarget.getBoundingClientRect().right - 12; const mv = (ev: PointerEvent) => { const d = sn((ev.clientX - x0) / z), q = studio.get(); if (rEdge) studio.live({ ...q, b: Math.max(a0 + 1, b0 + d) }); else { const a = Math.max(0, a0 + d); studio.live({ ...q, a, b: a + b0 - a0 }) } }; const f = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', f) }; addEventListener('pointermove', mv); addEventListener('pointerup', f) }} />}
              </div>
              <div className="lane laneAll" onPointerDown={(e) => { setSel(null); setSelZ(null); drawZone(e, null, e.currentTarget) }}>{zones.filter((x) => x.track === null).map(zEl)}{tool === 'zone' && !zones.some((x) => x.track === null) && <em>Trace ici pour agir sur tout le son</em>}</div>
              {zones.filter((x) => x.track === null).map((x) => <div key={x.id} className="znAll" style={{ left: x.a * z, width: (x.b - x.a) * z }} aria-hidden />)}
              {p.tracks.map((t) => (
                <div key={t.id} className={`lane ${tool === 'zone' ? 'zoneM' : ''}`} style={{ height: LANE, backgroundSize: `${bar}px 100%,${beatPx}px 100%` }} onPointerDown={(e) => { setSel(null); setSelZ(null); setTrk(t.id); drawZone(e, t.id, e.currentTarget) }} onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' }} onDrop={(e) => void dropLane(e, t.id, e.currentTarget)}>
                  {p.clips.filter((c) => c.track === t.id).map((c) => { const w = clipBeats(c, p.bpm) * z, wW = clipBeats(c, p.bpm) * zW; return (
                    <div key={c.id} className={`clip ${sel === c.id ? 'sel' : ''} ${tool === 'cut' ? 'cutm' : ''}`} style={{ left: c.start * z, width: w, ['--c' as string]: t.color }} onPointerDown={(e) => drag(e, c, 'move')}>
                      <Wave c={c} color={t.color} width={wW} /><span className="cn">{c.nom}{c.rev ? ' ⟲' : ''}</span>
                      <i className="hl" onPointerDown={(e) => drag(e, c, 'l')} /><i className="hr" onPointerDown={(e) => drag(e, c, 'r')} />
                    </div>) })}
                  {zones.filter((x) => x.track === t.id).map(zEl)}
                </div>
              ))}
              <div className="ph" ref={head} aria-hidden />
            </div>
          </div>
          {!p.clips.length && <div className="tlEmpty"><Rows3 size={30} /><p>Glisse un son sur une piste, ou importe un morceau.</p></div>}
        </div>
      </div>
      <div className="stBot">
        <section className="insp">
          {zone ? <>
            <h3>Zone d’effet</h3>
            <div className="iSl zEd"><label>Agit sur<select value={zone.track ?? ''} onChange={(e) => upZone(zone.id, { track: e.target.value || null })}><option value="">Tout le son</option>{p.tracks.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}</select></label><label>Début (temps)<input type="number" min={0} step={0.25} value={+zone.a.toFixed(3)} onChange={(e) => upZone(zone.id, { a: Math.max(0, Math.min(zone.b - 0.05, +e.target.value)) })} /></label><label>Fin (temps)<input type="number" min={0} step={0.25} value={+zone.b.toFixed(3)} onChange={(e) => upZone(zone.id, { b: Math.max(zone.a + 0.05, +e.target.value) })} /></label></div>
            <div className="iBtns"><button className="tbtn" onClick={del}><Trash2 size={14} /> Retirer la zone</button></div>
          </> : clip ? <>
            <h3 title={clip.nom}>{clip.nom}</h3>
            <div className="iBtns">
              <button className="tbtn" onClick={() => slice(1)}><Scissors size={14} /> Hacher par temps</button><button className="tbtn" onClick={() => slice(0.5)}><Scissors size={14} /> Par croche</button>
              <button className="tbtn" onClick={dup}><CopyPlus size={14} /> Dupliquer</button><button className={`tbtn ${clip.rev ? 'on' : ''}`} onClick={() => upClip(clip.id, { rev: !clip.rev })} aria-pressed={clip.rev}><ArrowLeftRight size={14} /> À l’envers</button><button className="tbtn" onClick={del}><Trash2 size={14} /> Retirer</button>
            </div>
            {clip.srcBpm && <div className="iSync">
              <button className={`tbtn ${clip.sync ? 'on' : ''}`} onClick={() => upClip(clip.id, { sync: !clip.sync, rate: clip.sync ? p.bpm / clip.srcBpm! : clip.rate })} aria-pressed={clip.sync}>Calé sur le projet</button>
              <button className="tbtn" onClick={() => up({ bpm: clip.srcBpm! })}>Projet à {clip.srcBpm} BPM</button>
              <label>BPM du son <input type="number" step={0.5} disabled={clip.sync} value={+(clipRate(clip, p.bpm) * clip.srcBpm).toFixed(1)} onChange={(e) => upClip(clip.id, { rate: Math.max(0.25, Math.min(3, (+e.target.value || clip.srcBpm!) / clip.srcBpm!)) })} /></label>
            </div>}
            <div className="iSl"><label>Volume<input type="range" min={0} max={1.5} step={0.01} value={clip.gain} onChange={(e) => upClip(clip.id, { gain: +e.target.value }, true)} /></label><label>Fondu entrée<input type="range" min={0} max={16} step={0.25} value={clip.fi} onChange={(e) => upClip(clip.id, { fi: +e.target.value }, true)} /></label><label>Fondu sortie<input type="range" min={0} max={16} step={0.25} value={clip.fo} onChange={(e) => upClip(clip.id, { fo: +e.target.value }, true)} /></label></div>
          </> : <p className="muted hintI">Clique sur un son pour le modifier. Espace : lecture. C : couper. V : déplacer. E : tracer une zone d’effet. Maintiens G en glissant pour être très précis. Pince le trackpad, ou Cmd + molette, pour zoomer.</p>}
        </section>
        <section className="fxP">
          {zone ? <><h3>Effets de la zone</h3><FxRack fx={zone.fx} onChange={(fx, c) => upZone(zone.id, { fx }, !c)} /></> : <>
            <h3>Effets de <b style={{ color: track.color }}>{track.nom}</b></h3>
            <div className="fxRow">
              <div className="fxc strip"><header><b>Réglages</b></header>{STR.map(([k, n, a, b, st, f]) => { const v = (track.st ?? STRIP0)[k]; return <label key={k} onDoubleClick={() => stp(track, k, 0)} title="Double-clic : remettre à zéro"><span>{n}</span><input type="range" min={a} max={b} step={st} value={v} onChange={(e) => stp(track, k, +e.target.value)} /><em>{f(v)}</em></label> })}<label onDoubleClick={() => { const q = studio.get(); studio.live({ ...q, tracks: q.tracks.map((x) => (x.id === track.id ? { ...x, pan: 0 } : x)) }) }}><span>Stéréo</span><input type="range" min={-1} max={1} step={0.01} value={track.pan} onChange={(e) => { const q = studio.get(), v = +e.target.value; studio.live({ ...q, tracks: q.tracks.map((x) => (x.id === track.id ? { ...x, pan: v } : x)) }) }} /><em>{track.pan === 0 ? 'Centre' : track.pan < 0 ? `G ${Math.round(-track.pan * 100)}` : `D ${Math.round(track.pan * 100)}`}</em></label></div>
              <FxRack fx={track.fx} onChange={(fx, c) => { const q = studio.get(), n = { ...q, tracks: q.tracks.map((t) => (t.id === track.id ? { ...t, fx } : t)) }; if (c) studio.commit(n); else studio.live(n) }} />
            </div>
          </>}
        </section>
        <section className="exp"><button className="cta alt" onClick={() => void save()}><Save size={15} /> Enregistrer le projet</button><button className="cta alt" onClick={() => void quitter()}><LogOut size={15} /> Sauvegarder et quitter</button><button className="cta" disabled={busy} onClick={() => void bounce(false)}><FolderOpen size={15} /> Garder le morceau</button><button className="cta alt" disabled={busy} onClick={() => void bounce(true)}><Download size={15} /> Exporter en WAV</button></section>
      </div>
      {mesP && <div className="projP" role="dialog" aria-label="Mes projets">
        <header><h3>Mes projets</h3><button className="ico" onClick={() => setMesP(false)} aria-label="Fermer"><X size={15} /></button></header>
        <ListeProjets ouvertId={p.id} onOpen={(x) => void ouvrir(x)} />
      </div>}
      {files && <Scanner files={files} onClose={() => setFiles(null)} onDone={(s) => { void addClip(`my:${s.id}`, importTo.current.t, importTo.current.b).then((c) => setSel(c.id)) }} />}
    </div>
  )
}
