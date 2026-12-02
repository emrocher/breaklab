export const ctx = new AudioContext({ latencyHint: 'interactive' })
export const ready = ctx.audioWorklet.addModule('/worklets/dsp.js')

export const master = ctx.createGain()
const limiter = ctx.createDynamicsCompressor()
limiter.threshold.value = -1.5; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.002; limiter.release.value = 0.09
export const analyser = ctx.createAnalyser(); analyser.fftSize = 2048
export const recordDest = ctx.createMediaStreamDestination()
master.connect(limiter); limiter.connect(analyser); analyser.connect(ctx.destination); limiter.connect(recordDest)

const wake = () => { if (ctx.state !== 'running') void ctx.resume() }
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, wake, { capture: true })

/** Écoute d'un son à part, utilisée par la bibliothèque. Un seul à la fois. */
let cur: { s: AudioBufferSourceNode; id: string; onEnd?: () => void } | null = null
const previewGain = ctx.createGain(); previewGain.gain.value = 0.9; previewGain.connect(master)
export function stopPreview() { if (cur) { const c = cur; cur = null; c.s.onended = null; try { c.s.stop() } catch { /* déjà arrêté */ } c.onEnd?.() } }
export function preview(id: string, buf: AudioBuffer, opt: { rate?: number; loop?: boolean; vol?: number; onEnd?: () => void } = {}) {
  stopPreview()
  const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = opt.vol ?? 1; s.buffer = buf; s.playbackRate.value = opt.rate ?? 1; s.loop = !!opt.loop; s.connect(g); g.connect(previewGain)
  s.start(); cur = { s, id, onEnd: opt.onEnd }
  s.onended = () => { if (cur?.s === s) { cur = null; opt.onEnd?.() } }
}
export function setPreviewRate(r: number) { if (cur) cur.s.playbackRate.value = r }
export const previewing = () => cur?.id ?? null

export function normalize(b: AudioBuffer, peak = 0.95) {
  let m = 0; for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > m) m = v } }
  if (m > 0) { const g = peak / m; for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= g } }
  return b
}

const peaksCache = new WeakMap<AudioBuffer, Float32Array>()
/** Enveloppe du son sur 4000 points, pour dessiner les formes d'onde. */
export function peaks(b: AudioBuffer) {
  let p = peaksCache.get(b); if (p) return p
  const N = 4000, d = b.getChannelData(0), e = b.numberOfChannels > 1 ? b.getChannelData(1) : d, step = Math.max(1, d.length / N)
  p = new Float32Array(N)
  for (let i = 0; i < N; i++) { let m = 0; const a = Math.floor(i * step), z = Math.min(d.length, Math.floor((i + 1) * step)); for (let k = a; k < z; k += 7) { const v = Math.max(Math.abs(d[k]), Math.abs(e[k])); if (v > m) m = v } p[i] = m }
  peaksCache.set(b, p); return p
}

const revCache = new WeakMap<AudioBuffer, AudioBuffer>()
export function reversed(b: AudioBuffer) {
  let r = revCache.get(b); if (r) return r
  r = new AudioBuffer({ length: b.length, numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate })
  for (let c = 0; c < b.numberOfChannels; c++) { const a = new Float32Array(b.getChannelData(c)); a.reverse(); r.copyToChannel(a, c) }
  revCache.set(b, r); return r
}

export function toWav(b: AudioBuffer) {
  const ch = Math.min(2, b.numberOfChannels), n = b.length, out = new DataView(new ArrayBuffer(44 + n * ch * 2))
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)) }
  str(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true)
  out.setUint32(24, b.sampleRate, true); out.setUint32(28, b.sampleRate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * ch * 2, true)
  const cs = Array.from({ length: ch }, (_, c) => b.getChannelData(c)); let o = 44
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, cs[c][i])); out.setInt16(o, v * 32767, true); o += 2 }
  return new Blob([out.buffer], { type: 'audio/wav' })
}
