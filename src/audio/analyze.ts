export type Scan = { bpm: number; conf: number; beat0: number; key: string | null; camelot: string | null; keyConf: number }

function fft(re: Float64Array, im: Float64Array) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a)
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const u = i + j, v = u + len / 2, xr = re[v] * cr - im[v] * ci, xi = re[v] * ci + im[v] * cr; re[v] = re[u] - xr; im[v] = im[u] - xi; re[u] += xr; im[u] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t } }
  }
}

function onsets(x: Float32Array, sr: number, onP: (p: number) => void) {
  const N = 1024, hop = Math.round(sr / 172.27), frames = Math.max(0, Math.floor((x.length - N) / hop)), o = new Float32Array(frames)
  const win = new Float64Array(N).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)), B = N >> 1, prev = new Float64Array(B), re = new Float64Array(N), im = new Float64Array(N)
  const top = Math.min(B, Math.round(9000 / sr * N))
  for (let t = 0; t < frames; t++) {
    const a = t * hop; for (let i = 0; i < N; i++) { re[i] = x[a + i] * win[i]; im[i] = 0 }
    fft(re, im); let f = 0
    for (let k = 1; k < top; k++) { const m = Math.log1p(200 * Math.hypot(re[k], im[k])); const d = m - prev[k]; if (d > 0) f += d; prev[k] = m }
    o[t] = f; if (t % 4000 === 0) onP(0.1 + 0.55 * t / frames)
  }
  const W = 86; let s = 0; const out = new Float32Array(frames)
  for (let i = 0; i < frames; i++) { s += o[i]; if (i > W) s -= o[i - W - 1]; const m = s / Math.min(i + 1, W + 1); out[i] = Math.max(0, o[i] - m) }
  return { o: out, rate: sr / hop }
}

function acf(o: Float32Array) {
  let n = 1; while (n < o.length * 2) n <<= 1
  const re = new Float64Array(n), im = new Float64Array(n); re.set(o); fft(re, im)
  for (let i = 0; i < n; i++) { re[i] = re[i] * re[i] + im[i] * im[i]; im[i] = 0 }
  fft(re, im); const a = new Float64Array(o.length), z = re[0] || 1
  for (let i = 0; i < o.length; i++) a[i] = re[i] / z * (o.length / Math.max(1, o.length - i))
  return a
}

function tempo(o: Float32Array, rate: number) {
  const a = acf(o), at = (l: number) => { if (l >= a.length - 1) return 0; const i = Math.floor(l), t = l - i; return a[i] * (1 - t) + a[i + 1] * t }
  const maxLag = a.length - 2
  const score = (bpm: number) => { const l = 60 * rate / bpm; let s = 0; for (let m = 1; m <= 8; m++) { if (l * m > maxLag) break; s += at(l * m) * (m % 4 === 0 ? 1.2 : m % 2 === 0 ? 1.05 : 1) } return s }
  let best = 140, bs = -1, sum = 0, cnt = 0
  for (let b = 70; b <= 190; b += 0.1) { const pr = Math.exp(-0.5 * Math.pow(Math.log2(b / 145) / 0.75, 2)), s = score(b) * pr; sum += s; cnt++; if (s > bs) { bs = s; best = b } }
  // Affinage sur des périodes longues pour gagner en précision
  const fine = (b: number, r: number, st: number) => { let w = b, q = -1; for (let x = b - r; x <= b + r; x += st) { const l = 60 * rate / x; let s = 0; for (let m = 4; m <= 64; m += 4) { if (l * m > maxLag) break; s += at(l * m) } if (s > q) { q = s; w = x } } return w }
  let bpm = fine(fine(best, 0.6, 0.02), 0.06, 0.005)
  if (Math.abs(bpm - Math.round(bpm)) < 0.12) bpm = Math.round(bpm); else bpm = Math.round(bpm * 10) / 10
  return { bpm, conf: Math.min(1, Math.max(0, (bs / (sum / cnt) - 1) / 1.5)) }
}

function phase(o: Float32Array, rate: number, bpm: number) {
  const P = 60 * rate / bpm, B = Math.max(1, Math.round(P)); let best = 0, bs = -1
  for (let b = 0; b < B; b++) { let s = 0; for (let x = b; x < o.length; x += P) { const i = Math.round(x); s += o[i] ?? 0 } if (s > bs) { bs = s; best = b } }
  return best / rate
}

const PITCH = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
const MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
const CAM_MIN: Record<string, string> = { 'G#': '1A', 'D#': '2A', 'A#': '3A', F: '4A', C: '5A', G: '6A', D: '7A', A: '8A', E: '9A', B: '10A', 'F#': '11A', 'C#': '12A' }
const CAM_MAJ: Record<string, string> = { B: '1B', 'F#': '2B', 'C#': '3B', 'G#': '4B', 'D#': '5B', 'A#': '6B', F: '7B', C: '8B', G: '9B', D: '10B', A: '11B', E: '12B' }
export const camelotOf = (key: string | null) => { if (!key) return null; const m = key.endsWith('m'); const r = m ? key.slice(0, -1) : key; return (m ? CAM_MIN : CAM_MAJ)[r] ?? null }

function detectKey(x: Float32Array, sr: number, onP: (p: number) => void) {
  const D = Math.max(1, Math.floor(sr / 11025)), srd = sr / D, m = new Float32Array(Math.floor(x.length / D))
  for (let i = 0; i < m.length; i++) { let s = 0; for (let k = 0; k < D; k++) s += x[i * D + k]; m[i] = s / D }
  const N = 8192, hop = 4096, chroma = new Float64Array(12), re = new Float64Array(N), im = new Float64Array(N)
  const win = new Float64Array(N).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)), map = new Int8Array(N / 2).fill(-1), w = new Float64Array(N / 2)
  for (let k = 1; k < N / 2; k++) { const f = k * srd / N; if (f < 40 || f > 2100) continue; const mid = 12 * Math.log2(f / 440) + 69, r = Math.round(mid); if (Math.abs(mid - r) > 0.42) continue; map[k] = ((r % 12) + 12) % 12; w[k] = f < 260 ? 2.4 : 1 }
  const count = Math.max(1, Math.floor((m.length - N) / hop))
  for (let t = 0; t < count; t++) {
    for (let i = 0; i < N; i++) { re[i] = (m[t * hop + i] ?? 0) * win[i]; im[i] = 0 }
    fft(re, im); const c = new Float64Array(12)
    for (let k = 1; k < N / 2; k++) if (map[k] >= 0) c[map[k]] += w[k] * (re[k] * re[k] + im[k] * im[k])
    const mx = Math.max(...c) || 1; for (let i = 0; i < 12; i++) chroma[i] += Math.sqrt(c[i] / mx)
    if (t % 80 === 0) onP(0.7 + 0.28 * t / count)
  }
  const mean = (a: ArrayLike<number>) => { let s = 0; for (let i = 0; i < 12; i++) s += a[i]; return s / 12 }
  const corr = (p: number[], r: number) => { const mc = mean(chroma), mp = mean(p); let n = 0, a = 0, b = 0; for (let i = 0; i < 12; i++) { const x1 = chroma[(i + r) % 12] - mc, y = p[i] - mp; n += x1 * y; a += x1 * x1; b += y * y } return n / Math.sqrt(a * b || 1) }
  const all: { key: string; v: number }[] = []
  for (let r = 0; r < 12; r++) { all.push({ key: PITCH[r], v: corr(MAJ, r) }); all.push({ key: PITCH[r] + 'm', v: corr(MIN, r) }) }
  all.sort((a, b) => b.v - a.v)
  const flat = Math.max(...chroma) / (mean(chroma) || 1)
  if (all[0].v < 0.45 || flat < 1.25) return { key: null, keyConf: 0 }
  return { key: all[0].key, keyConf: Math.min(1, (all[0].v - 0.45) / 0.45) }
}

export function analyze(chs: Float32Array[], sr: number, onP: (p: number) => void = () => {}): Scan {
  const n = chs[0].length, mono = new Float32Array(n)
  for (const c of chs) for (let i = 0; i < n; i++) mono[i] += c[i] / chs.length
  onP(0.05)
  const max = Math.floor(sr * 180), start = n > max ? Math.floor((n - max) / 2) : 0, seg = n > max ? mono.subarray(start, start + max) : mono
  const { o, rate } = onsets(seg, sr, onP)
  const { bpm, conf } = tempo(o, rate)
  const beat = 60 / bpm, ph = phase(o, rate, bpm), abs = start / sr + ph, beat0 = abs - Math.floor(abs / beat) * beat
  const { key, keyConf } = detectKey(seg, sr, onP); onP(1)
  return { bpm, conf, beat0, key, camelot: camelotOf(key), keyConf }
}
