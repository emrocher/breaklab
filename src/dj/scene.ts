import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { BEATFX, dj, JUMPS, PADFX, ROLLS, SAMPLES, type Deck, type PadMode } from './mixer'

type Ctl = { label: string; hit: THREE.Object3D; kind: 'knob' | 'faderX' | 'faderZ' | 'btn' | 'jog'; get?: () => number; set?: (v: number) => void; def?: number; down?: (shift: boolean) => void; up?: () => void; min?: number; max?: number; axis?: [number, number]; deck?: Deck; c?: [number, number] }
const W = 76, D = 38, H = 3.4, TOP = H + 0.02
const PADCOL: Record<PadMode, string> = { cue: '#19e3ff', roll: '#ff7a00', sampler: '#ff2bd6', jump: '#39ff14', fx: '#ffd400' }
const MODES: [PadMode, string][] = [['cue', 'CUES'], ['roll', 'ROLL'], ['sampler', 'SAMPLES'], ['jump', 'SAUTS'], ['fx', 'FX']]
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

export class Scene {
  private r: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(30, 1, 1, 400); private ctls: Ctl[] = []; private hits: THREE.Object3D[] = []
  private ray = new THREE.Raycaster(); private ro: ResizeObserver; private raf = 0; private fr: (() => void)[] = []; private last = performance.now(); private view = 0; private camT = 1; private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP); private drag: { c: Ctl; y: number; x: number; v: number; a?: number; t?: number; edge?: boolean } | null = null
  onHover?: (t: string) => void
  private idle = 0; private lastMove = 0
  constructor(private cv: HTMLCanvasElement, private decks: [Deck, Deck]) {
    this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); this.r.setPixelRatio(Math.min(1.5, devicePixelRatio)); this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05
    const pm = new THREE.PMREMGenerator(this.r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.05).texture; this.scene.environmentIntensity = 0.55; pm.dispose()
    const key = new THREE.DirectionalLight('#ffffff', 1.6); key.position.set(-20, 60, 30); this.scene.add(key)
    this.build(); this.setView(0)
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(cv.parentElement!); this.resize()
    cv.addEventListener('pointerdown', this.pd); cv.addEventListener('pointermove', this.pm); addEventListener('pointerup', this.pu); cv.addEventListener('dblclick', this.dbl)
    this.loop()
  }
  setView(v: number) { this.view = v; this.camT = 0 }
  private camPos() { const asp = Math.max(0.5, this.cv.clientWidth / Math.max(1, this.cv.clientHeight)), tf = Math.tan(THREE.MathUtils.degToRad(15)), dist = Math.max((W / 2 + 2.5) / (tf * asp), (D / 2 + 5) / tf) * 1.02; return this.view === 0 ? new THREE.Vector3(0, dist * 0.96, dist * 0.34) : new THREE.Vector3(0, dist * 0.56, dist * 0.8) }
  private resize() { const p = this.cv.parentElement!, w = p.clientWidth, h = p.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.camT = Math.min(this.camT, 0.9); this.cam.position.copy(this.camPos()); this.cam.lookAt(0, 0, 0.5) }

  private add(c: Ctl) { this.ctls.push(c); c.hit.userData.ctl = c; this.hits.push(c.hit) }
  private build() {
    const metal = new THREE.MeshStandardMaterial({ color: '#17161d', metalness: 0.75, roughness: 0.42 }), panel = new THREE.MeshStandardMaterial({ color: '#0b0a11', metalness: 0.5, roughness: 0.55 }), rubber = new THREE.MeshStandardMaterial({ color: '#111014', roughness: 0.8 }), steel = new THREE.MeshStandardMaterial({ color: '#b9bcc6', metalness: 1, roughness: 0.3 }), white = new THREE.MeshStandardMaterial({ color: '#f4f2ff', roughness: 0.5 }), inv = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    const add = (m: THREE.Object3D) => { this.scene.add(m); return m }
    add(new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 4, 0.9), metal)).position.y = H / 2

    // Sérigraphie du dessus, dessinée une fois
    const sc = 27, cn = document.createElement('canvas'); cn.width = W * sc; cn.height = D * sc; const x = cn.getContext('2d')!
    x.fillStyle = '#0d0c14'; x.fillRect(0, 0, cn.width, cn.height)
    const X = (a: number) => (a + W / 2) * sc, Z = (b: number) => (b + D / 2) * sc
    const lab = (a: number, b: number, t: string, s = 13, c = '#c8c4dc', al: CanvasTextAlign = 'center', font = 'Space Grotesk Variable,sans-serif') => { x.fillStyle = c; x.font = `600 ${s}px ${font}`; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(t, X(a), Z(b)) }
    x.strokeStyle = '#ffffff30'; x.lineWidth = 2; for (const a of [-12.2, 12.2]) { x.beginPath(); x.moveTo(X(a), Z(-18)); x.lineTo(X(a), Z(18)); x.stroke() }
    const brush = x.createLinearGradient(X(-12), 0, X(12), 0); brush.addColorStop(0, '#15131f'); brush.addColorStop(.5, '#1d1a2b'); brush.addColorStop(1, '#15131f'); x.fillStyle = brush; x.fillRect(X(-12.1), Z(-18.8), 24.2 * sc, 37.6 * sc)
    lab(0, 17.6, 'BREAKLAB  DX-2', 21, '#39ff14', 'center', 'Anton,sans-serif')
    this.fr.length = 0
    const knob = (px: number, pz: number, label: string, get: () => number, set: (v: number) => void, min: number, max: number, def: number, col = '#f4f2ff', r = 1.25) => {
      const g = new THREE.Group(); g.position.set(px, TOP, pz); const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, 1.5, 24), rubber); cap.position.y = 0.75; g.add(cap)
      const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.05, 24), steel); top.position.y = 1.51; g.add(top)
      const ptr = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, r * 0.78), new THREE.MeshBasicMaterial({ color: col })); ptr.position.set(0, 1.56, -r * 0.42); g.add(ptr); add(g)
      lab(px, pz + r + 0.72, label, 12); this.add({ label, hit: cap, kind: 'knob', get, set, def, min, max })
      this.fr.push(() => { g.rotation.y = -((get() - min) / (max - min) - 0.5) * 4.9 })
    }
    const fader = (px: number, pz: number, len: number, axis: 'x' | 'z', label: string, get: () => number, set: (v: number) => void, def: number, col: string) => {
      const horiz = axis === 'x', slot = new THREE.Mesh(new THREE.BoxGeometry(horiz ? len + 1.6 : 0.5, 0.05, horiz ? 0.5 : len + 1.6), new THREE.MeshBasicMaterial({ color: '#000' })); slot.position.set(px, TOP + 0.01, pz); add(slot)
      for (let i = 0; i <= 10; i++) { const t = i / 10 - 0.5; x.fillStyle = '#ffffff66'; if (horiz) x.fillRect(X(px + t * len) - 1, Z(pz + 1.1), 2, 8); else x.fillRect(X(px + 1.1), Z(pz + t * len) - 1, 10, 2) }
      const cap = new THREE.Group(); const b = new THREE.Mesh(new RoundedBoxGeometry(horiz ? 1.3 : 2.5, 1.1, horiz ? 2.5 : 1.3, 2, 0.2), rubber); b.position.y = 0.6; cap.add(b); const li = new THREE.Mesh(new THREE.BoxGeometry(horiz ? 0.18 : 2.5, 0.04, horiz ? 2.5 : 0.18), new THREE.MeshBasicMaterial({ color: col })); li.position.y = 1.17; cap.add(li); cap.position.y = TOP; add(cap)
      const hit = new THREE.Mesh(new THREE.BoxGeometry(horiz ? len + 3 : 3.4, 1.6, horiz ? 3.4 : len + 3), inv); hit.position.set(px, TOP + 0.8, pz); add(hit)
      const a = horiz ? px - len / 2 : pz - len / 2; this.add({ label, hit, kind: horiz ? 'faderX' : 'faderZ', get, set, def, min: 0, max: 1, axis: [a, a + len] })
      this.fr.push(() => { const v = a + get() * len; cap.position.x = horiz ? v : px; cap.position.z = horiz ? pz : v })
    }
    const led = (col: string) => new THREE.MeshStandardMaterial({ color: '#17151f', emissive: col, emissiveIntensity: 0.1, roughness: 0.45 })
    const btn = (px: number, pz: number, w: number, d: number, label: string, col: string, down: (s: boolean) => void, lit: () => boolean, up?: () => void, round = false, under = true) => {
      const m = led(col), geo = round ? new THREE.CylinderGeometry(w / 2, w / 2, 0.8, 28) : new RoundedBoxGeometry(w, 0.8, d, 2, 0.16), b = new THREE.Mesh(geo, m); b.position.set(px, TOP + 0.4, pz); add(b)
      if (under) lab(px, pz + d / 2 + 0.62, label, 11.5); this.add({ label, hit: b, kind: 'btn', down, up })
      this.fr.push(() => { m.emissiveIntensity = lit() ? 2.4 : 0.14; const pr = this.drag?.c.hit === b; b.position.y = TOP + (pr ? 0.25 : 0.4) })
      return m
    }

    // Platines
    this.decks.forEach((d, n) => {
      const cx = n === 0 ? -24.6 : 24.6, jx = cx - 1.4, jz = -4.6, R = 8.6, accent = n === 0 ? '#19e3ff' : '#ff2bd6'
      lab(cx + 10.3, -17.1, `PLATINE ${n === 0 ? 'A' : 'B'}`, 13, accent)
      const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.55, R + 0.55, 0.35, 64), panel); base.position.set(jx, TOP + 0.17, jz); add(base)
      const ringL = new THREE.Mesh(new THREE.TorusGeometry(R + 0.42, 0.09, 8, 72), new THREE.MeshBasicMaterial({ color: accent })); ringL.rotation.x = Math.PI / 2; ringL.position.set(jx, TOP + 0.38, jz); add(ringL)
      const jog = new THREE.Group(); jog.position.set(jx, TOP + 0.35, jz); add(jog)
      const plat = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.9, 72), new THREE.MeshStandardMaterial({ color: '#2d2d36', metalness: 1, roughness: 0.34 })); plat.position.y = 0.45; jog.add(plat)
      const edge = new THREE.Mesh(new THREE.TorusGeometry(R - 0.1, 0.34, 8, 72), rubber); edge.rotation.x = Math.PI / 2; edge.position.y = 0.9; jog.add(edge)
      for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, dot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.65), steel); dot.position.set(Math.cos(a) * (R - 1.15), 0.93, Math.sin(a) * (R - 1.15)); dot.rotation.y = -a + Math.PI / 2; jog.add(dot) }
      const cnv = document.createElement('canvas'); cnv.width = cnv.height = 256; const tex = new THREE.CanvasTexture(cnv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4
      const disp = new THREE.Mesh(new THREE.CircleGeometry(3.7, 48), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); disp.rotation.x = -Math.PI / 2; disp.position.set(jx, TOP + 1.42, jz); add(disp)
      const ctx2 = cnv.getContext('2d')!
      let tick = 0, ang = 0
      const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
      const draw = (dt: number) => {
        ang += (d.playing || d.scratching ? (d.scratching ? 0 : d.rate) : 0) * dt * 3.46; if (!this.drag || this.drag.c !== jogC) jog.rotation.y = -ang
        if ((tick = (tick + 1) % 3)) return
        const c = ctx2; c.fillStyle = '#05040a'; c.fillRect(0, 0, 256, 256); const left = d.dur ? d.dur - d.pos : 0
        c.strokeStyle = '#ffffff25'; c.lineWidth = 8; c.beginPath(); c.arc(128, 128, 118, 0, 7); c.stroke(); c.strokeStyle = accent; c.beginPath(); c.arc(128, 128, 118, -Math.PI / 2, -Math.PI / 2 + (d.dur ? d.pos / d.dur : 0) * 6.283); c.stroke()
        c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '60px Anton'; c.fillText(d.curBpm ? d.curBpm.toFixed(1) : '---', 128, 128); c.fillStyle = accent; c.font = '600 21px Space Grotesk Variable'; c.fillText(d.loading ? 'CHARGEMENT' : d.dur ? `-${fmt(left)}` : 'VIDE', 128, 164); c.fillStyle = '#ffd400'; c.fillText(d.key ?? '', 128, 192); c.fillStyle = '#a29dbd'; c.font = '500 16px Space Grotesk Variable'; c.fillText(`${d.tempo >= 0 ? '+' : ''}${(d.tempo * 16).toFixed(1)} %`, 128, 62)
        const a = ang * 1, mx = 128 + Math.sin(a) * 102, my = 128 - Math.cos(a) * 102; c.fillStyle = '#fff'; c.beginPath(); c.arc(mx, my, 7, 0, 7); c.fill(); tex.needsUpdate = true
      }
      this.fr.push(() => draw(this.dt))
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.4, R + 0.4, 1.6, 32), inv); hit.position.set(jx, TOP + 0.8, jz); add(hit)
      const jogC: Ctl = { label: `Jog ${n ? 'B' : 'A'} : scratch au centre, pousse sur le bord`, hit, kind: 'jog', deck: d, c: [jx, jz] }; this.add(jogC)

      // Boucle et sync, en haut
      const lz = -16.2
      btn(cx - 10.5, lz, 2.4, 1.3, 'BOUCLE', '#ffd400', () => d.autoLoop(), () => !!d.loop)
      btn(cx - 7.2, lz, 1.9, 1.3, '÷2', '#ffd400', () => d.loopSize(0.5), () => false)
      btn(cx - 4.5, lz, 1.9, 1.3, '×2', '#ffd400', () => d.loopSize(2), () => false)
      btn(cx + 10.3, -13.4, 3.2, 1.5, 'SYNC', '#19e3ff', () => { d.sync(this.decks[n ? 0 : 1]) }, () => false)
      fader(cx + 10.3, -2, 14, 'z', 'Tempo', () => (d.tempo + 1) / 2, (v) => { d.tempo = v * 2 - 1; d.apply() }, 0.5, accent)
      lab(cx + 10.3, 6.6, 'TEMPO ±16', 11)
      // Play, cue
      btn(cx - 10.9, 8.1, 3.9, 3.9, 'CUE', '#ff7a00', () => d.cueDown(), () => d.pos === d.cue && !!d.dur, () => d.cueUp(), true)
      btn(cx - 10.9, 13.9, 3.9, 3.9, 'PLAY', '#39ff14', () => d.togglePlay(), () => d.playing, undefined, true)
      // Pads
      const px0 = cx - 6.3, pw = 3.5, gap = 4.3
      MODES.forEach(([m, name], i) => btn(px0 - 0.2 + i * 3.35, 6.1, 3.05, 1, name, PADCOL[m], () => { d.pad = m }, () => d.pad === m, undefined, false, false).name)
      MODES.forEach(([, name], i) => lab(px0 - 0.2 + i * 3.35, 7.15, name, 10))
      for (let i = 0; i < 8; i++) {
        const c = i % 4, l = i < 4 ? 0 : 1, mat = led('#ffffff'), b = new THREE.Mesh(new RoundedBoxGeometry(pw, 0.9, pw * 0.86, 2, 0.28), mat); b.position.set(px0 + c * gap, TOP + 0.45, 10 + l * 4.2); add(b)
        const name = () => d.pad === 'cue' ? `Hot cue ${i + 1} (Maj pour effacer)` : d.pad === 'roll' ? `Roll ${ROLLS[i] < 1 ? `1/${1 / ROLLS[i]}` : ROLLS[i]} temps` : d.pad === 'jump' ? `Saut ${JUMPS[i] > 0 ? '+' : ''}${JUMPS[i]} temps` : d.pad === 'fx' ? `${PADFX[i][0]} : maintiens` : SAMPLES[i][1]
        const ctl: Ctl = { label: 'Pad', hit: b, kind: 'btn', down: (s) => d.padDown(i, s), up: () => d.padUp() }; Object.defineProperty(ctl, 'label', { get: name }); this.add(ctl)
        const col = new THREE.Color()
        this.fr.push(() => { col.set(PADCOL[d.pad]); mat.emissive.copy(col); const pressed = this.drag?.c.hit === b, lit = d.pad === 'cue' ? d.hot[i] !== null : true; mat.emissiveIntensity = pressed ? 3.6 : lit ? (d.pad === 'cue' ? 2 : 0.9) : 0.09; b.position.y = TOP + (pressed ? 0.28 : 0.45) })
      }
    })

    // Table de mixage
    this.decks.forEach((d, n) => {
      const x0 = n === 0 ? -7.2 : 7.2, ac = n === 0 ? '#19e3ff' : '#ff2bd6'
      const k = (z: number, l: string, g: () => number, s: (v: number) => void, min = -1, max = 1, def = 0, c = '#f4f2ff') => knob(x0, z, l, g, (v) => { s(v); d.apply() }, min, max, def, c)
      k(-16, 'GAIN', () => d.trim, (v) => { d.trim = v }, 0, 1.4, 0.85); k(-11.9, 'AIGUS', () => d.hiG, (v) => { d.hiG = v }); k(-7.8, 'MÉDIUMS', () => d.mid, (v) => { d.mid = v }); k(-3.7, 'GRAVES', () => d.low, (v) => { d.low = v }); k(0.4, 'FILTRE', () => d.color, (v) => { d.color = v }, -1, 1, 0, ac)
      fader(x0, 8.5, 8.5, 'z', `Volume ${n ? 'B' : 'A'}`, () => 1 - d.fader, (v) => { d.fader = 1 - v; d.apply() }, 0.2, ac)
    })
    fader(0, 15.1, 11, 'x', 'Crossfader', () => (dj.xf + 1) / 2, (v) => { dj.xf = v * 2 - 1; dj.apply() }, 0.5, '#39ff14')
    lab(-7.8, 16.2, 'A', 14); lab(7.8, 16.2, 'B', 14)
    knob(0, -16, 'MASTER', () => dj.vol, (v) => { dj.vol = v; dj.apply() }, 0, 1.2, 0.9, '#39ff14', 1.15)
    // Vumètres
    const N = 14, ledG = new THREE.BoxGeometry(0.75, 0.05, 0.36), ledM = new THREE.MeshBasicMaterial({ toneMapped: false }), vu = new THREE.InstancedMesh(ledG, ledM, N * 2), dm = new THREE.Object3D(), cl = new THREE.Color()
    for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) { dm.position.set(c ? 0.6 : -0.6, TOP + 0.04, -3.7 - i * 0.56 + 0); dm.updateMatrix(); vu.setMatrixAt(c * N + i, dm.matrix) } this.scene.add(vu)
    const td = new Float32Array(512), rms = (a: AnalyserNode) => { a.getFloatTimeDomainData(td); let s = 0; for (let i = 0; i < 512; i++) s += td[i] * td[i]; return Math.sqrt(s / 512) }
    const lv = [0, 0]
    this.fr.push(() => { this.decks.forEach((d, c) => { lv[c] = Math.max(rms(d.meter) * 3.2, lv[c] * 0.86); for (let i = 0; i < N; i++) { const on = lv[c] * N > i; cl.set(i > 11 ? '#ff2b2b' : i > 8 ? '#ffd400' : '#39ff14'); if (!on) cl.multiplyScalar(0.07); vu.setColorAt(c * N + i, cl) } }); vu.instanceColor!.needsUpdate = true })
    // Effets
    const lcdC = document.createElement('canvas'); lcdC.width = 360; lcdC.height = 64; const lcdT = new THREE.CanvasTexture(lcdC); lcdT.colorSpace = THREE.SRGBColorSpace; const lcd = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 1.67), new THREE.MeshBasicMaterial({ map: lcdT, toneMapped: false })); lcd.rotation.x = -Math.PI / 2; lcd.position.set(0, TOP + 0.03, -1.75); add(lcd)
    let lcdK = ''; const lcd2 = lcdC.getContext('2d')!
    void document.fonts.load('38px Anton').then(() => { lcdK = '' })
    this.fr.push(() => { const k = `${dj.fxType}${dj.fxOn}${dj.fxTo}`; if (k === lcdK) return; lcdK = k; const c = lcd2; c.fillStyle = dj.fxOn ? '#39ff14' : '#05040a'; c.fillRect(0, 0, 360, 64); c.fillStyle = dj.fxOn ? '#06140a' : '#39ff14'; c.font = '38px Anton'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(BEATFX[dj.fxType][1].toUpperCase(), 14, 34); c.textAlign = 'right'; c.fillText(['A', 'B', 'A+B'][dj.fxTo], 346, 34); lcdT.needsUpdate = true })
    knob(-1.9, 1.2, 'TYPE', () => dj.fxType, (v) => { dj.fxType = Math.round(v); dj.fx() }, 0, BEATFX.length - 1, 0, '#39ff14', 1.05)
    knob(1.9, 1.2, 'DOSE', () => dj.fxDepth, (v) => { dj.fxDepth = v; dj.fx() }, 0, 1, 0.5, '#39ff14', 1.05)
    knob(-1.9, 5.3, 'TEMPS', () => dj.fxBeats, (v) => { dj.fxBeats = Math.round(v * 4) / 4; dj.fx() }, 0.25, 2, 0.75, '#ffd400', 1.05)
    btn(1.9, 5.2, 2.5, 2.1, 'EFFET', '#39ff14', () => { dj.fxOn = !dj.fxOn; dj.fx() }, () => dj.fxOn)
    ;[['A', 0], ['B', 1], ['A+B', 2]].forEach(([t, v], i) => btn(-2.2 + i * 2.2, 9.1, 1.8, 1, t as string, '#ffd400', () => { dj.fxTo = v as number; dj.fx() }, () => dj.fxTo === v))
    // Échantillons de volume
    knob(0, 12, 'SAMPLES', () => dj.sampleV, (v) => { dj.sampleV = v; dj.apply() }, 0, 1, 0.8, '#ff2bd6', 0.95)

    const top = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.8, D - 1.8), new THREE.MeshStandardMaterial({ map: this.tx(cn), metalness: 0.2, roughness: 0.62 })); top.geometry.attributes.uv.needsUpdate = true
    const u = top.geometry.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < u.count; i++) u.setXY(i, 0.9 / W + u.getX(i) * (1 - 1.8 / W), 0.9 / D + u.getY(i) * (1 - 1.8 / D))
    top.rotation.x = -Math.PI / 2; top.position.y = H + 0.005; add(top)

    // Halo arc-en-ciel sous l'appareil
    const g = document.createElement('canvas'); g.width = 512; g.height = 256; const h = g.getContext('2d')!, gr = h.createLinearGradient(0, 0, 512, 0); ['#ff2bd6', '#ff7a00', '#ffd400', '#39ff14', '#19e3ff', '#8a3bff'].forEach((c, i) => gr.addColorStop(i / 5, c)); h.fillStyle = gr; h.fillRect(0, 0, 512, 256)
    h.globalCompositeOperation = 'destination-in'; const m = h.createRadialGradient(256, 128, 40, 256, 128, 256); m.addColorStop(0, '#000'); m.addColorStop(0.72, '#000a'); m.addColorStop(1, '#0000'); h.setTransform(1, 0, 0, 0.5, 0, 64); h.fillStyle = m; h.fillRect(0, -128, 512, 512); h.setTransform(1, 0, 0, 1, 0, 0)
    const glowTex = new THREE.CanvasTexture(g); glowTex.colorSpace = THREE.SRGBColorSpace; const gl = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.42, D * 1.75), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); gl.rotation.x = -Math.PI / 2; gl.position.y = -0.05; add(gl); this.glow = gl.material as THREE.MeshBasicMaterial
  }
  private glow!: THREE.MeshBasicMaterial
  private tx(c: HTMLCanvasElement) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
  private dt = 0

  private pick(e: PointerEvent) { const r = this.cv.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), this.cam); const h = this.ray.intersectObjects(this.hits, false); return (h[0]?.object.userData.ctl as Ctl) ?? null }
  private ground(e: PointerEvent) { const r = this.cv.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), this.cam); return this.ray.ray.intersectPlane(this.plane, new THREE.Vector3()) }
  private setFader(c: Ctl, e: PointerEvent) { const p = this.ground(e); if (!p) return; const a = c.kind === 'faderX' ? p.x : p.z, [x0, x1] = c.axis!; c.set!(clamp((a - x0) / (x1 - x0), 0, 1)) }
  private pd = (e: PointerEvent) => {
    const c = this.pick(e); if (!c) return; this.cv.setPointerCapture(e.pointerId); e.preventDefault()
    this.drag = { c, y: e.clientY, x: e.clientX, v: c.get?.() ?? 0 }
    if (c.kind === 'btn') c.down?.(e.shiftKey)
    if (c.kind === 'faderX' || c.kind === 'faderZ') this.setFader(c, e)
    if (c.kind === 'jog') { const p = this.ground(e); if (p) { const dx = p.x - c.c![0], dz = p.z - c.c![1], r = Math.hypot(dx, dz); this.drag.a = Math.atan2(dz, dx); this.drag.t = performance.now(); this.drag.edge = r > 6.6; if (!this.drag.edge) c.deck!.scr(0) } }
  }
  private pm = (e: PointerEvent) => {
    const d = this.drag
    if (!d) { const c = this.pick(e); this.cv.style.cursor = c ? (c.kind === 'btn' ? 'pointer' : 'grab') : 'default'; if (c) this.onHover?.(c.label); else this.onHover?.(''); return }
    const c = d.c
    if (c.kind === 'knob') { const dv = ((d.y - e.clientY) + (e.clientX - d.x)) / 150 * (c.max! - c.min!); c.set!(clamp(d.v + dv, c.min!, c.max!)) }
    else if (c.kind === 'faderX' || c.kind === 'faderZ') this.setFader(c, e)
    else if (c.kind === 'jog') { const p = this.ground(e); if (!p) return; const a = Math.atan2(p.z - c.c![1], p.x - c.c![0]); let da = a - d.a!; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; const now = performance.now(), dt = Math.max(1, now - d.t!) / 1000; d.a = a; d.t = now; const v = (da / dt) / 3.46; if (d.edge) c.deck!.bend(clamp(v * 0.08, -0.4, 0.4)); else c.deck!.scr(clamp(v, -6, 6)); this.lastMove = now; const j = this.scene.children; void j }
  }
  private pu = () => { const d = this.drag; if (!d) return; this.drag = null; const c = d.c; if (c.kind === 'btn') c.up?.(); if (c.kind === 'jog') { if (d.edge) c.deck!.bend(0); else c.deck!.scr(null) } }
  private dbl = (e: MouseEvent) => { const c = this.pick(e as PointerEvent); if (c?.def !== undefined) c.set!(c.def) }
  /** Position à l'écran de chaque commande, pour les tests. */
  points() { const r = this.cv.getBoundingClientRect(); return this.ctls.map((c) => { const v = new THREE.Vector3(); c.hit.getWorldPosition(v); v.y = TOP + 0.9; v.project(this.cam); return { label: c.label, x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height } }) }
  private loop = () => {
    this.raf = requestAnimationFrame(this.loop); const now = performance.now(); this.dt = Math.min(0.1, (now - this.last) / 1000); this.last = now
    const act = this.decks.some((d) => d.playing || d.scratching) || this.drag || this.camT < 1 || dj.transiting
    if (!act) { this.idle += this.dt; if (this.idle > 0.6 && Math.floor(now / 150) === Math.floor((now - this.dt * 1000) / 150)) return } else this.idle = 0
    if (this.drag?.c.kind === 'jog' && !this.drag.edge && now - this.lastMove > 40) this.drag.c.deck!.scr(0)
    if (this.camT < 1) { this.camT = Math.min(1, this.camT + this.dt * 1.6); const t = 1 - Math.pow(1 - this.camT, 3); this.cam.position.lerp(this.camPos(), t * 0.35 + (this.camT === 1 ? 1 : 0)); this.cam.lookAt(0, 0, 0.5) }
    for (const f of this.fr) f()
    this.glow.opacity = 0.55 + Math.min(0.45, this.decks.reduce((a, d) => a + (d.playing ? 0.22 : 0), 0))
    this.r.render(this.scene, this.cam)
  }
  dispose() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.cv.removeEventListener('pointerdown', this.pd); this.cv.removeEventListener('pointermove', this.pm); removeEventListener('pointerup', this.pu); this.r.dispose() }
}
