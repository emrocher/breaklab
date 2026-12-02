import { kvGet, kvSet, uid } from '../store/db'
import type { FxState, FxType } from '../audio/fx'
import { LOOPS } from '../audio/loops'
import { sourceMeta } from '../audio/sources'

export type Pad = { id: string; src: string | null; nom: string; mode: 'boucle' | 'coup' | 'fx'; bpm: number | null; beat0: number; vol: number; groupe: number; auto: boolean; fx: FxState[]; fxT: FxType; fxHold: boolean; fxDose: number; color: string }
export type PadSet = { id: string; nom: string; bpm: number; pads: Pad[] }
export type Bank = { bpm: number; quant: number; cur: number; sets: PadSet[]; curF: number; fonds: PadSet[]; vol: number; volF: number; volP: number }

const C = { br: '#39ff14', ba: '#ff2bd6', st: '#19e3ff', sh: '#ffd400', fx: '#ff7a00' }
export const COLORS = ['#39ff14', '#ff2bd6', '#19e3ff', '#ffd400', '#ff7a00', '#8a7bff']
export const emptyPad = (): Pad => ({ id: uid(), src: null, nom: '', mode: 'boucle', bpm: null, beat0: 0, vol: 0.85, groupe: 0, auto: false, fx: [], fxT: 'delay', fxHold: true, fxDose: 0.5, color: C.br })
const noms: Record<string, string> = { delay: 'Écho', filter: 'Passe-bas', hp: 'Passe-haut', gate: 'Hachoir', reverb: 'Réverb', dubecho: 'Écho dub', crush: 'Crush', flanger: 'Flanger' }
function demo(nom: string, genre: string, bpm: number, fx: FxType[], sh: [string, string][]): PadSet {
  const L = LOOPS.filter((l) => l.genre === genre), key = L.find((l) => l.kind === 'bass')?.key
  const pick = (k: string[], n: number, sameKey: boolean) => L.filter((l) => k.includes(l.kind) && (!sameKey || !key || l.key === key)).slice(0, n)
  let br = pick(['break'], 4, false), ba = pick(['bass'], 4, true); if (ba.length < 4) ba = [...ba, ...pick(['bass'], 8, false).filter((x) => !ba.includes(x))].slice(0, 4)
  let st = pick(['stab', 'pad'], 2, true); if (st.length < 2) st = [...st, ...pick(['stab', 'pad'], 4, false).filter((x) => !st.includes(x))].slice(0, 2)
  const P = (l: (typeof L)[number] | undefined, g: number, color: string, auto = false): Pad => l ? { ...emptyPad(), src: `loop:${l.id}`, nom: l.nom + (l.key ? ` ${l.key}` : ''), bpm: l.bpm, groupe: g, auto, color } : emptyPad()
  br = [...br]; const pads = [0, 1, 2, 3].map((i) => P(br[i], 1, C.br, i === 0)).concat([0, 1, 2, 3].map((i) => P(ba[i], 2, C.ba, i === 0)), [0, 1].map((i) => P(st[i], 3, C.st)), sh.map(([s, n]) => ({ ...emptyPad(), src: `shot:${s}`, nom: n, mode: 'coup' as const, color: C.sh })), fx.map((t) => ({ ...emptyPad(), mode: 'fx' as const, fxT: t, nom: noms[t] ?? t, color: C.fx })))
  return { id: uid(), nom, bpm, pads }
}
export const emptyFond = (): Pad => ({ ...emptyPad(), groupe: 1, color: '#8a7bff' })
function fond(nom: string, genre: string, bpm: number): PadSet {
  const L = LOOPS.filter((l) => l.genre === genre && (l.kind === 'pad' || l.kind === 'stab')), key = L.find((l) => l.kind === 'pad')?.key, tri = [...L].sort((a, b) => Number(b.key === key) - Number(a.key === key) || Number(b.kind === 'pad') - Number(a.kind === 'pad')).slice(0, 8)
  return { id: uid(), nom, bpm, pads: Array.from({ length: 8 }, (_, i) => { const l = tri[i]; return l ? { ...emptyFond(), src: `loop:${l.id}`, nom: l.nom + (l.key ? ` ${l.key}` : ''), bpm: l.bpm, auto: i === 0, color: l.kind === 'pad' ? '#8a7bff' : '#19e3ff' } : emptyFond() }) }
}
const blankF = (i: number): PadSet => ({ id: uid(), nom: `Fonds ${i}`, bpm: 170, pads: Array.from({ length: 8 }, emptyFond) })
const blank = (i: number): PadSet => ({ id: uid(), nom: `Set ${i}`, bpm: 170, pads: Array.from({ length: 16 }, emptyPad) })
const initial = (): Bank => ({ bpm: 170, quant: 4, cur: 0, curF: 0, vol: 0.9, volF: 0.85, volP: 0.85, fonds: [fond('Jungle', 'Jungle', 170), fond('DnB', 'DnB', 174), fond('Dub', 'Dub', 74), fond('Techno', 'Techno', 134), fond('House', 'House', 124), blankF(6), blankF(7), blankF(8)], sets: [
  demo('Jungle', 'Jungle', 170, ['delay', 'filter', 'gate', 'reverb'], [['sy-horn', 'Corne'], ['sy-siren', 'Sirène']]),
  demo('DnB', 'DnB', 174, ['delay', 'hp', 'crush', 'flanger'], [['sy-impact', 'Impact'], ['sy-rewind', 'Rewind']]),
  demo('Dub', 'Dub', 74, ['dubecho', 'reverb', 'filter', 'gate'], [['sy-siren', 'Sirène'], ['sp-vinyl_scratch', 'Scratch']]),
  demo('Techno', 'Techno', 134, ['delay', 'filter', 'gate', 'crush'], [['sy-impact', 'Impact'], ['sy-riser', 'Montée']]),
  demo('House', 'House', 124, ['delay', 'filter', 'hp', 'reverb'], [['sy-revcym', 'Cymbale'], ['sy-riser', 'Montée']]),
  blank(6), blank(7), blank(8),
] })

let b: Bank = initial(); const subs = new Set<() => void>(); let t = 0
export const bank = {
  get: () => b, subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f) } },
  set(n: Bank) { b = n; subs.forEach((f) => f()); clearTimeout(t); t = window.setTimeout(() => void kvSet('pads', b), 400) },
  isFond(id: string) { return b.fonds.some((s) => s.pads.some((p) => p.id === id)) },
  pad(id: string) { for (const s of [...b.sets, ...b.fonds]) { const p = s.pads.find((x) => x.id === id); if (p) return p } return null },
  upPad(id: string, m: Partial<Pad>) { const f = (l: PadSet[]) => l.map((s) => (s.pads.some((p) => p.id === id) ? { ...s, pads: s.pads.map((p) => (p.id === id ? { ...p, ...m } : p)) } : s)); bank.set({ ...b, sets: f(b.sets), fonds: f(b.fonds) }) },
  upSet(i: number, m: Partial<PadSet>) { bank.set({ ...b, sets: b.sets.map((s, k) => (k === i ? { ...s, ...m } : s)) }) },
  upFond(i: number, m: Partial<PadSet>) { bank.set({ ...b, fonds: b.fonds.map((s, k) => (k === i ? { ...s, ...m } : s)) }) },
  async assign(id: string, src: string) { const m = await sourceMeta(src), shot = src.startsWith('shot:'); bank.upPad(id, { src, nom: m.nom, bpm: m.bpm, beat0: m.beat0, mode: shot ? 'coup' : 'boucle' }) },
  async restore() { const s = await kvGet<Bank>('pads'); if (s?.sets) { b = { ...initial(), ...s }; subs.forEach((f) => f()) } },
}
void bank.restore()
