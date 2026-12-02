import { kvGet, kvSet, putProjet, uid } from '../store/db'
import { getSource, sourceMeta } from '../audio/sources'
import type { FxState } from '../audio/fx'

export type Strip = { gain: number; low: number; mid: number; high: number; rev: number; echo: number }
export const STRIP0: Strip = { gain: 0, low: 0, mid: 0, high: 0, rev: 0, echo: 0 }
export type Track = { id: string; nom: string; color: string; vol: number; pan: number; mute: boolean; solo: boolean; fx: FxState[]; st?: Strip }
/** Effet posé sur une partie du temps. track à null : tout le son. */
export type Zone = { id: string; track: string | null; a: number; b: number; fx: FxState[] }
export type Clip = { id: string; track: string; src: string; nom: string; start: number; off: number; dur: number; sync: boolean; srcBpm: number | null; rate: number; rev: boolean; gain: number; fi: number; fo: number }
export type Project = { id: string; nom: string; bpm: number; tracks: Track[]; clips: Clip[]; loop: boolean; a: number; b: number; zones?: Zone[] }

const COL = ['#39ff14', '#ff2bd6', '#19e3ff', '#ffd400', '#ff7a00', '#8a7bff', '#ff7ae0', '#a7ff3a']
export const newTrack = (i: number): Track => ({ id: uid(), nom: `Piste ${i + 1}`, color: COL[i % COL.length], vol: 0.85, pan: 0, mute: false, solo: false, fx: [] })
export const empty = (): Project => ({ id: uid(), nom: 'Mon morceau', bpm: 174, tracks: [0, 1, 2, 3].map(newTrack), clips: [], loop: false, a: 0, b: 16 })

let p: Project = empty(); let past: Project[] = []; let fut: Project[] = []
const subs = new Set<() => void>(); let t = 0
const emit = () => { subs.forEach((f) => f()); clearTimeout(t); t = window.setTimeout(() => void kvSet('projet', p), 500) }
/** Réglages rapides de la piste, traduits en effets ; les effets ajoutés à la main se placent entre les deux. */
export function trackFx(t: Track): FxState[] {
  const s = t.st ?? STRIP0, pre: FxState[] = [], post: FxState[] = []
  if (s.low || s.mid || s.high) pre.push({ id: 'st-eq', type: 'eq', on: true, p: { low: s.low, mid: s.mid, high: s.high } })
  if (s.echo > 0) post.push({ id: 'st-echo', type: 'delay', on: true, p: { beats: 0.75, fb: 0.45, tone: 3500, mix: s.echo } })
  if (s.rev > 0) post.push({ id: 'st-rev', type: 'reverb', on: true, p: { size: 2.4, mix: s.rev } })
  return [...pre, ...t.fx, ...post]
}
export const clipRate = (c: Clip, bpm: number) => (c.sync && c.srcBpm ? bpm / c.srcBpm : c.rate)
export const clipBeats = (c: Clip, bpm: number) => (c.dur / clipRate(c, bpm)) * (bpm / 60)
export const studio = {
  get: () => p, subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f) } },
  /** Change avec annulation possible. */
  commit(n: Project) { past.push(p); if (past.length > 60) past.shift(); fut = []; p = n; emit() },
  /** Change sans annulation, pour les glissements en cours. */
  live(n: Project) { p = n; emit() },
  mark() { past.push(p); if (past.length > 60) past.shift(); fut = [] },
  undo() { const x = past.pop(); if (x) { fut.push(p); p = x; emit() } }, redo() { const x = fut.pop(); if (x) { past.push(p); p = x; emit() } },
  load(n: Project) { past = []; fut = []; p = n; emit() },
  async restore() { const s = await kvGet<Project>('projet'); if (s?.tracks) { p = s; subs.forEach((f) => f()) } },
}
void studio.restore()

/** Ouvre un projet gardé. Le morceau en cours est rangé d'abord pour ne rien perdre. */
export async function ouvrirProjet(n: Project) {
  const q = studio.get(); if (q.id === n.id) return
  if (q.clips.length || q.zones?.length) await putProjet({ id: q.id, nom: q.nom, data: q, updated: Date.now() })
  studio.load(n)
}

export async function addClip(src: string, trackId?: string, beat?: number) {
  const [b, m] = await Promise.all([getSource(src), sourceMeta(src)]); const cur = studio.get()
  const isLoop = src.startsWith('loop:')
  let bpm = cur.bpm
  const track = trackId ?? cur.tracks.find((tr) => !cur.clips.some((c) => c.track === tr.id))?.id ?? cur.tracks[0].id
  if (src.startsWith('my:') && !cur.clips.length && m.bpm) bpm = m.bpm
  const at = beat ?? cur.clips.filter((c) => c.track === track).reduce((a, c) => Math.max(a, c.start + clipBeats(c, cur.bpm)), 0)
  const c: Clip = { id: uid(), track, src, nom: m.nom, start: at, off: 0, dur: b.duration, sync: isLoop, srcBpm: m.bpm, rate: 1, rev: false, gain: 1, fi: 0, fo: 0 }
  studio.commit({ ...cur, bpm, clips: [...cur.clips, c] })
  return c
}
