import { analyser as _a, ctx, master, ready, recordDest } from '../audio/engine'
import { FxChain, type FxState, type FxType, FX_DEF } from '../audio/fx'
import { getSource, sourceMeta } from '../audio/sources'
import { getShot } from '../audio/oneshots'
import { scan } from '../audio/scan'
import { camelotOf } from '../audio/analyze'
import { putSon, uid } from '../store/db'
void _a

export const RANGE = 0.16
export type PadMode = 'cue' | 'roll' | 'sampler' | 'jump' | 'fx'
export const ROLLS = [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1, 2, 4, 8]
export const JUMPS = [-1, 1, -4, 4, -16, 16, -32, 32]
export const SAMPLES: [string, string][] = [['sy-horn', 'Corne'], ['sy-siren', 'Sirène'], ['sy-rewind', 'Rewind'], ['sy-impact', 'Impact'], ['sy-laser', 'Laser'], ['sy-riser', 'Montée'], ['sy-revcym', 'Cymbale'], ['sy-zap', 'Zap']]
export const BEATFX: [FxType, string][] = [['delay', 'Écho'], ['pingpong', 'Ping-pong'], ['dubecho', 'Écho dub'], ['reverb', 'Réverb'], ['filter', 'Passe-bas'], ['hp', 'Passe-haut'], ['wah', 'Filtre auto'], ['tel', 'Téléphone'], ['flanger', 'Flanger'], ['phaser', 'Phaser'], ['chorus', 'Chorus'], ['ring', 'Robot'], ['crush', 'Crush'], ['dist', 'Distorsion'], ['gate', 'Hachoir'], ['trem', 'Trémolo'], ['autopan', 'Stéréo'], ['noise', 'Souffle']]
export const FX_AIDE: Partial<Record<FxType, string>> = { delay: 'Le son se répète en rythme. Idéal pour faire sortir un morceau.', pingpong: 'Écho qui rebondit de gauche à droite.', dubecho: 'Écho sombre aux longues répétitions, très sound system.', reverb: 'Met le son dans une grande salle.', filter: 'Dose montante : le son s’étouffe.', hp: 'Dose montante : les graves disparaissent.', wah: 'Le filtre s’ouvre et se ferme en rythme.', tel: 'Son étroit de vieille radio, parfait avant un drop.', flanger: 'Balayage métallique, classique sur les breaks.', phaser: 'Balayage plus doux et rond.', chorus: 'Épaissit les nappes.', ring: 'Voix de robot, à petite dose.', crush: 'Son de vieille machine, granuleux.', dist: 'Sature et durcit.', gate: 'Coupe le son en rythme.', trem: 'Fait onduler le volume.', autopan: 'Le son tourne d’une oreille à l’autre.', noise: 'Ajoute du souffle pour une montée.' }
export const PADFX: [string, string][] = [['Écho', 'Répète le son tant que tu appuies.'], ['Réverb', 'Grande salle instantanée.'], ['Hachoir', 'Découpe en doubles-croches.'], ['Crush', 'Son abîmé.'], ['Flanger', 'Balayage métallique.'], ['Robot', 'Voix de machine.'], ['Frein', 'La platine ralentit jusqu’à l’arrêt.'], ['Backspin', 'Le disque part en arrière, le rewind jungle.']]
const PADPRE: [FxType, Record<string, number>][] = [['delay', { beats: 0.5, fb: 0.6, mix: 0.6 }], ['reverb', { size: 5, mix: 0.6 }], ['gate', { beats: 0.25, depth: 1 }], ['crush', { bits: 5, down: 9, mix: 0.9 }], ['flanger', { rate: 0.6, fb: 0.8, mix: 0.7 }], ['ring', { freq: 220, mix: 0.8 }]]

export type Change = () => void
const db = (v: number) => (v < 0 ? v * 26 : v * 6)

export class Deck {
  src: string | null = null; nom = ''; bpm: number | null = null; key: string | null = null; beat0 = 0; dur = 0; buf: AudioBuffer | null = null; hi: Float32Array | null = null; loading = false
  pos = 0; playing = false; cue = 0; hot: (number | null)[] = new Array(8).fill(null); loop: [number, number] | null = null; loopBeats = 4; rolling = -1; pad: PadMode = 'cue'; held = -1; scratching = false
  tempo = 0; trim = 0.85; hiG = 0; mid = 0; low = 0; color = 0; fader = 0.8; ended?: () => void
  private node: AudioWorkletNode; in_: GainNode; private eq: BiquadFilterNode[]; private lp: BiquadFilterNode; private hp: BiquadFilterNode; chain: FxChain; padChain: FxChain; private rampId = 0; out: GainNode; xf: GainNode; meter: AnalyserNode
  private cueHold = false
  constructor(public n: 0 | 1) {
    this.node = new AudioWorkletNode(ctx, 'deck', { numberOfInputs: 0, outputChannelCount: [2] })
    this.in_ = ctx.createGain(); this.in_.gain.value = this.trim
    const bq = (t: BiquadFilterType, f: number) => { const b = ctx.createBiquadFilter(); b.type = t; b.frequency.value = f; return b }
    this.eq = [bq('highshelf', 3200), bq('peaking', 1000), bq('lowshelf', 240)]; this.eq[1].Q.value = 0.7
    this.lp = bq('lowpass', 22000); this.lp.Q.value = 1.4; this.hp = bq('highpass', 10); this.hp.Q.value = 1.4
    this.chain = new FxChain(ctx); this.padChain = new FxChain(ctx); this.out = ctx.createGain(); this.xf = ctx.createGain(); this.meter = ctx.createAnalyser(); this.meter.fftSize = 512
    this.node.connect(this.in_); this.in_.connect(this.eq[0]); this.eq[0].connect(this.eq[1]); this.eq[1].connect(this.eq[2]); this.eq[2].connect(this.lp); this.lp.connect(this.hp); this.hp.connect(this.chain.input); this.chain.output.connect(this.padChain.input); this.padChain.output.connect(this.out); this.out.connect(this.meter); this.out.connect(this.xf); this.xf.connect(master)
    this.node.port.onmessage = (e) => { const m = e.data; if (m.ended) { this.playing = false; this.ended?.() } if (m.pos !== undefined) this.pos = m.pos / ctx.sampleRate }
    this.apply()
  }
  private send(m: object) { this.node.port.postMessage(m) }
  get rate() { return 1 + this.tempo * RANGE }
  get curBpm() { return this.bpm ? this.bpm * this.rate : null }
  private spb() { return 60 / (this.bpm || 120) }
  apply() {
    this.in_.gain.setTargetAtTime(this.trim, ctx.currentTime, 0.01); this.out.gain.setTargetAtTime(this.fader * this.fader, ctx.currentTime, 0.01)
    this.eq[0].gain.value = db(this.hiG); this.eq[1].gain.value = db(this.mid); this.eq[2].gain.value = db(this.low)
    const c = this.color
    this.lp.frequency.setTargetAtTime(c < 0 ? 18000 * Math.pow(90 / 18000, -c) : 22000, ctx.currentTime, 0.01); this.hp.frequency.setTargetAtTime(c > 0 ? 20 * Math.pow(6000 / 20, c) : 10, ctx.currentTime, 0.01)
    this.send({ rate: this.rate })
  }
  async load(src: string) {
    await ready; this.loading = true; this.setPlay(false)
    const [b, m] = await Promise.all([getSource(src), sourceMeta(src)])
    let bpm = m.bpm, key = m.key, beat0 = m.beat0
    if (src.startsWith('my:') && bpm === null) { const r = await scan(b); bpm = r.bpm; key = r.key; beat0 = r.beat0 }
    const L = b.getChannelData(0).slice(), R = b.numberOfChannels > 1 ? b.getChannelData(1).slice() : L
    this.node.port.postMessage({ load: [L, R] }, R === L ? [L.buffer] : [L.buffer, R.buffer])
    const N = Math.ceil(b.duration * 150), hi = new Float32Array(N), step = b.length / N, d = b.getChannelData(0)
    for (let i = 0; i < N; i++) { let v = 0; const a = Math.floor(i * step), z = Math.min(d.length, Math.floor((i + 1) * step)); for (let k = a; k < z; k += 3) { const x = Math.abs(d[k]); if (x > v) v = x } hi[i] = v }
    Object.assign(this, { src, nom: m.nom, bpm, key, beat0, dur: b.duration, buf: b, hi, pos: 0, cue: 0, loop: null, rolling: -1, playing: false, loading: false, hot: new Array(8).fill(null) })
    if (src.startsWith('loop:') && bpm) { const b4 = Math.round(b.duration / (60 / bpm)); this.loopBeats = b4; this.setLoop(0, b4) }
    this.apply()
  }
  setPlay(p: boolean) { if (!this.buf) { this.playing = false; return } void ctx.resume(); this.playing = p; this.send({ play: p }) }
  togglePlay() { this.setPlay(!this.playing) }
  seek(s: number) { this.pos = Math.max(0, Math.min(this.dur - 0.02, s)); this.send({ seek: this.pos * ctx.sampleRate }) }
  cueDown() { if (!this.buf) return; if (this.playing) { this.setPlay(false); this.seek(this.cue) } else if (Math.abs(this.pos - this.cue) < 0.02) { this.cueHold = true; this.setPlay(true) } else this.cue = this.pos }
  cueUp() { if (this.cueHold) { this.cueHold = false; this.setPlay(false); this.seek(this.cue) } }
  autoLoop() { if (!this.buf) return; if (this.loop) { this.loop = null; this.send({ loop: null }); return } this.setLoop(this.snap(this.pos), this.loopBeats) }
  private snap(t: number) { const b = this.spb(); return this.beat0 + Math.round((t - this.beat0) / b) * b }
  private setLoop(a: number, beats: number) { const z = Math.min(a + beats * this.spb(), this.dur - 0.002); this.loop = [a, z]; const sr = ctx.sampleRate; this.send({ loop: [a * sr, z * sr] }) }
  loopSize(f: number) { this.loopBeats = Math.max(1 / 16, Math.min(32, this.loopBeats * f)); if (this.loop) this.setLoop(this.loop[0], this.loopBeats) }
  padDown(i: number, shift: boolean) {
    this.held = i; if (!this.buf && this.pad !== 'sampler') return
    if (this.pad === 'cue') { if (shift) { this.hot[i] = null; return } const c = this.hot[i]; if (c === null) this.hot[i] = this.pos; else { this.seek(c); if (!this.playing) this.setPlay(true) } }
    else if (this.pad === 'roll') { const a = this.snap(this.pos - this.spb() * 0.2), sr = ctx.sampleRate; this.rolling = i; this.send({ roll: [a * sr, (a + ROLLS[i] * this.spb()) * sr] }) }
    else if (this.pad === 'jump') this.seek(this.pos + JUMPS[i] * this.spb())
    else if (this.pad === 'fx') {
      if (i < 6) { const [type, o] = PADPRE[i]; this.padChain.sync([{ id: `pad${i}`, type, on: true, p: { ...Object.fromEntries(FX_DEF[type].params.map((x) => [x.k, x.def])), ...o } }], Math.round(this.curBpm ?? 170)) }
      else { const back = i === 7, t0 = performance.now(), dur = back ? 900 : 1300; const f = () => { const t = Math.min(1, (performance.now() - t0) / dur); this.scr(back ? -4.5 * (1 - t) : this.rate * (1 - t)); if (t < 1) this.rampId = requestAnimationFrame(f) }; f() }
    }
    else void dj.sample(i)
  }
  padUp() { if (this.pad === 'fx' && this.held >= 0) { cancelAnimationFrame(this.rampId); if (this.held >= 6) this.scr(null); else this.padChain.sync([], Math.round(this.curBpm ?? 170)) } this.held = -1; if (this.rolling >= 0) { this.rolling = -1; this.send({ roll: null }) } }
  sync(o: Deck) {
    if (!this.bpm || !o.curBpm) return false
    this.tempo = Math.max(-1, Math.min(1, (o.curBpm / this.bpm - 1) / RANGE)); this.apply()
    const mine = 60 / this.bpm, his = 60 / o.bpm!, ph = (((o.pos - o.beat0) / his) % 1 + 1) % 1
    this.seek(this.beat0 + (Math.floor((this.pos - this.beat0) / mine) + ph) * mine); return true
  }
  bend(v: number) { this.send({ bend: v }) }
  scr(v: number | null) { this.scratching = v !== null; this.send({ scr: v }) }
}

class Dj {
  decks: [Deck, Deck] | null = null; xf = 0; vol = 0.9; fxType = 0; fxDepth = 0.5; fxBeats = 0.75; fxOn = false; fxTo = 0; rec = false; recT = 0; sampleV = 0.8
  auto = false; transiting = false; bars = 16
  private mr: MediaRecorder | null = null; private chunks: Blob[] = []; private out = ctx.createGain(); private fxId = uid(); private samp = ctx.createGain(); private raf = 0
  async init() { if (this.decks) return this.decks; await ready; this.decks = [new Deck(0), new Deck(1)]; this.samp.connect(master); this.apply(); return this.decks }
  apply() { const d = this.decks; if (!d) return; const a = (this.xf + 1) * Math.PI / 4; d[0].xf.gain.setTargetAtTime(Math.cos(a), ctx.currentTime, 0.01); d[1].xf.gain.setTargetAtTime(Math.sin(a), ctx.currentTime, 0.01); master.gain.setTargetAtTime(this.vol, ctx.currentTime, 0.01); this.samp.gain.value = this.sampleV; this.fx() }
  fx() {
    const d = this.decks; if (!d) return; const type = BEATFX[this.fxType][0], def = FX_DEF[type], bpm = Math.round(d[this.master()].curBpm ?? 170)
    const p: Record<string, number> = Object.fromEntries(def.params.map((x) => [x.k, x.def])); if ('mix' in p) p.mix = this.fxDepth; if ('depth' in p && !('mix' in p)) p.depth = this.fxDepth; if ('beats' in p) p.beats = this.fxBeats; if (type === 'filter') p.freq = 18000 * Math.pow(0.008, this.fxDepth); if (type === 'hp') p.freq = 30 * Math.pow(170, this.fxDepth); if (type === 'wah') p.depth = 200 + this.fxDepth * 2800
    const st: FxState = { id: this.fxId + type, type, on: true, p }
    d.forEach((x, i) => x.chain.sync(this.fxOn && (this.fxTo === 2 || this.fxTo === i) ? [st] : [], bpm))
  }
  master(): 0 | 1 { const d = this.decks!; if (d[0].playing && !d[1].playing) return 0; if (d[1].playing && !d[0].playing) return 1; return this.xf > 0 ? 1 : 0 }
  async sample(i: number) { const b = await getShot(SAMPLES[i][0]), s = ctx.createBufferSource(); s.buffer = b; s.connect(this.samp); s.start() }
  toggleRec() {
    if (this.mr) { this.mr.stop(); return }
    const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t)); this.chunks = []
    const mr = new MediaRecorder(recordDest.stream, type ? { mimeType: type, audioBitsPerSecond: 256000 } : undefined); const t0 = performance.now(), d = this.decks!, bpm = Math.round(d[this.master()].curBpm ?? 170)
    mr.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data) }
    mr.onstop = () => { const blob = new Blob(this.chunks, { type: mr.mimeType }); this.mr = null; this.rec = false; void putSon({ id: uid(), nom: `DJ set ${new Date().toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`, kind: 'set', blob, bpm, key: null, camelot: null, beat0: 0, dur: (performance.now() - t0) / 1000, created: Date.now() }) }
    mr.start(1000); this.mr = mr; this.rec = true; this.recT = t0
  }
  /** Fait passer le son d'une platine à l'autre sur quelques mesures. */
  transition(from: Deck, to: Deck, bars: number, done?: () => void) {
    if (this.transiting) return; this.transiting = true
    to.sync(from); to.setPlay(true); const start = performance.now(), ms = bars * 4 * 60 / (from.curBpm ?? 170) * 1000, sens = from.n === 0 ? 1 : -1, x0 = sens * -1
    to.low = -1; to.apply(); cancelAnimationFrame(this.raf)
    const f = () => { const t = Math.min(1, (performance.now() - start) / ms); this.xf = x0 + 2 * sens * t; this.apply(); if (t > 0.5) { const q = (t - 0.5) * 2; to.low = -1 + q; from.low = -q; to.apply(); from.apply() } if (t < 1) this.raf = requestAnimationFrame(f); else { from.setPlay(false); from.low = 0; from.apply(); this.transiting = false; done?.() } }
    this.raf = requestAnimationFrame(f)
  }
  stopAll() { cancelAnimationFrame(this.raf); this.transiting = false; this.decks?.forEach((d) => d.setPlay(false)) }
}
export const dj = new Dj()
void camelotOf
