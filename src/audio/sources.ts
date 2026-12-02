import { ctx } from './engine'
import { getLoop, LOOPS } from './loops'
import { getShot, SHOTS } from './oneshots'
import { getSon } from '../store/db'

const my = new Map<string, Promise<AudioBuffer>>()
export function getSource(id: string): Promise<AudioBuffer> {
  const [t, x] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)]
  if (t === 'loop') return getLoop(x)
  if (t === 'shot') return getShot(x)
  let p = my.get(x)
  if (!p) { p = getSon(x).then(async (s) => { if (!s) throw new Error('Ce son n’existe plus'); return ctx.decodeAudioData(await s.blob.arrayBuffer()) }); my.set(x, p) }
  return p
}
export type Meta = { nom: string; bpm: number | null; key: string | null; beat0: number }
export async function sourceMeta(id: string): Promise<Meta> {
  const x = id.slice(id.indexOf(':') + 1)
  if (id.startsWith('loop:')) { const l = LOOPS.find((a) => a.id === x)!; return { nom: l.nom + (l.key ? ` ${l.key}` : ''), bpm: l.bpm, key: l.key, beat0: 0 } }
  if (id.startsWith('shot:')) { const s = SHOTS.find((a) => a.id === x)!; return { nom: s.nom, bpm: null, key: s.key ?? null, beat0: 0 } }
  const s = await getSon(x); return { nom: s?.nom ?? 'Son', bpm: s?.bpm ?? null, key: s?.key ?? null, beat0: s?.beat0 ?? 0 }
}
