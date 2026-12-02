export type FxType = 'pingpong' | 'dubecho' | 'ring' | 'wah' | 'tel' | 'noise' | 'filter' | 'hp' | 'eq' | 'delay' | 'reverb' | 'dist' | 'crush' | 'phaser' | 'flanger' | 'chorus' | 'trem' | 'gate' | 'autopan' | 'comp'
export type Param = { k: string; nom: string; min: number; max: number; def: number; step?: number; log?: boolean }
export type FxState = { id: string; type: FxType; on: boolean; p: Record<string, number> }
export type FxNode = { input: AudioNode; output: AudioNode; set: (k: string, v: number) => void; stop: () => void }

const mix: Param = { k: 'mix', nom: 'Dosage', min: 0, max: 1, def: 0.5, step: 0.01 }
const beats = (def: number): Param => ({ k: 'beats', nom: 'Temps', min: 0.25, max: 2, def, step: 0.25 })

export const FX_DEF: Record<FxType, { nom: string; params: Param[] }> = {
  pingpong: { nom: 'Écho ping-pong', params: [beats(0.75), { k: 'fb', nom: 'Répétitions', min: 0, max: 0.9, def: 0.5, step: 0.01 }, { ...mix, def: 0.4 }] },
  dubecho: { nom: 'Écho dub', params: [beats(0.75), { k: 'fb', nom: 'Répétitions', min: 0, max: 0.95, def: 0.74, step: 0.01 }, { ...mix, def: 0.5 }] },
  ring: { nom: 'Robot', params: [{ k: 'freq', nom: 'Note', min: 30, max: 2000, def: 180, log: true }, { ...mix, def: 0.7 }] },
  wah: { nom: 'Filtre auto', params: [beats(1), { k: 'depth', nom: 'Amplitude', min: 100, max: 3000, def: 1400 }, { k: 'q', nom: 'Résonance', min: 1, max: 18, def: 7, step: 0.1 }] },
  tel: { nom: 'Téléphone', params: [{ k: 'tone', nom: 'Couleur', min: 500, max: 3500, def: 1400, log: true }, { ...mix, def: 0.9 }] },
  noise: { nom: 'Souffle', params: [{ k: 'tone', nom: 'Couleur', min: 300, max: 12000, def: 3000, log: true }, { ...mix, def: 0.4 }] },
  filter: { nom: 'Filtre passe-bas', params: [{ k: 'freq', nom: 'Coupure', min: 80, max: 20000, def: 2500, log: true }, { k: 'q', nom: 'Résonance', min: 0.5, max: 18, def: 2, step: 0.1 }] },
  hp: { nom: 'Filtre passe-haut', params: [{ k: 'freq', nom: 'Coupure', min: 20, max: 8000, def: 400, log: true }, { k: 'q', nom: 'Résonance', min: 0.5, max: 18, def: 1, step: 0.1 }] },
  eq: { nom: 'Égaliseur', params: [{ k: 'low', nom: 'Graves', min: -24, max: 9, def: 0, step: 0.5 }, { k: 'mid', nom: 'Médiums', min: -24, max: 9, def: 0, step: 0.5 }, { k: 'high', nom: 'Aigus', min: -24, max: 9, def: 0, step: 0.5 }] },
  delay: { nom: 'Écho', params: [beats(0.75), { k: 'fb', nom: 'Répétitions', min: 0, max: 0.9, def: 0.45, step: 0.01 }, { k: 'tone', nom: 'Couleur', min: 400, max: 12000, def: 3500, log: true }, { ...mix, def: 0.35 }] },
  reverb: { nom: 'Réverbération', params: [{ k: 'size', nom: 'Taille', min: 0.3, max: 8, def: 2.4, step: 0.1 }, { ...mix, def: 0.28 }] },
  dist: { nom: 'Distorsion', params: [{ k: 'drive', nom: 'Saturation', min: 1, max: 40, def: 8, step: 0.5 }, { k: 'tone', nom: 'Couleur', min: 500, max: 16000, def: 7000, log: true }, { ...mix, def: 0.8 }] },
  crush: { nom: 'Bitcrusher', params: [{ k: 'bits', nom: 'Bits', min: 2, max: 16, def: 8, step: 1 }, { k: 'down', nom: 'Réduction', min: 1, max: 32, def: 5, step: 1 }, { ...mix, def: 0.8 }] },
  phaser: { nom: 'Phaser', params: [{ k: 'rate', nom: 'Vitesse', min: 0.05, max: 8, def: 0.5, log: true }, { k: 'depth', nom: 'Amplitude', min: 100, max: 3000, def: 1200 }, { ...mix, def: 0.6 }] },
  flanger: { nom: 'Flanger', params: [{ k: 'rate', nom: 'Vitesse', min: 0.05, max: 6, def: 0.3, log: true }, { k: 'fb', nom: 'Métal', min: 0, max: 0.92, def: 0.6, step: 0.01 }, { ...mix, def: 0.55 }] },
  chorus: { nom: 'Chorus', params: [{ k: 'rate', nom: 'Vitesse', min: 0.1, max: 6, def: 0.9, log: true }, { k: 'depth', nom: 'Largeur', min: 0.0005, max: 0.008, def: 0.003, step: 0.0001 }, { ...mix, def: 0.5 }] },
  trem: { nom: 'Trémolo', params: [{ k: 'beats', nom: 'Temps', min: 0.125, max: 2, def: 0.5, step: 0.125 }, { k: 'depth', nom: 'Profondeur', min: 0, max: 1, def: 0.7, step: 0.01 }] },
  gate: { nom: 'Hachoir', params: [{ k: 'beats', nom: 'Temps', min: 0.125, max: 1, def: 0.25, step: 0.125 }, { k: 'depth', nom: 'Profondeur', min: 0, max: 1, def: 1, step: 0.01 }] },
  autopan: { nom: 'Stéréo tournante', params: [{ k: 'beats', nom: 'Temps', min: 0.25, max: 4, def: 1, step: 0.25 }, { k: 'depth', nom: 'Largeur', min: 0, max: 1, def: 0.8, step: 0.01 }] },
  comp: { nom: 'Compresseur', params: [{ k: 'th', nom: 'Seuil', min: -50, max: 0, def: -22, step: 1 }, { k: 'ratio', nom: 'Ratio', min: 1, max: 20, def: 5, step: 0.5 }, { k: 'gain', nom: 'Gain', min: 0, max: 18, def: 5, step: 0.5 }] },
}

let n = 0
export function newFx(type: FxType): FxState {
  return { id: `fx${Date.now().toString(36)}${n++}`, type, on: true, p: Object.fromEntries(FX_DEF[type].params.map((x) => [x.k, x.def])) }
}

const irCache = new Map<string, AudioBuffer>()
function ir(c: BaseAudioContext, size: number) {
  const k = `${c.sampleRate}:${size.toFixed(1)}`; let b = irCache.get(k); if (b) return b
  const len = Math.floor(c.sampleRate * size); b = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate: c.sampleRate })
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len, x = Math.random() * 2 - 1; lp += (x - lp) * (0.75 - t * 0.6); d[i] = lp * Math.pow(1 - t, 2.6) } }
  irCache.set(k, b); return b
}
function curve(drive: number) { const a = new Float32Array(1024); const norm = Math.tanh(drive); for (let i = 0; i < 1024; i++) { const x = (i / 511.5) - 1; a[i] = Math.tanh(x * drive) / norm } return a }
const lfoOf = (c: BaseAudioContext, type: OscillatorType, f: number) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o }

export function buildFx(c: BaseAudioContext, fx: FxState, bpm: number): FxNode {
  const input = c.createGain(), output = c.createGain(), dry = c.createGain(), wet = c.createGain()
  const p = fx.p, beat = 60 / bpm, stops: (() => void)[] = []
  input.connect(dry); dry.connect(output); wet.connect(output)
  const setMix = () => { const m = p.mix ?? 1; dry.gain.value = Math.cos(m * Math.PI / 2); wet.gain.value = Math.sin(m * Math.PI / 2) }
  let set: (k: string, v: number) => void = () => {}
  const series = (...a: AudioNode[]) => a.reduce((x, y) => { x.connect(y); return y })
  const osc = (t: OscillatorType, f: number) => { const o = lfoOf(c, t, f); stops.push(() => o.stop()); return o }
  const biq = (t: BiquadFilterType, f: number, q = 1, g = 0) => { const b = c.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; b.gain.value = g; return b }
  setMix()
  switch (fx.type) {
    case 'pingpong': {
      const l = c.createDelay(4), r = c.createDelay(4), fb = c.createGain(), m = c.createChannelMerger(2), sum = c.createGain(); sum.channelCount = 1; sum.channelCountMode = 'explicit'; l.delayTime.value = r.delayTime.value = p.beats * beat; fb.gain.value = p.fb
      input.connect(sum); sum.connect(l); l.connect(r); r.connect(fb); fb.connect(l); l.connect(m, 0, 0); r.connect(m, 0, 1); m.connect(wet)
      set = (k, v) => { if (k === 'beats') { l.delayTime.setTargetAtTime(v * beat, c.currentTime, 0.02); r.delayTime.setTargetAtTime(v * beat, c.currentTime, 0.02) } if (k === 'fb') fb.gain.value = v; if (k === 'mix') setMix() }; break }
    case 'dubecho': {
      const d = c.createDelay(4), fb = c.createGain(), lo = biq('lowpass', 1500, 0.6), hi = biq('highpass', 220, 0.6), s = c.createWaveShaper(); s.curve = curve(1.6); d.delayTime.value = p.beats * beat; fb.gain.value = p.fb
      series(input, d, lo, hi, s, wet); s.connect(fb); fb.connect(d)
      set = (k, v) => { if (k === 'beats') d.delayTime.setTargetAtTime(v * beat, c.currentTime, 0.02); if (k === 'fb') fb.gain.value = v; if (k === 'mix') setMix() }; break }
    case 'ring': {
      const g = c.createGain(), o = osc('sine', p.freq); g.gain.value = 0; o.connect(g.gain); series(input, g, wet)
      set = (k, v) => { if (k === 'freq') o.frequency.value = v; if (k === 'mix') setMix() }; break }
    case 'wah': {
      const f = biq('lowpass', p.depth * 0.7 + 200, p.q), o = osc('sine', 1 / (p.beats * beat)), g = c.createGain(); g.gain.value = p.depth * 0.6; o.connect(g); g.connect(f.frequency); series(input, f, wet); dry.gain.value = 0; wet.gain.value = 1
      set = (k, v) => { if (k === 'beats') o.frequency.value = 1 / (v * beat); if (k === 'depth') { g.gain.value = v * 0.6; f.frequency.value = v * 0.7 + 200 } if (k === 'q') f.Q.value = v }; break }
    case 'tel': {
      const hi = biq('highpass', 420, 0.9), lo = biq('lowpass', p.tone * 2, 0.9), s = c.createWaveShaper(); s.curve = curve(2.2); series(input, hi, lo, s, wet)
      set = (k, v) => { if (k === 'tone') lo.frequency.value = v * 2; if (k === 'mix') setMix() }; break }
    case 'noise': {
      const n = c.createBufferSource(), f = biq('bandpass', p.tone, 0.7), b = new AudioBuffer({ length: c.sampleRate * 2, numberOfChannels: 1, sampleRate: c.sampleRate }), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      n.buffer = b; n.loop = true; n.connect(f); f.connect(wet); n.start(); stops.push(() => n.stop()); dry.gain.value = 1; wet.gain.value = p.mix * 0.5
      set = (k, v) => { if (k === 'tone') f.frequency.value = v; if (k === 'mix') wet.gain.value = v * 0.5 }; break }
    case 'filter': case 'hp': {
      const f = biq(fx.type === 'hp' ? 'highpass' : 'lowpass', p.freq, p.q); series(input, f, wet); dry.gain.value = 0; wet.gain.value = 1
      set = (k, v) => { if (k === 'freq') f.frequency.setTargetAtTime(v, c.currentTime, 0.01); if (k === 'q') f.Q.value = v }; break }
    case 'eq': {
      const a = biq('lowshelf', 220, 1, p.low), b = biq('peaking', 1100, 0.8, p.mid), h = biq('highshelf', 4500, 1, p.high); series(input, a, b, h, wet); dry.gain.value = 0; wet.gain.value = 1
      set = (k, v) => { ({ low: a, mid: b, high: h } as Record<string, BiquadFilterNode>)[k].gain.value = v }; break }
    case 'delay': {
      const d = c.createDelay(4), fb = c.createGain(), t = biq('lowpass', p.tone, 0.5); d.delayTime.value = p.beats * beat; fb.gain.value = p.fb
      series(input, d, t, wet); t.connect(fb); fb.connect(d)
      set = (k, v) => { if (k === 'beats') d.delayTime.setTargetAtTime(v * beat, c.currentTime, 0.02); if (k === 'fb') fb.gain.value = v; if (k === 'tone') t.frequency.value = v; if (k === 'mix') setMix() }; break }
    case 'reverb': {
      const v = c.createConvolver(); v.buffer = ir(c, p.size); series(input, v, wet)
      set = (k, x) => { if (k === 'size') v.buffer = ir(c, Math.round(x * 10) / 10); if (k === 'mix') setMix() }; break }
    case 'dist': {
      const s = c.createWaveShaper(); s.curve = curve(p.drive); s.oversample = '2x'; const t = biq('lowpass', p.tone, 0.7); series(input, s, t, wet)
      set = (k, v) => { if (k === 'drive') s.curve = curve(v); if (k === 'tone') t.frequency.value = v; if (k === 'mix') setMix() }; break }
    case 'crush': {
      const w = new AudioWorkletNode(c, 'crusher', { outputChannelCount: [2] }); w.parameters.get('bits')!.value = p.bits; w.parameters.get('down')!.value = p.down; series(input, w, wet)
      set = (k, v) => { if (k === 'mix') setMix(); else w.parameters.get(k)!.value = v }; break }
    case 'phaser': {
      const o = osc('sine', p.rate), g = c.createGain(); g.gain.value = p.depth; o.connect(g)
      const st = [0, 1, 2, 3].map(() => { const a = biq('allpass', 900, 0.7); g.connect(a.frequency); return a }); series(input, ...st, wet)
      set = (k, v) => { if (k === 'rate') o.frequency.value = v; if (k === 'depth') g.gain.value = v; if (k === 'mix') setMix() }; break }
    case 'flanger': {
      const d = c.createDelay(0.05), fb = c.createGain(), o = osc('triangle', p.rate), g = c.createGain(); d.delayTime.value = 0.004; g.gain.value = 0.0028; fb.gain.value = p.fb
      o.connect(g); g.connect(d.delayTime); series(input, d, wet); d.connect(fb); fb.connect(d)
      set = (k, v) => { if (k === 'rate') o.frequency.value = v; if (k === 'fb') fb.gain.value = v; if (k === 'mix') setMix() }; break }
    case 'chorus': {
      const ga = c.createGain(); ga.gain.value = p.depth; const o = osc('sine', p.rate), o2 = osc('sine', p.rate * 1.13); o.connect(ga); o2.connect(ga)
      for (const t of [0.012, 0.019]) { const d = c.createDelay(0.05); d.delayTime.value = t; ga.connect(d.delayTime); series(input, d, wet) }
      set = (k, v) => { if (k === 'rate') { o.frequency.value = v; o2.frequency.value = v * 1.13 } if (k === 'depth') ga.gain.value = v; if (k === 'mix') setMix() }; break }
    case 'trem': case 'gate': {
      const g = c.createGain(), o = osc(fx.type === 'gate' ? 'square' : 'sine', 1 / (p.beats * beat)), a = c.createGain(); series(input, g, wet); dry.gain.value = 0; wet.gain.value = 1
      const up = () => { g.gain.value = 1 - p.depth / 2; a.gain.value = p.depth / 2 }; up(); o.connect(a); a.connect(g.gain)
      set = (k, v) => { p[k] = v; if (k === 'beats') o.frequency.value = 1 / (v * beat); up() }; break }
    case 'autopan': {
      const s = c.createStereoPanner(), o = osc('sine', 1 / (p.beats * beat)), a = c.createGain(); a.gain.value = p.depth; o.connect(a); a.connect(s.pan); series(input, s, wet); dry.gain.value = 0; wet.gain.value = 1
      set = (k, v) => { if (k === 'beats') o.frequency.value = 1 / (v * beat); if (k === 'depth') a.gain.value = v }; break }
    case 'comp': {
      const d = c.createDynamicsCompressor(), g = c.createGain(); d.threshold.value = p.th; d.ratio.value = p.ratio; d.attack.value = 0.004; d.release.value = 0.12; g.gain.value = Math.pow(10, p.gain / 20); series(input, d, g, wet); dry.gain.value = 0; wet.gain.value = 1
      set = (k, v) => { if (k === 'th') d.threshold.value = v; if (k === 'ratio') d.ratio.value = v; if (k === 'gain') g.gain.value = Math.pow(10, v / 20) }; break }
  }
  const wrapped = (k: string, v: number) => { p[k] = v; set(k, v) }
  return { input, output, set: wrapped, stop: () => stops.forEach((s) => { try { s() } catch { /* déjà arrêté */ } }) }
}

/** Chaîne d'effets vivante : reconstruit seulement si la liste change. */
export class FxChain {
  input: GainNode; output: GainNode; private nodes: { id: string; n: FxNode; last: Record<string, number> }[] = []; private key = '\0'
  constructor(private c: BaseAudioContext) { this.input = c.createGain(); this.output = c.createGain(); this.input.connect(this.output) }
  sync(list: FxState[], bpm: number) {
    const act = list.filter((f) => f.on), k = act.map((f) => f.id).join() + '@' + bpm
    if (k !== this.key) {
      this.key = k; this.input.disconnect(); this.nodes.forEach((x) => { x.n.output.disconnect(); x.n.stop() })
      this.nodes = act.map((f) => ({ id: f.id, n: buildFx(this.c, { ...f, p: { ...f.p } }, bpm), last: { ...f.p } }))
      let a: AudioNode = this.input; for (const x of this.nodes) { a.connect(x.n.input); a = x.n.output } a.connect(this.output); return
    }
    for (const x of this.nodes) { const f = act.find((y) => y.id === x.id)!; for (const p in f.p) if (x.last[p] !== f.p[p]) { x.last[p] = f.p[p]; x.n.set(p, f.p[p]) } }
  }
  dispose() { this.nodes.forEach((x) => x.n.stop()); this.input.disconnect(); this.output.disconnect() }
}

/** Réglages d'un effet à partir d'une seule dose, pour les commandes en direct. */
export function fxPreset(type: FxType, dose: number, id: string, beats = 0.75): FxState {
  const p: Record<string, number> = Object.fromEntries(FX_DEF[type].params.map((x) => [x.k, x.def]))
  if ('mix' in p) p.mix = dose; else if ('depth' in p && type !== 'wah') p.depth = dose
  if ('beats' in p) p.beats = beats
  if (type === 'filter') p.freq = 18000 * Math.pow(0.008, dose)
  if (type === 'hp') p.freq = 30 * Math.pow(170, dose)
  if (type === 'wah') p.depth = 200 + dose * 2800
  return { id, type, on: true, p }
}
