import { ctx, master, ready, normalize } from '../audio/engine'
import { FxChain } from '../audio/fx'
import { getSource } from '../audio/sources'
import { beat, type Pattern, type Row } from './store'

export const VEL = [0, 0.8, 1, 0.4]
const audible = (p: Pattern) => { const so = p.rows.some((r) => r.solo); return (r: Row) => !r.mute && (!so || r.solo) }

function hit(c: BaseAudioContext, buf: AudioBuffer, r: Row, n: number, t: number, dest: AudioNode) {
  const s = c.createBufferSource(), g = c.createGain(), pn = c.createStereoPanner()
  s.buffer = buf; s.playbackRate.value = Math.pow(2, (r.pitch + r.notes[n]) / 12); g.gain.value = r.vol * (r.vels[n] ?? VEL[r.steps[n]]); pn.pan.value = r.pan
  s.connect(g); g.connect(pn); pn.connect(dest); s.start(t); return s
}
const load = async (p: Pattern) => { const m = new Map<string, AudioBuffer>(); await Promise.all(p.rows.map(async (r) => { m.set(r.src, await getSource(`shot:${r.src}`)) })); return m }

export class BeatPlayer {
  playing = false; private chain = new FxChain(ctx); private step = 0; private next = 0; private id = 0; private bufs = new Map<string, AudioBuffer>(); private q: { t: number; s: number }[] = []; private un: (() => void) | null = null
  constructor() { this.chain.output.connect(master) }
  async start() {
    await ready; void ctx.resume(); this.bufs = await load(beat.get()); this.chain.sync(beat.get().fx, beat.get().bpm)
    this.un = beat.subscribe(() => { this.chain.sync(beat.get().fx, beat.get().bpm); void load(beat.get()).then((m) => { this.bufs = m }) })
    this.step = 0; this.next = ctx.currentTime + 0.08; this.playing = true; this.tick()
  }
  private tick = () => {
    if (!this.playing) return
    const p = beat.get(), dur = 60 / p.bpm / 4, on = audible(p)
    while (this.next < ctx.currentTime + 0.14) {
      const n = this.step % (p.bars * 16), t = this.next + (n % 2 ? p.swing * dur : 0)
      for (const r of p.rows) { const lv = r.steps[n]; const b = this.bufs.get(r.src); if (lv && b && on(r)) hit(ctx, b, r, n, t, this.chain.input) }
      this.q.push({ t, s: n }); this.next += dur; this.step = n + 1
    }
    this.id = window.setTimeout(this.tick, 25)
  }
  stop() { this.playing = false; clearTimeout(this.id); this.q = []; this.un?.(); this.un = null }
  /** Étape affichée maintenant, ou -1. */
  now() { const t = ctx.currentTime - (ctx.outputLatency || 0); while (this.q.length > 1 && this.q[1].t <= t) this.q.shift(); return this.q[0] && this.q[0].t <= t ? this.q[0].s : -1 }
  dispose() { this.stop(); this.chain.dispose() }
}

export async function renderBeat(p: Pattern) {
  const dur = 60 / p.bpm / 4, len = p.bars * 16 * dur, c = new OfflineAudioContext(2, Math.round(len * ctx.sampleRate), ctx.sampleRate)
  await c.audioWorklet.addModule('/worklets/dsp.js')
  const ch = new FxChain(c); ch.sync(p.fx, p.bpm); ch.output.connect(c.destination)
  const bufs = await load(p), on = audible(p)
  for (let n = 0; n < p.bars * 16; n++) for (const r of p.rows) { const lv = r.steps[n], b = bufs.get(r.src); if (lv && b && on(r)) hit(c, b, r, n, n * dur + (n % 2 ? p.swing * dur : 0), ch.input) }
  return normalize(await c.startRendering(), 0.92)
}
