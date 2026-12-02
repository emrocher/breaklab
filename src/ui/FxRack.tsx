import { Power, X } from 'lucide-react'
import { FX_DEF, newFx, type FxState, type FxType, type Param } from '../audio/fx'

const toS = (p: Param, v: number) => p.log ? Math.log(v / p.min) / Math.log(p.max / p.min) : (v - p.min) / (p.max - p.min)
const fromS = (p: Param, s: number) => { const v = p.log ? p.min * Math.pow(p.max / p.min, s) : p.min + s * (p.max - p.min); return p.step ? Math.round(v / p.step) * p.step : v }
const aff = (p: Param, v: number) => p.k === 'beats' ? `${v} t` : p.k === 'mix' || p.k === 'depth' && p.max === 1 ? `${Math.round(v * 100)} %` : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v < 1 ? v.toFixed(2) : `${Math.round(v * 10) / 10}`

export function FxRack({ fx, onChange }: { fx: FxState[]; onChange: (f: FxState[], commit: boolean) => void }) {
  const up = (id: string, m: Partial<FxState>, commit = true) => onChange(fx.map((f) => (f.id === id ? { ...f, ...m } : f)), commit)
  return (
    <div className="rack">
      {fx.map((f) => (
        <div key={f.id} className={`fxc ${f.on ? '' : 'off'}`}>
          <header><button className={`pow ${f.on ? 'on' : ''}`} onClick={() => up(f.id, { on: !f.on })} aria-label={`${f.on ? 'Couper' : 'Activer'} ${FX_DEF[f.type].nom}`} aria-pressed={f.on}><Power size={13} /></button><b>{FX_DEF[f.type].nom}</b><button className="x" onClick={() => onChange(fx.filter((x) => x.id !== f.id), true)} aria-label={`Retirer ${FX_DEF[f.type].nom}`}><X size={14} /></button></header>
          {FX_DEF[f.type].params.map((p) => (
            <label key={p.k}><span>{p.nom}</span><input type="range" min={0} max={1} step={0.002} value={toS(p, f.p[p.k])} onChange={(e) => up(f.id, { p: { ...f.p, [p.k]: fromS(p, +e.target.value) } }, false)} /><em>{aff(p, f.p[p.k])}</em></label>
          ))}
        </div>
      ))}
      <label className="fxAdd"><span>Ajouter un effet</span>
        <select value="" onChange={(e) => { if (e.target.value) onChange([...fx, newFx(e.target.value as FxType)], true) }}><option value="">Choisir…</option>{(Object.keys(FX_DEF) as FxType[]).map((t) => <option key={t} value={t}>{FX_DEF[t].nom}</option>)}</select>
      </label>
    </div>
  )
}
