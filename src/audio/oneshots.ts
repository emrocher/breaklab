import { ctx, normalize } from './engine'
import { ACOUSTIC } from './shots.gen'
import { SONICPI } from './sp.gen'

export type Shot = { id: string; nom: string; cat: string; origine: 'acoustique' | 'synthèse'; key?: string }
type Make = (c: OfflineAudioContext, o: GainNode) => void
type Def = Shot & { dur: number; make: Make }

let nb: AudioBuffer | null = null
function noiseBuf() { if (!nb) { nb = new AudioBuffer({ length: ctx.sampleRate * 3, numberOfChannels: 1, sampleRate: ctx.sampleRate }); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 } return nb }
const noise = (c: BaseAudioContext, loop = true) => { const s = c.createBufferSource(); s.buffer = noiseBuf(); s.loop = loop; return s }
const decay = (c: BaseAudioContext, v: number, d: number, t = 0) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.001); g.gain.exponentialRampToValueAtTime(0.0001, t + d); return g }
const bq = (c: BaseAudioContext, type: BiquadFilterType, f: number, q = 0.8) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b }
const shaper = (c: BaseAudioContext, k: number) => { const s = c.createWaveShaper(), a = new Float32Array(1024), n = Math.tanh(k); for (let i = 0; i < 1024; i++) a[i] = Math.tanh((i / 511.5 - 1) * k) / n; s.curve = a; return s }

const kick = (f0: number, f1: number, sw: number, dec: number, click = 0.4, drive = 0): Make => (c, o) => {
  const s = c.createOscillator(); s.frequency.setValueAtTime(f0, 0); s.frequency.exponentialRampToValueAtTime(f1, sw)
  const g = decay(c, 1, dec); s.connect(g); if (drive) { const d = shaper(c, drive); g.connect(d); d.connect(o) } else g.connect(o); s.start()
  if (click) { const n = noise(c), h = bq(c, 'highpass', 2500), e = decay(c, click, 0.018); n.connect(h); h.connect(e); e.connect(o); n.start() }
}
const snare = (tone: number, hp: number, dec: number, body = 0.7, drive = 0): Make => (c, o) => {
  const out = drive ? shaper(c, drive) : c.createGain(); out.connect(o)
  for (const m of [1, 1.62]) { const s = c.createOscillator(); s.type = 'triangle'; s.frequency.setValueAtTime(tone * m * 1.5, 0); s.frequency.exponentialRampToValueAtTime(tone * m, 0.04); const g = decay(c, body / m, dec * 0.55); s.connect(g); g.connect(out); s.start() }
  const n = noise(c), h = bq(c, 'highpass', hp), e = decay(c, 0.85, dec); n.connect(h); h.connect(e); e.connect(out); n.start()
}
const clap: (d: number, f: number) => Make = (d, f) => (c, o) => {
  const n = noise(c), b = bq(c, 'bandpass', f, 1.2), g = c.createGain(); g.gain.value = 0; n.connect(b); b.connect(g); g.connect(o); n.start()
  for (const t of [0, 0.011, 0.023]) { g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.0095) } g.gain.setValueAtTime(1, 0.034); g.gain.exponentialRampToValueAtTime(0.0001, 0.034 + d)
}
const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800]
const hat = (dec: number, hp = 7500, base = 1): Make => (c, o) => {
  const h = bq(c, 'highpass', hp, 0.7), e = decay(c, 1, dec); h.connect(e); e.connect(o)
  for (const f of METAL) { const s = c.createOscillator(); s.type = 'square'; s.frequency.value = f * 8 * base / 4; const g = c.createGain(); g.gain.value = 0.2; s.connect(g); g.connect(h); s.start() }
}
const tom = (f0: number, f1: number, dec: number): Make => (c, o) => { const s = c.createOscillator(); s.frequency.setValueAtTime(f0, 0); s.frequency.exponentialRampToValueAtTime(f1, dec * 0.5); const g = decay(c, 1, dec); s.connect(g); g.connect(o); s.start() }
const tone = (type: OscillatorType, fs: number[], dec: number, lp = 9000): Make => (c, o) => { const f = bq(c, 'lowpass', lp), e = decay(c, 1, dec); f.connect(e); e.connect(o); for (const x of fs) { const s = c.createOscillator(); s.type = type; s.frequency.value = x; const g = c.createGain(); g.gain.value = 1 / fs.length; s.connect(g); g.connect(f); s.start() } }
const sweep = (type: OscillatorType, f0: number, f1: number, dec: number): Make => (c, o) => { const s = c.createOscillator(); s.type = type; s.frequency.setValueAtTime(f0, 0); s.frequency.exponentialRampToValueAtTime(f1, dec); const g = decay(c, 1, dec); s.connect(g); g.connect(o); s.start() }
const nsweep = (f0: number, f1: number, dur: number, up: boolean): Make => (c, o) => { const n = noise(c), b = bq(c, 'bandpass', f0, 2.5); b.frequency.setValueAtTime(f0, 0); b.frequency.exponentialRampToValueAtTime(f1, dur); const g = c.createGain(); if (up) { g.gain.setValueAtTime(0.0001, 0); g.gain.exponentialRampToValueAtTime(1, dur * 0.97); g.gain.linearRampToValueAtTime(0, dur) } else { g.gain.setValueAtTime(1, 0); g.gain.exponentialRampToValueAtTime(0.0001, dur) } n.connect(b); b.connect(g); g.connect(o); n.start() }
const C = (o: number, s = 0) => 16.3516 * Math.pow(2, o + s / 12)

const RAW: [string, string, string, number, Make, string?][] = [
  ['sy-kk-dnb', 'Kick DnB net', 'kick', 0.3, kick(290, 56, 0.05, 0.26, 0.5, 1.5)],
  ['sy-kk-punch', 'Kick percutant', 'kick', 0.28, kick(380, 62, 0.035, 0.22, 0.65, 2.5)],
  ['sy-kk-junglesub', 'Kick sub jungle', 'kick', 0.8, kick(130, 45, 0.09, 0.72, 0.2, 1.2)],
  ['sy-kk-808', 'Kick 808 long', 'kick', 1.5, kick(150, 41, 0.12, 1.4, 0.12)],
  ['sy-kk-hard', 'Kick saturé', 'kick', 0.32, kick(420, 58, 0.04, 0.28, 0.5, 6)],
  ['sy-kk-tight', 'Kick serré', 'kick', 0.16, kick(330, 80, 0.03, 0.14, 0.7, 1)],
  ['sy-kk-round', 'Kick rond', 'kick', 0.42, kick(200, 52, 0.07, 0.4, 0.15)],
  ['sy-sn-dnb', 'Snare DnB', 'snare', 0.3, snare(195, 1300, 0.2, 0.8, 1.6)],
  ['sy-sn-tight', 'Snare serrée', 'snare', 0.16, snare(240, 2200, 0.11, 0.6, 2)],
  ['sy-sn-big', 'Snare énorme', 'snare', 0.5, snare(170, 900, 0.42, 1, 3)],
  ['sy-sn-neuro', 'Snare neuro', 'snare', 0.26, snare(225, 1800, 0.18, 1, 7)],
  ['sy-sn-rim', 'Rimshot', 'snare', 0.08, tone('square', [1700, 460], 0.05, 6000)],
  ['sy-cl-1', 'Clap sec', 'clap', 0.25, clap(0.14, 1300)],
  ['sy-cl-2', 'Clap large', 'clap', 0.5, clap(0.38, 950)],
  ['sy-hh-c', 'Hat fermé', 'hat', 0.08, hat(0.05)],
  ['sy-hh-t', 'Hat très court', 'hat', 0.05, hat(0.025, 9500)],
  ['sy-hh-m', 'Hat moyen', 'hat', 0.15, hat(0.12)],
  ['sy-hh-o', 'Hat ouvert', 'hat', 0.5, hat(0.42)],
  ['sy-ride', 'Ride métal', 'cymbal', 1, hat(0.9, 5200, 1.4)],
  ['sy-crash', 'Crash bruit', 'cymbal', 1.6, (c, o) => { const n = noise(c), h = bq(c, 'highpass', 4200), e = decay(c, 1, 1.5); n.connect(h); h.connect(e); e.connect(o); n.start() }],
  ['sy-shk', 'Shaker fin', 'perc', 0.08, (c, o) => { const n = noise(c), h = bq(c, 'bandpass', 8000, 3), e = decay(c, 1, 0.06); n.connect(h); h.connect(e); e.connect(o); n.start() }],
  ['sy-tom-h', 'Tom synthé aigu', 'tom', 0.3, tom(380, 190, 0.28)],
  ['sy-tom-m', 'Tom synthé médium', 'tom', 0.36, tom(260, 130, 0.34)],
  ['sy-tom-l', 'Tom synthé grave', 'tom', 0.45, tom(170, 82, 0.42)],
  ['sy-cow', 'Cloche 808', 'perc', 0.35, tone('square', [540, 800], 0.3, 4000)],
  ['sy-clave', 'Clave', 'perc', 0.06, tone('sine', [2450], 0.05)],
  ['sy-zap', 'Zap', 'perc', 0.15, sweep('square', 3200, 60, 0.14)],
  ['sy-laser', 'Laser', 'perc', 0.28, sweep('sawtooth', 5000, 120, 0.26)],
  ['sy-blip', 'Blip', 'perc', 0.07, tone('sine', [1320], 0.06)],
  ['sy-tri', 'Triangle', 'perc', 0.5, tone('sine', [4200, 6100], 0.45)],
  ['sy-riser', 'Montée 2 mesures', 'fx', 2.8, nsweep(250, 11000, 2.8, true)],
  ['sy-fall', 'Descente', 'fx', 1.8, nsweep(11000, 180, 1.8, false)],
  ['sy-impact', 'Impact', 'fx', 2, (c, o) => { kick(110, 30, 0.3, 1.9, 0, 2)(c, o); const n = noise(c), l = bq(c, 'lowpass', 1600), e = decay(c, 0.8, 1); n.connect(l); l.connect(e); e.connect(o); n.start() }],
  ['sy-revcym', 'Cymbale à l’envers', 'fx', 1.4, (c, o) => { const n = noise(c), h = bq(c, 'highpass', 3800), g = c.createGain(); g.gain.setValueAtTime(0.0001, 0); g.gain.exponentialRampToValueAtTime(1, 1.38); g.gain.linearRampToValueAtTime(0, 1.4); n.connect(h); h.connect(g); g.connect(o); n.start() }],
  ['sy-vinyl', 'Craquements vinyle', 'fx', 3, (c, o) => { const n = noise(c), b = bq(c, 'bandpass', 1500, 0.5), g = c.createGain(); g.gain.value = 0.03; n.connect(b); b.connect(g); g.connect(o); n.start(); for (let i = 0; i < 26; i++) { const t = Math.random() * 2.9, s = noise(c), h = bq(c, 'highpass', 2500), e = decay(c, 0.25 + Math.random() * 0.7, 0.006, t); s.connect(h); h.connect(e); e.connect(o); s.start(t) } }],
  ['sy-siren', 'Sirène dub', 'fx', 2.4, (c, o) => { const s = c.createOscillator(); s.type = 'square'; s.frequency.value = 620; const l = c.createOscillator(); l.type = 'sawtooth'; l.frequency.value = 7; const g = c.createGain(); g.gain.value = 310; l.connect(g); g.connect(s.frequency); const v = c.createGain(); v.gain.setValueAtTime(0.7, 0); v.gain.setValueAtTime(0.7, 2.1); v.gain.linearRampToValueAtTime(0, 2.4); s.connect(v); v.connect(o); s.start(); l.start() }],
  ['sy-horn', 'Corne de stade', 'fx', 1.2, (c, o) => { const f = bq(c, 'lowpass', 2800), v = c.createGain(); v.gain.setValueAtTime(0, 0); v.gain.linearRampToValueAtTime(1, 0.02); v.gain.setValueAtTime(1, 1.05); v.gain.linearRampToValueAtTime(0, 1.2); f.connect(v); const d = shaper(c, 3); v.connect(d); d.connect(o); for (const x of [C(4, 7), C(5, 0), C(5, 3)]) for (const dt of [-9, 7]) { const s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(x * 0.92, 0); s.frequency.linearRampToValueAtTime(x, 0.08); s.detune.value = dt; const g = c.createGain(); g.gain.value = 0.16; s.connect(g); g.connect(f); s.start() } }],
  ['sy-rewind', 'Rewind', 'fx', 1, (c, o) => { const f = bq(c, 'bandpass', 900, 1.2); f.frequency.setValueAtTime(400, 0); f.frequency.exponentialRampToValueAtTime(3800, 0.96); const g = c.createGain(); g.gain.setValueAtTime(0.0001, 0); g.gain.exponentialRampToValueAtTime(1, 0.95); g.gain.linearRampToValueAtTime(0, 1); const s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(90, 0); s.frequency.exponentialRampToValueAtTime(1900, 0.96); const n = noise(c), m = c.createGain(); m.gain.value = 0.5; n.connect(m); m.connect(f); s.connect(f); f.connect(g); g.connect(o); s.start(); n.start() }],
  ['sy-sub-c', 'Sub (Do)', 'note', 0.9, (c, o) => { tone('sine', [C(2)], 0.88)(c, o) }, 'C'],
  ['sy-reese-c', 'Reese (Do)', 'note', 0.9, (c, o) => { tone('sawtooth', [C(2), C(2) * 1.012, C(2) * 0.988], 0.86, 750)(c, o) }, 'C'],
  ['sy-pluck-c', 'Pluck (Do)', 'note', 0.5, tone('sawtooth', [C(4), C(4) * 1.006], 0.42, 2600), 'C'],
  ['sy-bell-c', 'Cloche FM (Do)', 'note', 1, tone('sine', [C(5), C(6) * 1.41], 0.9), 'C'],
  ['sy-stab-cm', 'Stab rave (Do m)', 'note', 0.6, tone('sawtooth', [C(4), C(4, 3), C(4, 7), C(4, 10), C(3)], 0.5, 3000), 'Cm'],
  ['sy-organ-cm', 'Orgue (Do m)', 'note', 0.5, tone('sine', [C(4), C(5), C(4, 3), C(5, 3), C(4, 7)], 0.48), 'Cm'],
  ['sy-chord-cm', 'Accord doux (Do m9)', 'note', 1.2, tone('triangle', [C(4), C(4, 3), C(4, 7), C(4, 10), C(5, 2)], 1.1, 2200), 'Cm'],
]
const SYNTH: Def[] = RAW.map(([id, nom, cat, dur, make, key]) => ({ id, nom, cat, dur, make, key, origine: 'synthèse' as const }))

/* Ghost snares jungle : vrais coups de caisse claire remontés, écourtés et vidés de leur grave. */
type Ghost = { id: string; nom: string; base: string; semi: number; dec: number; hp: number; lp: number; drive: number }
const GHOSTS: Ghost[] = [
  { id: 'jg-gh-1', nom: 'Ghost jungle sec', base: 'ac-sn-3', semi: 5, dec: 0.07, hp: 320, lp: 14000, drive: 1.4 },
  { id: 'jg-gh-2', nom: 'Ghost jungle claqué', base: 'ac-sn-5', semi: 7, dec: 0.055, hp: 520, lp: 15000, drive: 2.4 },
  { id: 'jg-gh-3', nom: 'Ghost jungle rond', base: 'ac-sn-4', semi: 3, dec: 0.095, hp: 220, lp: 12000, drive: 1.2 },
  { id: 'jg-gh-4', nom: 'Ghost jungle sale', base: 'ac-sn-1', semi: 8, dec: 0.06, hp: 420, lp: 8500, drive: 4.5 },
  { id: 'jg-gh-5', nom: 'Ghost jungle rim', base: 'ac-rim-1', semi: 4, dec: 0.05, hp: 380, lp: 13000, drive: 1.6 },
]
export const SHOTS: Shot[] = [...ACOUSTIC.map((a) => ({ ...a, origine: 'acoustique' as const })), ...SYNTH, ...GHOSTS.map((g) => ({ id: g.id, nom: g.nom, cat: 'snare', origine: 'acoustique' as const })), ...SONICPI.map((a) => ({ ...a, origine: 'acoustique' as const }))]
async function renderGhost(g: Ghost) {
  const b = await getShot(g.base), L = g.dec * 2.2, c = new OfflineAudioContext(1, Math.ceil(L * ctx.sampleRate), ctx.sampleRate), s = c.createBufferSource(), e = c.createGain(), h = bq(c, 'highpass', g.hp, 0.9), l = bq(c, 'lowpass', g.lp, 0.7), sh = shaper(c, g.drive)
  s.buffer = b; s.playbackRate.value = Math.pow(2, g.semi / 12); e.gain.setValueAtTime(1, 0); e.gain.setValueAtTime(1, g.dec * 0.35); e.gain.exponentialRampToValueAtTime(0.001, L * 0.98); e.gain.linearRampToValueAtTime(0, L)
  s.connect(h); h.connect(sh); sh.connect(l); l.connect(e); e.connect(c.destination); s.start()
  return normalize(await c.startRendering())
}
export const CATS: [string, string][] = [['kick', 'Kicks'], ['snare', 'Snares'], ['clap', 'Claps'], ['hat', 'Charleys'], ['tom', 'Toms'], ['cymbal', 'Cymbales'], ['perc', 'Percussions'], ['fx', 'Effets'], ['note', 'Notes'], ['tex', 'Textures']]

const cache = new Map<string, Promise<AudioBuffer>>()
export function getShot(id: string): Promise<AudioBuffer> {
  if (id === 'ac-sn-g') id = 'jg-gh-1'
  let p = cache.get(id)
  if (!p) {
    const s = SYNTH.find((x) => x.id === id), gh = GHOSTS.find((x) => x.id === id)
    p = gh ? renderGhost(gh) : s ? (async () => { const c = new OfflineAudioContext(1, Math.ceil(s.dur * ctx.sampleRate), ctx.sampleRate), o = c.createGain(); o.connect(c.destination); s.make(c, o); return normalize(await c.startRendering()) })()
      : fetch(id.startsWith('sp-') ? `/sounds/sp/${id.slice(3)}.wav` : `/sounds/${id}.wav`).then((r) => { if (!r.ok) throw new Error(`Son manquant : ${id}`); return r.arrayBuffer() }).then((a) => ctx.decodeAudioData(a))
    cache.set(id, p)
  }
  return p
}

export const sansAccent = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Un autre son de la même catégorie. Une ghost reste une ghost. */
export function sonHasard(id: string) {
  const s = SHOTS.find((x) => x.id === id); if (!s) return id
  const pool = SHOTS.filter((x) => x.id !== id && (id.startsWith('jg-gh') ? x.id.startsWith('jg-gh') : x.cat === s.cat && !x.id.startsWith('jg-gh')))
  return pool.length ? pool[Math.floor(Math.random() * pool.length)].id : id
}
