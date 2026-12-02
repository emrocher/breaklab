import { ctx, master, ready, recordDest } from '../audio/engine'
import { FxChain, fxPreset, type FxState } from '../audio/fx'
import { getSource } from '../audio/sources'
import { putSon, uid } from '../store/db'
import { bank, type Pad, type PadSet } from './store'

export type FondCourant = { id: string; nom: string; color: string; buf: AudioBuffer; start: number; len: number; phase: number; bars: number; waiting: boolean; next: { nom: string; beats: number } | null }
type Voice = { end?: number; fond: boolean; pad: Pad; src: AudioBufferSourceNode; g: GainNode; chain: FxChain; state: 'wait' | 'play' | 'stop'; t: number; len: number; timer: number }

/** Écart de vitesse, ramené en demi-temps ou double-temps quand le son est très loin du tempo commun. */
function vitesse(bpm: number, src: number | null) { if (!src) return 1; let r = bpm / src; while (r > 1.5) r /= 2; while (r < 0.67) r *= 2; return r }

class PadEngine {
  voices = new Map<string, Voice>(); active = new Map<string, FxState>(); t0: number | null = null; rec = false; recT = 0; next: { F: { set: number; at: number } | null; P: { set: number; at: number } | null } = { F: null, P: null }; meter = ctx.createAnalyser()
  private bus = ctx.createGain(); private busF = ctx.createGain(); private busP = ctx.createGain(); private chain: FxChain | null = null; private buf = new Map<string, AudioBuffer>(); private subs = new Set<() => void>(); private mr: MediaRecorder | null = null; private chunks: Blob[] = []
  constructor() { this.meter.fftSize = 512; this.busF.connect(this.bus); this.busP.connect(this.bus); this.bus.connect(this.meter); this.levels() }
  private levels() { const B = bank.get(), t = ctx.currentTime; this.bus.gain.setTargetAtTime(B.vol, t, 0.01); this.busF.gain.setTargetAtTime(B.volF, t, 0.01); this.busP.gain.setTargetAtTime(B.volP, t, 0.01) }
  onChange = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  private ping() { this.subs.forEach((f) => f()) }
  async init() { await ready; if (!this.chain) { this.chain = new FxChain(ctx); this.bus.connect(this.chain.input); this.chain.output.connect(master); bank.subscribe(() => this.live()) } void this.preload() }
  async preload() { const B = bank.get(); for (const s of [...B.sets, ...B.fonds]) for (const p of s.pads) if (p.src && !this.buf.has(p.src)) { try { this.buf.set(p.src, await getSource(p.src)) } catch { /* son supprimé */ } } }
  private rate(p: Pad) { return vitesse(bank.get().bpm, p.bpm) }
  private live() { this.levels(); const bpm = bank.get().bpm; for (const v of this.voices.values()) { const p = bank.pad(v.pad.id); if (!p) continue; v.pad = p; v.g.gain.setTargetAtTime(p.vol, ctx.currentTime, 0.01); v.chain.sync(p.fx, bpm); if (v.state !== 'stop') v.src.playbackRate.setTargetAtTime(this.rate(p), ctx.currentTime, 0.005) } this.applyFx() }
  private applyFx() { this.chain?.sync([...this.active.values()], bank.get().bpm) }
  private boundary() { const { bpm, quant } = bank.get(), now = ctx.currentTime + 0.05; if (this.t0 === null || !this.voices.size) { this.t0 = now; return now } if (!quant) return now; const d = quant * 60 / bpm; return this.t0 + Math.ceil((now - this.t0) / d) * d }
  setBpm(n: number) { const old = bank.get().bpm; if (this.t0 !== null && old !== n) { const beat = (ctx.currentTime - this.t0) * old / 60; this.t0 = ctx.currentTime - beat * 60 / n } const B = bank.get(), up = (l: PadSet[], c: number) => l.map((s, i) => (i === c ? { ...s, bpm: n } : s)); bank.set({ ...B, bpm: n, sets: up(B.sets, B.cur), fonds: up(B.fonds, B.curF) }) }
  beatNow() { return this.t0 === null || !this.voices.size ? -1 : Math.max(0, Math.floor((ctx.currentTime - this.t0) * bank.get().bpm / 60) % 4) }
  phase(id: string) { const v = this.voices.get(id); if (!v || v.state === 'wait') return -1; const l = v.len / this.rate(v.pad); return l > 0 ? (((ctx.currentTime - v.t) % l) + l) % l / l : -1 }
  /** Le fond qu'on entend, ou à défaut celui qui va démarrer. */
  fondCourant(): FondCourant | null {
    const now = ctx.currentTime, l = [...this.voices.values()].filter((v) => v.fond), recent = (a: Voice, b: Voice) => b.t - a.t, on = l.filter((v) => v.t <= now && (v.state === 'play' || (v.state === 'stop' && (v.end ?? 0) > now))).sort(recent)[0], nx = l.filter((v) => v.state === 'wait' && v.t > now).sort(recent)[0], v = on ?? nx
    if (!v || !v.src.buffer) return null
    const B = bank.get(), real = v.len / this.rate(v.pad), l2 = real > 0 ? ((now - v.t) % real + real) % real / real : 0
    return { id: v.pad.id + v.t, nom: v.pad.nom, color: v.pad.color, buf: v.src.buffer, start: v.pad.beat0, len: v.len, phase: on ? l2 : 0, bars: Math.max(1, Math.round(real * B.bpm / 240)), waiting: !on, next: on && nx ? { nom: nx.pad.nom, beats: Math.max(1, Math.ceil((nx.t - now) * B.bpm / 60)) } : null }
  }
  private async get(p: Pad) { let b = this.buf.get(p.src!); if (!b) { b = await getSource(p.src!); this.buf.set(p.src!, b) } return b }
  private spawn(p: Pad, b: AudioBuffer, when: number) {
    const loop = p.mode === 'boucle', s = ctx.createBufferSource(), g = ctx.createGain(), chain = new FxChain(ctx); s.buffer = b; s.playbackRate.value = this.rate(p); g.gain.value = p.vol; chain.sync(p.fx, bank.get().bpm); s.connect(g); g.connect(chain.input); const fond = bank.isFond(p.id); chain.output.connect(fond ? this.busF : this.busP)
    let len = b.duration - p.beat0
    if (loop) { if (p.bpm) { const bar = 240 / p.bpm, n = Math.floor(len / bar + 0.02); if (n >= 1) len = Math.min(len, n * bar) } s.loop = true; s.loopStart = p.beat0; s.loopEnd = p.beat0 + len }
    s.start(when, p.beat0)
    const v: Voice = { fond, pad: p, src: s, g, chain, state: 'wait', t: when, len, timer: window.setTimeout(() => { if (this.voices.get(p.id) === v) { v.state = 'play'; this.ping() } }, Math.max(0, (when - ctx.currentTime) * 1000)) }
    s.onended = () => { g.disconnect(); chain.dispose(); clearTimeout(v.timer); if (this.voices.get(p.id) === v) { this.voices.delete(p.id); this.ping() } }
    return v
  }
  private halt(v: Voice, when: number) { v.state = 'stop'; const t = Math.max(when, ctx.currentTime + 0.01); v.end = t; v.g.gain.cancelScheduledValues(t - 0.008); v.g.gain.setValueAtTime(v.pad.vol, t - 0.008); v.g.gain.linearRampToValueAtTime(0, t + 0.012); v.src.stop(t + 0.03) }
  async press(p: Pad, down: boolean) {
    if (p.mode === 'fx') { if (p.fxHold) { if (down) this.active.set(p.id, fxPreset(p.fxT, p.fxDose, p.id)); else this.active.delete(p.id) } else if (down) { if (this.active.has(p.id)) this.active.delete(p.id); else this.active.set(p.id, fxPreset(p.fxT, p.fxDose, p.id)) } await this.init(); this.applyFx(); this.ping(); return }
    if (!down || !p.src) return
    await this.init(); void ctx.resume(); const b = await this.get(p), cur = this.voices.get(p.id)
    if (p.mode === 'coup') { if (cur) this.halt(cur, ctx.currentTime); if (this.t0 === null) this.t0 = ctx.currentTime; this.voices.set(p.id, this.spawn(p, b, ctx.currentTime + 0.005)); this.ping(); return }
    const when = this.boundary()
    if (cur) { if (cur.state === 'wait') { clearTimeout(cur.timer); this.halt(cur, ctx.currentTime) ; this.voices.delete(p.id) } else this.halt(cur, when); this.ping(); return }
    if (p.groupe) { const fond = bank.isFond(p.id); for (const v of this.voices.values()) if (v.fond === fond && v.pad.groupe === p.groupe && v.pad.mode === 'boucle' && v.state !== 'stop') this.halt(v, when) }
    this.voices.set(p.id, this.spawn(p, b, when)); this.ping()
  }
  /** Passe à un autre set de fonds ou de pads, sur la prochaine mesure, sans toucher à l'autre côté. */
  async launch(fond: boolean, i: number, force?: { at: number; bpm: number }) {
    await this.init(); void ctx.resume(); const B = bank.get(), s = (fond ? B.fonds : B.sets)[i], autos = s.pads.filter((p) => p.auto && p.src && p.mode === 'boucle'), side = fond ? 'F' as const : 'P' as const
    await Promise.all(autos.map((p) => this.get(p)))
    const running = [...this.voices.values()].filter((v) => v.state !== 'stop'), same = running.filter((v) => v.fond === fond), other = running.length > same.length
    let when = force?.at ?? ctx.currentTime + 0.05
    if (!force && running.length && this.t0 !== null) { const d = Math.max(B.quant, 1) * 60 / B.bpm; when = this.t0 + Math.ceil((when - this.t0) / d) * d }
    const bpm = force?.bpm ?? (other ? B.bpm : s.bpm)
    if (this.t0 === null || !running.length) this.t0 = when
    if (autos.length) same.forEach((v) => this.halt(v, when))
    this.next[side] = { set: i, at: when }; this.ping()
    autos.forEach((p) => { const prev = this.voices.get(p.id); if (prev) prev.src.onended = () => { prev.g.disconnect(); prev.chain.dispose() }; const v = this.spawn(p, this.buf.get(p.src!)!, when); v.src.playbackRate.value = vitesse(bpm, p.bpm); this.voices.set(p.id, v) })
    window.setTimeout(() => { const n = bank.get(); bank.set({ ...n, bpm, ...(fond ? { curF: i } : { cur: i }) }); this.next[side] = null; this.ping() }, Math.max(0, (when - ctx.currentTime - 0.02) * 1000))
  }
  /** Lance en même temps le set de fonds et le set de pads affichés, au tempo affiché. */
  async toggle() {
    if ([...this.voices.values()].some((v) => v.state !== 'stop')) { this.stopAll(); return }
    await this.init(); const B = bank.get(); await Promise.all([...B.fonds[B.curF].pads, ...B.sets[B.cur].pads].filter((p) => p.auto && p.src).map((p) => this.get(p)))
    const force = { at: ctx.currentTime + 0.12, bpm: B.bpm }; await this.launch(true, B.curF, force); await this.launch(false, B.cur, force)
  }
  stopAll() { for (const v of this.voices.values()) { clearTimeout(v.timer); this.halt(v, ctx.currentTime) } this.active.clear(); this.applyFx(); this.t0 = null; this.ping() }
  toggleRec() {
    if (this.mr) { this.mr.stop(); return }
    const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t)); this.chunks = []; const bpm = bank.get().bpm, t0 = performance.now()
    const mr = new MediaRecorder(recordDest.stream, type ? { mimeType: type, audioBitsPerSecond: 256000 } : undefined)
    mr.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data) }
    mr.onstop = () => { this.mr = null; this.rec = false; this.ping(); void putSon({ id: uid(), nom: `Pads ${new Date().toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`, kind: 'set', blob: new Blob(this.chunks, { type: mr.mimeType }), bpm, key: null, camelot: null, beat0: 0, dur: (performance.now() - t0) / 1000, created: Date.now() }) }
    mr.start(1000); this.mr = mr; this.rec = true; this.recT = t0; this.ping()
  }
}
export const pads = new PadEngine()
