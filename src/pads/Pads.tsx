import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Circle, Minus, Play, Plus, Square, Trash2, Upload } from 'lucide-react'
import { FX_DEF, type FxType } from '../audio/fx'
import { Bibliotheque } from '../ui/Bibliotheque'
import { FxRack } from '../ui/FxRack'
import { Scanner } from '../ui/Scanner'
import { VolBar } from '../ui/VolBar'
import { pads } from './engine'
import { FondWave } from './FondWave'
import { LET_F, LET_P, PadScene, type PadHit } from './scene3d'
import { bank, COLORS, emptyFond, emptyPad, type Pad, type PadSet } from './store'

const QS: [number, string][] = [[0, 'Libre'], [1, 'Temps'], [4, 'Mesure']]

export function Pads() {
  const b = useSyncExternalStore(bank.subscribe, bank.get)
  useSyncExternalStore(pads.onChange, () => { let s = ''; for (const [k, v] of pads.voices) s += k + v.state; for (const k of pads.active.keys()) s += k; return `${s}${pads.rec}${pads.next.F?.set ?? ''}/${pads.next.P?.set ?? ''}` })
  const [jouer, setJouer] = useState(true), [sel, setSel] = useState<string | null>(null), [files, setFiles] = useState<File[] | null>(null), [cote, setCote] = useState(false), [hov, setHov] = useState(''), [, tick] = useState(0)
  const fileR = useRef<HTMLInputElement>(null), cv = useRef<HTMLCanvasElement>(null), scene = useRef<PadScene | null>(null), jouerR = useRef(jouer), selR = useRef(sel); jouerR.current = jouer; selR.current = sel
  const p = sel ? bank.pad(sel) : null, fondSel = p ? bank.isFond(p.id) : cote, listSel = fondSel ? b.fonds : b.sets, iSel = fondSel ? b.curF : b.cur, S = listSel[iSel], running = [...pads.voices.values()].filter((v) => v.state !== 'stop')
  const choose = (fond: boolean, i: number) => { const B = bank.get(), on = [...pads.voices.values()].some((v) => v.state !== 'stop'); setCote(fond); if (jouerR.current && on) void pads.launch(fond, i); else bank.set({ ...B, ...(fond ? { curF: i } : { cur: i }) }) }
  const pick = (h: PadHit) => { setSel(h.pad.id); setCote(h.fond); setJouer(false) }
  useEffect(() => {
    void pads.init()
    const s = new PadScene(cv.current!, { jouer: () => jouerR.current, selected: () => (jouerR.current ? null : selR.current), press: (h, d) => void pads.press(h.pad, d), select: pick, choose, play: () => void pads.toggle(), rec: () => pads.toggleRec(), hover: setHov })
    scene.current = s; if (import.meta.env.DEV) (window as unknown as { __pads: unknown }).__pads = { scene: s, pads, bank }
    return () => { s.dispose(); scene.current = null; pads.stopAll() }
  }, [])
  useEffect(() => { if (!pads.rec) return; const i = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(i) })
  useEffect(() => {
    const down = (e: KeyboardEvent, on: boolean) => {
      if ((e.target as HTMLElement).matches('input,select,textarea') || e.metaKey || e.ctrlKey || e.repeat) return
      if (on && e.code === 'Space') { e.preventDefault(); void pads.toggle(); return }
      if (on && /^Digit[1-8]$/.test(e.code)) { choose(e.shiftKey, +e.code.slice(5) - 1); return }
      const B = bank.get(), k = e.key.toLowerCase(); let i = LET_P.indexOf(k), c = i >= 0 ? B.sets[B.cur].pads[i] : null; if (!c) { i = LET_F.indexOf(k); c = i >= 0 ? B.fonds[B.curF].pads[i] : null }
      if (c && (c.src || c.mode === 'fx')) void pads.press(c, on)
    }
    const a = (e: KeyboardEvent) => down(e, true), z = (e: KeyboardEvent) => down(e, false); addEventListener('keydown', a); addEventListener('keyup', z); return () => { removeEventListener('keydown', a); removeEventListener('keyup', z) }
  }, [])
  const up = (m: Partial<Pad>) => { if (p) bank.upPad(p.id, m) }
  const upSet = (m: Partial<PadSet>) => { if (fondSel) bank.upFond(iSel, m); else bank.upSet(iSel, m) }
  const rec = pads.rec ? `${Math.floor((performance.now() - pads.recT) / 60000)}:${String(Math.floor((performance.now() - pads.recT) / 1000) % 60).padStart(2, '0')}` : 'Enregistrer'
  const addLib = (src: string) => { const t = p?.id ?? S.pads.find((x) => !x.src && x.mode !== 'fx')?.id; if (t) { void bank.assign(t, src); setSel(t) } }
  const drop = (e: React.DragEvent) => { e.preventDefault(); const h = scene.current?.padAt(e.clientX, e.clientY); if (!h) return; pick(h); if (e.dataTransfer.files.length) { setFiles([...e.dataTransfer.files]); return } const s = e.dataTransfer.getData('text/x-src'); if (s) void bank.assign(h.pad.id, s) }
  const rangee = (fond: boolean, list: PadSet[], cur: number, next: { set: number } | null) => <div className={`ppSets ${fond ? 'f' : ''}`}><b>{fond ? 'Fonds' : 'Pads'}</b>{list.map((s, i) => <div key={s.id} className={`ppSet ${cur === i ? 'on' : ''} ${next?.set === i ? 'wait' : ''}`}><button className="sv" onClick={() => { setCote(fond); bank.set({ ...bank.get(), ...(fond ? { curF: i } : { cur: i }) }) }}><small>{i + 1}</small>{s.nom}</button><button className="sl" onClick={() => void pads.launch(fond, i)} aria-label={`Lancer ${s.nom}`} title="Lancer à la prochaine mesure"><Play size={13} fill="currentColor" /></button></div>)}</div>
  return (
    <div className="pp">
      <div className="tb ppTb">
        <h1 className="ttl small">Les <em>Pads</em></h1>
        <button className={`bigPlay s ${running.length ? 'on' : ''}`} onClick={() => void pads.toggle()} aria-label={running.length ? 'Tout arrêter' : 'Lancer'}>{running.length ? <Square size={17} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</button>
        <div className="bpmBox s"><small>BPM</small><div><button className="ico" onClick={() => pads.setBpm(Math.max(60, b.bpm - 1))} aria-label="Baisser le tempo"><Minus size={14} /></button><input type="number" value={b.bpm} onChange={(e) => pads.setBpm(Math.min(220, Math.max(40, +e.target.value || 40)))} aria-label="Tempo commun" /><button className="ico" onClick={() => pads.setBpm(Math.min(220, b.bpm + 1))} aria-label="Augmenter le tempo"><Plus size={14} /></button></div></div>
        <label className="sel">Départ<select value={b.quant} onChange={(e) => bank.set({ ...b, quant: +e.target.value })}>{QS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
        <div className="seg2" role="group"><button className={jouer ? 'on' : ''} onClick={() => setJouer(true)}>Jouer</button><button className={!jouer ? 'on' : ''} onClick={() => setJouer(false)}>Préparer</button></div>
        <span className="tbMsg">{hov}</span>
        <button className={`tbtn rec ${pads.rec ? 'on' : ''}`} onClick={() => pads.toggleRec()} aria-pressed={pads.rec}>{pads.rec ? <Square size={13} fill="currentColor" /> : <Circle size={13} fill="currentColor" />} {rec}</button>
      </div>
      {rangee(true, b.fonds, b.curF, pads.next.F)}
      {rangee(false, b.sets, b.cur, pads.next.P)}
      <FondWave />
      <div className="ppMain">
        <div className="ppStage" onDragOver={(e) => e.preventDefault()} onDrop={drop}><canvas ref={cv} /></div>
        <aside className="ppSide">
          {jouer ? <>
            <h3>En direct</h3>
            <ul className="ppHelp"><li><b>À gauche, les fonds.</b> À droite, les pads. Chaque côté change de set sans couper l’autre.</li><li><b>Les chiffres 1 à 8</b> changent de set de pads. <b>Maj + chiffre</b> change de set de fonds, sur la prochaine mesure.</li><li><b>Lettres</b> : A à P pour les pads, T H J K L Y B N pour les fonds.</li><li><b>Les carrés FX</b> s’appliquent à tout ce qui tourne.</li><li><b>Espace</b> lance ou arrête tout, ensemble et au même tempo.</li></ul>
            <h3>Ce qui tourne</h3>
            <ul className="ppRun">{running.map((v) => <li key={v.pad.id}><i style={{ background: v.pad.color }} /><span>{v.pad.nom}</span><button className="tbtn" onClick={() => void pads.press(v.pad, true)}>Arrêter</button></li>)}{!running.length && <li className="vide">Rien pour l’instant.</li>}</ul>
          </> : <>
            <div className="ppSetEd"><label>{fondSel ? 'Nom du set de fonds' : 'Nom du set de pads'}<input value={S.nom} onChange={(e) => upSet({ nom: e.target.value })} /></label><button className="tbtn" onClick={() => { upSet({ pads: Array.from({ length: S.pads.length }, fondSel ? emptyFond : emptyPad) }); setSel(null) }}><Trash2 size={14} /> Vider</button></div>
            {p ? <div className="ppEd">
              <div className="row1"><input value={p.nom} onChange={(e) => up({ nom: e.target.value })} aria-label="Nom du carré" placeholder="Nom" /><div className="swatches">{COLORS.map((c) => <button key={c} style={{ background: c }} className={p.color === c ? 'on' : ''} onClick={() => up({ color: c })} aria-label="Couleur" />)}</div></div>
              <div className="seg2 wide" role="group">{([['boucle', 'Boucle'], ['coup', 'Coup'], ['fx', 'Effet']] as const).map(([m, n]) => <button key={m} className={p.mode === m ? 'on' : ''} onClick={() => up({ mode: m })}>{n}</button>)}</div>
              {p.mode === 'fx' ? <>
                <label className="fld">Effet<select value={p.fxT} onChange={(e) => up({ fxT: e.target.value as FxType, nom: FX_DEF[e.target.value as FxType].nom })}>{(Object.keys(FX_DEF) as FxType[]).filter((t) => t !== 'eq' && t !== 'comp').map((t) => <option key={t} value={t}>{FX_DEF[t].nom}</option>)}</select></label>
                <label className="fld">Dose<input type="range" min={0} max={1} step={0.01} value={p.fxDose} onChange={(e) => up({ fxDose: +e.target.value })} /></label>
                <div className="seg2 wide" role="group"><button className={p.fxHold ? 'on' : ''} onClick={() => up({ fxHold: true })}>Tant que j’appuie</button><button className={!p.fxHold ? 'on' : ''} onClick={() => up({ fxHold: false })}>Allumer, éteindre</button></div>
              </> : <>
                <div className="fld">Volume<VolBar value={p.vol} max={1.2} color={p.color} label="Volume du carré" onChange={(v) => up({ vol: v })} /></div>
                {p.mode === 'boucle' && <>
                  <div className="fld">Tempo du son<input type="number" step={0.5} value={p.bpm ?? ''} placeholder="—" onChange={(e) => up({ bpm: +e.target.value || null })} aria-label="Tempo du son" />{p.bpm && <button className="tbtn" onClick={() => pads.setBpm(p.bpm!)}>Tout à ce tempo</button>}</div>
                  <div className="fld">Groupe<div className="seg2">{[0, 1, 2, 3, 4].map((g) => <button key={g} className={p.groupe === g ? 'on' : ''} onClick={() => up({ groupe: g })}>{g || '—'}</button>)}</div></div>
                  <p className="muted hintS">Dans un groupe, lancer un carré arrête l’autre.</p>
                  <label className="chk"><input type="checkbox" checked={p.auto} onChange={(e) => up({ auto: e.target.checked })} /> Part quand on lance le set</label>
                </>}
                <button className="tbtn imp" onClick={() => fileR.current?.click()}><Upload size={14} /> Importer ici</button>
                <h3>Effets du carré</h3><FxRack fx={p.fx} onChange={(fx) => up({ fx })} />
              </>}
              <button className="tbtn" onClick={() => { bank.upPad(p.id, { ...(fondSel ? emptyFond() : emptyPad()), id: p.id }) }}><Trash2 size={14} /> Vider ce carré</button>
            </div> : <p className="muted">Choisis un carré sur la machine, puis un son ci-dessous.</p>}
            <input ref={fileR} type="file" accept="audio/*" hidden onChange={(e) => { if (e.target.files?.length) setFiles([...e.target.files]); e.target.value = '' }} />
            <div className="ppLib"><Bibliotheque compact onAdd={addLib} addLabel="Mettre sur le carré" /></div>
          </>}
        </aside>
      </div>
      {files && p && <Scanner action="Mettre sur le carré" files={files.slice(0, 1)} onClose={() => setFiles(null)} onDone={(s) => void bank.assign(p.id, `my:${s.id}`)} />}
    </div>
  )
}
