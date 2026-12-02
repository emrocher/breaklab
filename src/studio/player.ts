import { ctx, master, ready, reversed, normalize } from '../audio/engine'
import { FxChain } from '../audio/fx'
import { getSource } from '../audio/sources'
import { clipBeats, clipRate, studio, trackFx, STRIP0, type Clip, type Project, type Track, type Zone } from './project'

type ZN = { z: Zone; input: GainNode; dry: GainNode; send: GainNode; chain: FxChain; output: GainNode }
/** Suite d'effets qui ne s'ouvrent que pendant leur zone. La queue d'un écho continue après la fin de la zone. */
class ZoneRack {
  input: GainNode; output: GainNode; private list: ZN[] = []; private key = '\0'
  constructor(private c: BaseAudioContext) { this.input = c.createGain(); this.output = c.createGain(); this.input.connect(this.output) }
  sync(zones: Zone[], bpm: number) {
    const k = zones.map((z) => z.id).join()
    if (k !== this.key) {
      this.key = k; this.input.disconnect(); for (const n of this.list) { n.output.disconnect(); n.chain.dispose() }
      this.list = zones.map((z) => { const c = this.c, input = c.createGain(), dry = c.createGain(), send = c.createGain(), chain = new FxChain(c), output = c.createGain(); send.gain.value = 0; input.connect(dry); dry.connect(output); input.connect(send); send.connect(chain.input); chain.output.connect(output); return { z, input, dry, send, chain, output } })
      let a: AudioNode = this.input; for (const n of this.list) { a.connect(n.input); a = n.output } a.connect(this.output)
    }
    this.list.forEach((n, i) => { n.z = zones[i]; n.chain.sync(zones[i].fx, bpm) })
  }
  reset() { for (const n of this.list) { n.dry.gain.cancelScheduledValues(0); n.send.gain.cancelScheduledValues(0); n.dry.gain.value = 1; n.send.gain.value = 0 } }
  sched(bpm: number, from: number, end: number, when: number) {
    const T = (b: number) => when + (b - from) * 60 / bpm, swap = (n: ZN, on: boolean, t: number) => { n.dry.gain.setValueAtTime(on ? 1 : 0, t); n.dry.gain.linearRampToValueAtTime(on ? 0 : 1, t + 0.006); n.send.gain.setValueAtTime(on ? 0 : 1, t); n.send.gain.linearRampToValueAtTime(on ? 1 : 0, t + 0.006) }
    for (const n of this.list) { const { a, b } = n.z, inside = a <= from && from < b; n.dry.gain.setValueAtTime(inside ? 0 : 1, when); n.send.gain.setValueAtTime(inside ? 1 : 0, when); if (!inside && a > from && a < end) swap(n, true, T(a)); if (b > from && b < end && (inside || a > from) && a < end) swap(n, false, T(b)) }
  }
}
type TN = { chain: FxChain; rack: ZoneRack; vol: GainNode; pan: StereoPannerNode; bus: GainNode }
function trackNode(c: BaseAudioContext, dest: AudioNode): TN { const chain = new FxChain(c), rack = new ZoneRack(c), vol = c.createGain(), pan = c.createStereoPanner(), bus = c.createGain(); bus.connect(chain.input); chain.output.connect(rack.input); rack.output.connect(vol); vol.connect(pan); pan.connect(dest); return { chain, rack, vol, pan, bus } }
const gainOf = (p: Project, t: Track) => { const so = p.tracks.some((x) => x.solo); return t.mute || (so && !t.solo) ? 0 : t.vol }
function applyTrack(n: TN, p: Project, t: Track) { n.chain.sync(trackFx(t), p.bpm); n.rack.sync((p.zones ?? []).filter((z) => z.track === t.id), p.bpm); n.vol.gain.value = gainOf(p, t) * Math.pow(10, (t.st ?? STRIP0).gain / 20); n.pan.pan.value = t.pan }
const allZones = (p: Project) => (p.zones ?? []).filter((z) => z.track === null)

function place(c: BaseAudioContext, cl: Clip, buf: AudioBuffer, p: Project, dest: AudioNode, from: number, end: number, when: number) {
  const beat = 60 / p.bpm, rate = clipRate(cl, p.bpm), len = clipBeats(cl, p.bpm), a = Math.max(cl.start, from), z = Math.min(cl.start + len, end)
  if (z <= a) return null
  const s = c.createBufferSource(), g = c.createGain(), b = cl.rev ? reversed(buf) : buf, into = (a - cl.start) * beat * rate
  const offs = (cl.rev ? Math.max(0, buf.duration - cl.off - cl.dur) : cl.off) + into, wall = (z - a) * beat, t0 = when + (a - from) * beat, t1 = t0 + wall
  s.buffer = b; s.playbackRate.value = rate
  const loop = cl.off + cl.dur > buf.duration + 0.001 || offs >= buf.duration
  if (loop) { s.loop = true; s.loopStart = 0; s.loopEnd = buf.duration }
  const G = cl.gain, fi = cl.fi * beat, fo = cl.fo * beat, cs = t0 - (a - cl.start) * beat, ce = cs + len * beat, edge = 0.003
  g.gain.setValueAtTime(a > cl.start && fi <= (a - cl.start) * beat ? G : 0, t0)
  if (fi > 0 && t0 < cs + fi) g.gain.linearRampToValueAtTime(G, cs + fi); else g.gain.linearRampToValueAtTime(G, t0 + edge)
  if (fo > 0) { g.gain.setValueAtTime(G, Math.max(t0 + edge, ce - fo)); g.gain.linearRampToValueAtTime(0, ce) } else { g.gain.setValueAtTime(G, Math.max(t0 + edge, t1 - edge)); g.gain.linearRampToValueAtTime(0, t1) }
  s.connect(g); g.connect(dest); s.start(t0, loop ? offs % buf.duration : offs); s.stop(t1 + 0.01)
  return { s, g }
}

export const projectEnd = (p: Project) => p.clips.reduce((a, c) => Math.max(a, c.start + clipBeats(c, p.bpm)), 0)

export class Player {
  playing = false; private nodes = new Map<string, TN>(); private live: { s: AudioBufferSourceNode; g: GainNode }[] = []; private bufs = new Map<string, AudioBuffer>(); private from = 0; private t0 = 0; private key = ''; private un: (() => void) | null = null; private timer = 0
  head = 0
  private output = ctx.createGain(); private all = new ZoneRack(ctx)
  constructor() { this.output.connect(this.all.input); this.all.output.connect(master) }
  private apply(p: Project) { p.tracks.forEach((t) => applyTrack(this.node(t), p, t)); this.all.sync(allZones(p), p.bpm) }
  private async buffers(p: Project) { await Promise.all([...new Set(p.clips.map((c) => c.src))].map(async (s) => { if (!this.bufs.has(s)) this.bufs.set(s, await getSource(s)) })) }
  private node(t: Track) { let n = this.nodes.get(t.id); if (!n) { n = trackNode(ctx, this.output); this.nodes.set(t.id, n) } return n }
  private clear() { clearTimeout(this.timer); this.all.reset(); this.nodes.forEach((n) => n.rack.reset()); for (const x of this.live) { try { x.s.onended = null; x.s.stop() } catch { /* déjà fini */ } x.g.disconnect() } this.live = [] }
  private keyOf = (p: Project) => JSON.stringify([p.bpm, p.clips, p.loop, p.a, p.b, (p.zones ?? []).map((z) => [z.id, z.track, z.a, z.b])])
  private pass(p: Project, from: number, when: number) {
    const end = p.loop ? p.b : Infinity
    this.all.sched(p.bpm, from, end, when); this.nodes.forEach((n) => n.rack.sched(p.bpm, from, end, when))
    for (const c of p.clips) { const b = this.bufs.get(c.src); const n = this.nodes.get(c.track); if (b && n) { const r = place(ctx, c, b, p, n.bus, from, end, when); if (r) this.live.push(r) } }
    if (p.loop) { const nextAt = when + (p.b - from) * 60 / p.bpm; this.timer = window.setTimeout(() => { if (!this.playing) return; this.live = this.live.slice(-120); this.from = p.a; this.t0 = nextAt; this.pass(p, p.a, nextAt) }, Math.max(0, (nextAt - ctx.currentTime - 0.4) * 1000)) }
  }
  private async resched() { const p = studio.get(), b = this.pos(); await this.buffers(p); this.apply(p); this.clear(); this.from = p.loop && (b >= p.b || b < p.a) ? p.a : b; this.t0 = ctx.currentTime + 0.05; this.pass(p, this.from, this.t0) }
  pos() { if (!this.playing) return this.head; const p = studio.get(), t = Math.max(0, ctx.currentTime - this.t0); return this.from + t * p.bpm / 60 }
  async play(at: number) {
    await ready; void ctx.resume(); const p = studio.get(); await this.buffers(p); this.apply(p); this.clear()
    this.head = at; this.from = p.loop && (at >= p.b || at < p.a) ? p.a : at; this.t0 = ctx.currentTime + 0.06; this.playing = true; this.key = this.keyOf(p); this.pass(p, this.from, this.t0)
    this.un = studio.subscribe(() => { const q = studio.get(); this.apply(q); const k = this.keyOf(q); if (k !== this.key) { this.key = k; void this.resched() } })
  }
  stop() { if (this.playing) this.head = this.pos(); this.playing = false; this.un?.(); this.un = null; this.clear() }
  seek(b: number) { this.head = b; if (this.playing) { this.from = b; this.t0 = ctx.currentTime; void this.resched() } }
  dispose() { this.stop(); this.output.disconnect() }
}

export async function renderProject(p: Project) {
  const beat = 60 / p.bpm, end = projectEnd(p), tailed = end * beat + 1.5, c = new OfflineAudioContext(2, Math.ceil(tailed * ctx.sampleRate), ctx.sampleRate)
  await c.audioWorklet.addModule('/worklets/dsp.js')
  const lim = c.createDynamicsCompressor(); lim.threshold.value = -1.5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.09; lim.connect(c.destination)
  const all = new ZoneRack(c); all.output.connect(lim); all.sync(allZones(p), p.bpm); all.sched(p.bpm, 0, Infinity, 0)
  const so = new Map<string, TN>(); for (const t of p.tracks) { const n = trackNode(c, all.input); applyTrack(n, p, t); n.rack.sched(p.bpm, 0, Infinity, 0); so.set(t.id, n) }
  for (const cl of p.clips) { const b = await getSource(cl.src), n = so.get(cl.track); if (n) place(c, cl, b, p, n.bus, 0, Infinity, 0) }
  return normalize(await c.startRendering(), 0.95)
}
