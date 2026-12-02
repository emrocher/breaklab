class Crusher extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: 'bits', defaultValue: 8, minValue: 1, maxValue: 16 }, { name: 'down', defaultValue: 4, minValue: 1, maxValue: 64 }] }
  constructor() { super(); this.h = [0, 0]; this.c = 0 }
  process(inp, out, p) {
    const a = inp[0], b = out[0]; if (!a || !a.length) return true
    const q = Math.pow(2, p.bits[0]) / 2, d = p.down[0]
    for (let i = 0; i < b[0].length; i++) {
      if (this.c <= 0) { this.c += d; for (let k = 0; k < b.length; k++) this.h[k] = Math.round((a[k] || a[0])[i] * q) / q }
      this.c--
      for (let k = 0; k < b.length; k++) b[k][i] = this.h[k]
    }
    return true
  }
}
registerProcessor('crusher', Crusher)

/* Lecteur de platine : lit en avant et en arrière, boucles, rolls, scratch. */
class Deck extends AudioWorkletProcessor {
  constructor() {
    super(); this.l = null; this.r = null; this.len = 0; this.pos = 0; this.rate = 1; this.cur = 0; this.bend = 0
    this.playing = false; this.scr = null; this.loop = null; this.roll = null; this.shadow = 0; this.n = 0
    this.port.onmessage = (e) => {
      const m = e.data
      if (m.load) { this.l = m.load[0]; this.r = m.load[1] || m.load[0]; this.len = this.l.length; this.pos = 0; this.cur = 0; this.playing = false; this.loop = null; this.roll = null; this.scr = null }
      if ('play' in m) this.playing = m.play
      if ('seek' in m) { this.pos = Math.max(0, Math.min(this.len - 4, m.seek)); this.shadow = this.pos }
      if ('rate' in m) this.rate = m.rate
      if ('bend' in m) this.bend = m.bend
      if ('scr' in m) this.scr = m.scr
      if ('loop' in m) this.loop = m.loop
      if ('roll' in m) { if (m.roll) { this.shadow = this.pos; this.roll = m.roll } else { if (this.roll) this.pos = this.shadow; this.roll = null } }
    }
  }
  process(_, out) {
    const L = out[0][0], R = out[0][1] || L, n = L.length
    if (!this.l) { this.report(n); return true }
    const l = this.l, r = this.r, len = this.len
    const target = this.scr !== null ? this.scr : this.playing ? this.rate + this.bend : 0
    const k = this.scr !== null ? 0.02 : 0.006
    for (let i = 0; i < n; i++) {
      this.cur += (target - this.cur) * k
      if (Math.abs(this.cur) < 1e-4 && target === 0) { L[i] = R[i] = 0; continue }
      const p = this.pos, a = Math.floor(p), t = p - a
      if (a < 1 || a >= len - 2) { L[i] = R[i] = 0 } else {
        const f = (d, x) => { const y0 = d[x - 1], y1 = d[x], y2 = d[x + 1], y3 = d[x + 2]; return y1 + 0.5 * t * (y2 - y0 + t * (2 * y0 - 5 * y1 + 4 * y2 - y3 + t * (3 * (y1 - y2) + y3 - y0))) }
        L[i] = f(l, a); R[i] = r === l ? L[i] : f(r, a)
      }
      this.pos += this.cur
      if (this.roll) { this.shadow += this.cur; if (this.pos >= this.roll[1]) this.pos -= this.roll[1] - this.roll[0] }
      else if (this.loop && this.cur > 0 && this.pos >= this.loop[1]) this.pos -= this.loop[1] - this.loop[0]
      if (this.pos < 0) this.pos = 0
      if (this.pos >= len - 3) { this.pos = len - 3; if (this.playing) { this.playing = false; this.port.postMessage({ ended: true }) } }
    }
    this.report(n)
    return true
  }
  report(n) { this.n += n; if (this.n >= 1024) { this.n = 0; this.port.postMessage({ pos: this.pos, playing: this.playing, rate: this.cur }) } }
}
registerProcessor('deck', Deck)
