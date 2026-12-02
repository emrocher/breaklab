import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { pads } from './engine'
import { bank, type Pad } from './store'

export type PadHit = { pad: Pad; fond: boolean }
export type PadSceneHooks = {
  jouer: () => boolean; selected: () => string | null; press: (h: PadHit, down: boolean) => void; select: (h: PadHit) => void
  choose: (fond: boolean, i: number) => void; play: () => void; rec: () => void; hover?: (t: string) => void
}
type Ctl = { label: () => string; hit: THREE.Object3D; kind: 'pad' | 'btn' | 'knob' | 'fader'; fond?: boolean; slot?: number; down?: () => void; get?: () => number; set?: (v: number) => void; min?: number; max?: number; def?: number; axis?: [number, number] }

const W = 72, D = 38, H = 3.4, TOP = H + 0.02, PW = 6.8, PD = 6.2
export const LET_P = 'azerqsdgwxcvuiop'.split(''), LET_F = 'thjklybn'.split('')
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const mix = (hex: string, t: number) => { const c = new THREE.Color(hex).multiplyScalar(t).add(new THREE.Color('#0d0b19').multiplyScalar(1 - t)); return `#${c.getHexString()}` }
const slotPos = (fond: boolean, i: number): [number, number] => fond ? [-30.6 + (i % 2) * 7.4, -7.4 + (i >> 1) * 7.1] : [8.4 + (i % 4) * 7.4, -7.4 + (i >> 2) * 7.1]

export class PadScene {
  private r: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(30, 1, 1, 400); private ctls: Ctl[] = []; private hits: THREE.Object3D[] = []
  private ray = new THREE.Raycaster(); private ro: ResizeObserver; private raf = 0; private fr: (() => void)[] = []; private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP)
  private held = new Map<number, PadHit & { ctl: Ctl }>(); private drag: { c: Ctl; y: number; x: number; v: number; id: number } | null = null; private busy = 0; private tick = 0; private fontGen = 0
  constructor(private cv: HTMLCanvasElement, private h: PadSceneHooks) {
    this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); this.r.setPixelRatio(Math.min(1.5, devicePixelRatio)); this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05
    const pm = new THREE.PMREMGenerator(this.r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.05).texture; this.scene.environmentIntensity = 0.55; pm.dispose()
    const key = new THREE.DirectionalLight('#ffffff', 1.6); key.position.set(-20, 60, 30); this.scene.add(key)
    this.build(); this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(cv.parentElement!); this.resize()
    cv.addEventListener('pointerdown', this.pd); cv.addEventListener('pointermove', this.pm); addEventListener('pointerup', this.pu); addEventListener('pointercancel', this.pu); cv.addEventListener('dblclick', this.dbl)
    void Promise.all([document.fonts.load('38px Anton'), document.fonts.load('600 30px "Space Grotesk Variable"')]).then(() => { this.fontGen++ })
    this.loop()
  }
  private resize() { const p = this.cv.parentElement!, w = p.clientWidth, h = p.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); const asp = Math.max(0.5, w / h), tf = Math.tan(THREE.MathUtils.degToRad(15)), dist = Math.max((W / 2 + 2.5) / (tf * asp), (D / 2 + 5) / tf) * 1.02; this.cam.position.set(0, dist * 0.96, dist * 0.34); this.cam.lookAt(0, 0, 0.5) }
  private add(c: Ctl) { this.ctls.push(c); c.hit.userData.ctl = c; this.hits.push(c.hit) }

  private build() {
    const metal = new THREE.MeshStandardMaterial({ color: '#17161d', metalness: 0.75, roughness: 0.42 }), rubber = new THREE.MeshStandardMaterial({ color: '#111014', roughness: 0.8 }), steel = new THREE.MeshStandardMaterial({ color: '#b9bcc6', metalness: 1, roughness: 0.3 }), inv = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    const add = <T extends THREE.Object3D>(m: T) => { this.scene.add(m); return m }
    add(new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 4, 0.9), metal)).position.y = H / 2
    const sc = 27, cn = document.createElement('canvas'); cn.width = W * sc; cn.height = D * sc; const x = cn.getContext('2d')!
    x.fillStyle = '#0d0c14'; x.fillRect(0, 0, cn.width, cn.height)
    const X = (a: number) => (a + W / 2) * sc, Z = (b: number) => (b + D / 2) * sc
    const lab = (a: number, b: number, t: string, s = 13, c = '#c8c4dc', al: CanvasTextAlign = 'center', font = 'Space Grotesk Variable,sans-serif') => { x.fillStyle = c; x.font = `600 ${s}px ${font}`; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(t, X(a), Z(b)) }
    x.strokeStyle = '#ffffff30'; x.lineWidth = 2; for (const a of [-18.2, 3.1]) { x.beginPath(); x.moveTo(X(a), Z(-18)); x.lineTo(X(a), Z(18)); x.stroke() }
    const brush = x.createLinearGradient(X(-18), 0, X(3), 0); brush.addColorStop(0, '#15131f'); brush.addColorStop(0.5, '#1d1a2b'); brush.addColorStop(1, '#15131f'); x.fillStyle = brush; x.fillRect(X(-18.1), Z(-18.8), 21.2 * sc, 37.6 * sc)
    const heads = () => { lab(-34, -17.35, 'FONDS', 24, '#8a7bff', 'left', 'Anton,sans-serif'); lab(5, -17.35, 'PADS', 24, '#39ff14', 'left', 'Anton,sans-serif'); lab(-7.5, 13.9, 'BREAKLAB', 30, '#39ff14', 'center', 'Anton,sans-serif'); lab(-7.5, 15.6, 'PD-24', 19, '#39ff14', 'center', 'Anton,sans-serif') }
    const knob = (px: number, pz: number, label: string, get: () => number, set: (v: number) => void, min: number, max: number, def: number, col: string) => {
      const r = 1.5, g = new THREE.Group(); g.position.set(px, TOP, pz); const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, 1.5, 24), rubber); cap.position.y = 0.75; g.add(cap); const tp = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.05, 24), steel); tp.position.y = 1.51; g.add(tp)
      const ptr = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, r * 0.78), new THREE.MeshBasicMaterial({ color: col })); ptr.position.set(0, 1.56, -r * 0.42); g.add(ptr); add(g); lab(px, pz + r + 0.8, label, 13)
      this.add({ label: () => label, hit: cap, kind: 'knob', get, set, def, min, max }); this.fr.push(() => { g.rotation.y = -((get() - min) / (max - min) - 0.5) * 4.9 })
    }
    const fader = (px: number, pz: number, len: number, label: string, get: () => number, set: (v: number) => void, def: number, col: string) => {
      add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, len + 1.6), new THREE.MeshBasicMaterial({ color: '#000' }))).position.set(px, TOP + 0.01, pz)
      for (let i = 0; i <= 10; i++) { x.fillStyle = '#ffffff66'; x.fillRect(X(px + 1.1), Z(pz + (i / 10 - 0.5) * len) - 1, 10, 2) }
      const cap = new THREE.Group(); const b = new THREE.Mesh(new RoundedBoxGeometry(2.8, 1.1, 1.4, 2, 0.2), rubber); b.position.y = 0.6; cap.add(b); const li = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.04, 0.2), new THREE.MeshBasicMaterial({ color: col })); li.position.y = 1.17; cap.add(li); cap.position.y = TOP; add(cap)
      const hit = add(new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.6, len + 3), inv)); hit.position.set(px, TOP + 0.8, pz); const a = pz - len / 2
      lab(px, pz + len / 2 + 1.9, label, 13); this.add({ label: () => `Volume ${label.toLowerCase()}`, hit, kind: 'fader', get, set, def, min: 0, max: 1, axis: [a, a + len] }); this.fr.push(() => { cap.position.x = px; cap.position.z = a + (1 - get()) * len })
    }
    const round = (px: number, pz: number, r: number, label: string, col: string, down: () => void, lit: () => boolean) => {
      const m = new THREE.MeshStandardMaterial({ color: '#17151f', emissive: col, emissiveIntensity: 0.1, roughness: 0.45 }), b = add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.8, 32), m)); b.position.set(px, TOP + 0.4, pz); lab(px, pz + r + 0.7, label, 12.5)
      this.add({ label: () => label, hit: b, kind: 'btn', down }); this.fr.push(() => { m.emissiveIntensity = lit() ? 2.4 : 0.16 })
    }
    // Numéros de sets
    const setBtn = (fond: boolean, i: number, px: number, pz: number) => {
      const col = fond ? '#8a7bff' : '#39ff14', m = new THREE.MeshStandardMaterial({ color: '#17151f', emissive: col, emissiveIntensity: 0.1, roughness: 0.45 }), b = add(new THREE.Mesh(new RoundedBoxGeometry(3, 0.7, 2.2, 2, 0.16), m)); b.position.set(px, TOP + 0.35, pz)
      const c = document.createElement('canvas'); c.width = 96; c.height = 70; const g = c.getContext('2d')!; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
      const tag = add(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }))); tag.rotation.x = -Math.PI / 2; tag.position.set(px, TOP + 0.72, pz)
      let k = ''
      this.fr.push(() => { const B = bank.get(), on = (fond ? B.curF : B.cur) === i, nx = (fond ? pads.next.F : pads.next.P)?.set === i, blink = nx && Math.floor(performance.now() / 150) % 2 === 0; m.emissiveIntensity = on ? 2.2 : blink ? 3 : 0.14; const key = `${on}${this.fontGen}`; if (key === k) return; k = key; g.clearRect(0, 0, 96, 70); g.fillStyle = on ? '#07060f' : '#f4f2ff'; g.font = '46px Anton,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), 48, 37); t.needsUpdate = true })
      this.add({ label: () => { const B = bank.get(); return `${fond ? 'Fonds' : 'Pads'} ${i + 1} : ${(fond ? B.fonds : B.sets)[i].nom}` }, hit: b, kind: 'btn', down: () => this.h.choose(fond, i) })
    }
    for (let i = 0; i < 8; i++) setBtn(true, i, -32.5 + (i % 4) * 3.7, i < 4 ? -15.7 : -12.6)
    for (let i = 0; i < 8; i++) setBtn(false, i, 6.5 + i * 3.7, -14.1)
    // Carrés
    const makePad = (fond: boolean, slot: number) => {
      const [px, pz] = slotPos(fond, slot), g = add(new THREE.Group()); g.position.set(px, TOP, pz); const bodyM = new THREE.MeshStandardMaterial({ color: '#201d2c', roughness: 0.5 }), body = new THREE.Mesh(new RoundedBoxGeometry(PW, 0.9, PD, 3, 0.32), bodyM); body.position.y = 0.45; g.add(body)
      const c = document.createElement('canvas'); c.width = 256; c.height = 233; const d = c.getContext('2d')!, t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
      const top = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.3, PD - 0.3), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); top.rotation.x = -Math.PI / 2; top.position.y = 0.915; g.add(top)
      const ctl: Ctl = { label: () => { const p = this.slot(fond, slot); return p.src || p.mode === 'fx' ? `${p.nom} (touche ${(fond ? LET_F : LET_P)[slot].toUpperCase()})` : 'Carré vide : clique pour le remplir' }, hit: body, kind: 'pad', fond, slot }; this.add(ctl)
      let k = ''
      this.fr.push(() => {
        const p = this.slot(fond, slot), v = pads.voices.get(p.id), st = p.mode === 'fx' ? (pads.active.has(p.id) ? 'play' : '') : v?.state ?? '', sel = this.h.selected() === p.id, empty = p.mode !== 'fx' && !p.src, phase = st === 'play' && p.mode !== 'fx' ? pads.phase(p.id) : -1, blink = st === 'wait' && Math.floor(performance.now() / 120) % 2 === 0, pressed = [...this.held.values()].some((x) => x.ctl === ctl)
        g.position.y = TOP - (pressed ? 0.22 : 0); const key = `${p.id}${p.nom}${p.color}${p.mode}${p.bpm}${p.groupe}${p.auto}${p.fxHold}${st}${sel}${blink}${Math.round(phase * 40)}${this.fontGen}`; if (key === k) return; k = key
        const live = st === 'play' || blink, ink = live ? '#07060f' : '#f4f2ff'; bodyM.color.set(empty ? '#201d2c' : mix(p.color, 0.5))
        d.fillStyle = empty ? '#0b0a11' : live ? p.color : st === 'stop' ? mix(p.color, 0.1) : mix(p.color, 0.22); d.fillRect(0, 0, 256, 233)
        d.strokeStyle = sel ? '#ffffff' : empty ? '#ffffff30' : live ? '#ffffff90' : mix(p.color, 0.8); d.lineWidth = sel ? 16 : 6; d.strokeRect(0, 0, 256, 233)
        d.fillStyle = ink; d.globalAlpha = 0.72; d.font = '600 22px "Space Mono",monospace'; d.textAlign = 'right'; d.textBaseline = 'top'; d.fillText((fond ? LET_F : LET_P)[slot].toUpperCase(), 238, 16); d.textAlign = 'left'
        if (!empty) d.fillText(p.mode === 'fx' ? (p.fxHold ? 'FX tenu' : 'FX') : p.mode === 'coup' ? 'Coup' : p.bpm ? `${Math.round(p.bpm)}${p.groupe ? ` · G${p.groupe}` : ''}${p.auto ? ' ▶' : ''}` : 'Boucle', 18, 16); d.globalAlpha = 1
        if (empty) { d.fillStyle = '#ffffff50'; d.font = '300 90px "Space Grotesk Variable",sans-serif'; d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillText('+', 128, 122) }
        else { d.fillStyle = ink; d.font = '700 37px "Space Grotesk Variable",sans-serif'; d.textBaseline = 'alphabetic'; const words = p.nom.split(' '), lines: string[] = []; let l = ''; for (const w of words) { const n = l ? `${l} ${w}` : w; if (d.measureText(n).width > 222 && l) { lines.push(l); l = w } else l = n } lines.push(l); lines.slice(-3).forEach((s, i, a) => d.fillText(s, 18, 208 - (a.length - 1 - i) * 42, 222)) }
        if (phase >= 0) { d.fillStyle = '#ffffff'; d.fillRect(0, 222, 256 * phase, 11) }
        t.needsUpdate = true
      })
    }
    for (let i = 0; i < 8; i++) makePad(true, i)
    for (let i = 0; i < 16; i++) makePad(false, i)
    // Centre
    const cx = -7.5, lc = document.createElement('canvas'); lc.width = 640; lc.height = 236; const lg = lc.getContext('2d')!, lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 4
    const lcd = add(new THREE.Mesh(new THREE.PlaneGeometry(19, 7), new THREE.MeshBasicMaterial({ map: lt, toneMapped: false }))); lcd.rotation.x = -Math.PI / 2; lcd.position.set(cx, TOP + 0.03, -14)
    let lk = ''
    this.fr.push(() => {
      const B = bank.get(), b = pads.beatNow(), f = B.fonds[B.curF].nom, s = B.sets[B.cur].nom, key = `${B.bpm}${b}${f}${s}${pads.rec}${this.fontGen}`; if (key === lk) return; lk = key; const c = lg; c.fillStyle = '#05040a'; c.fillRect(0, 0, 640, 236)
      c.fillStyle = '#39ff14'; c.font = '112px Anton,sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(String(Math.round(B.bpm)), 22, 78); c.fillStyle = '#a29dbd'; c.font = '600 26px "Space Grotesk Variable",sans-serif'; c.fillText('BPM', 240, 110)
      for (let i = 0; i < 4; i++) { c.fillStyle = i === b ? '#39ff14' : '#262333'; c.beginPath(); c.arc(346 + i * 76, 72, 25, 0, 7); c.fill() }
      c.font = '600 34px "Space Grotesk Variable",sans-serif'; c.fillStyle = '#8a7bff'; c.fillText(`Fonds  ${f}`, 22, 170, 596); c.fillStyle = '#39ff14'; c.fillText(`Pads  ${s}`, 22, 212, 596); lt.needsUpdate = true
    })
    const up = (m: Parameters<typeof Object.assign>[1]) => bank.set({ ...bank.get(), ...m })
    knob(cx - 5, -7.5, 'TEMPO', () => bank.get().bpm, (v) => pads.setBpm(Math.round(v)), 60, 200, 170, '#39ff14')
    knob(cx + 5, -7.5, 'MASTER', () => bank.get().vol, (v) => up({ vol: v }), 0, 1.2, 0.9, '#39ff14')
    fader(cx - 5.5, 2.4, 9.5, 'FONDS', () => bank.get().volF, (v) => up({ volF: v }), 0.85, '#8a7bff')
    fader(cx + 5.5, 2.4, 9.5, 'PADS', () => bank.get().volP, (v) => up({ volP: v }), 0.85, '#39ff14')
    round(cx - 6.5, 14.4, 2.3, 'LANCER', '#39ff14', () => this.h.play(), () => [...pads.voices.values()].some((v) => v.state !== 'stop'))
    round(cx + 6.5, 14.4, 2.3, 'ENREG.', '#ff2b2b', () => this.h.rec(), () => pads.rec)
    const N = 16, vu = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 0.05, 0.38), new THREE.MeshBasicMaterial({ toneMapped: false }), N), dm = new THREE.Object3D(), cl = new THREE.Color()
    for (let i = 0; i < N; i++) { dm.position.set(cx, TOP + 0.04, 8.3 - i * 0.68); dm.updateMatrix(); vu.setMatrixAt(i, dm.matrix) } this.scene.add(vu)
    const td = new Float32Array(512); let lv = 0
    this.fr.push(() => { pads.meter.getFloatTimeDomainData(td); let s = 0; for (let i = 0; i < 512; i++) s += td[i] * td[i]; lv = Math.max(Math.sqrt(s / 512) * 3.2, lv * 0.86); for (let i = 0; i < N; i++) { cl.set(i > 13 ? '#ff2b2b' : i > 10 ? '#ffd400' : '#39ff14'); if (lv * N <= i) cl.multiplyScalar(0.07); vu.setColorAt(i, cl) } vu.instanceColor!.needsUpdate = true })
    const tt = new THREE.CanvasTexture(cn); tt.colorSpace = THREE.SRGBColorSpace; tt.anisotropy = 8; const top = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.8, D - 1.8), new THREE.MeshStandardMaterial({ map: tt, metalness: 0.2, roughness: 0.62 })); const u = top.geometry.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < u.count; i++) u.setXY(i, 0.9 / W + u.getX(i) * (1 - 1.8 / W), 0.9 / D + u.getY(i) * (1 - 1.8 / D)); top.rotation.x = -Math.PI / 2; top.position.y = H + 0.005; add(top)
    void document.fonts.load('22px Anton').finally(() => { heads(); tt.needsUpdate = true })
    const g = document.createElement('canvas'); g.width = 512; g.height = 256; const hh = g.getContext('2d')!, gr = hh.createLinearGradient(0, 0, 512, 0); ['#ff2bd6', '#ff7a00', '#ffd400', '#39ff14', '#19e3ff', '#8a3bff'].forEach((c, i) => gr.addColorStop(i / 5, c)); hh.fillStyle = gr; hh.fillRect(0, 0, 512, 256); hh.globalCompositeOperation = 'destination-in'; const m = hh.createRadialGradient(256, 128, 40, 256, 128, 256); m.addColorStop(0, '#000'); m.addColorStop(0.72, '#000a'); m.addColorStop(1, '#0000'); hh.setTransform(1, 0, 0, 0.5, 0, 64); hh.fillStyle = m; hh.fillRect(0, -128, 512, 512); hh.setTransform(1, 0, 0, 1, 0, 0)
    const glowT = new THREE.CanvasTexture(g); glowT.colorSpace = THREE.SRGBColorSpace; const gl = add(new THREE.Mesh(new THREE.PlaneGeometry(W * 1.42, D * 1.75), new THREE.MeshBasicMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.7 }))); gl.rotation.x = -Math.PI / 2; gl.position.y = -0.05
  }
  private slot(fond: boolean, i: number) { const B = bank.get(); return fond ? B.fonds[B.curF].pads[i] : B.sets[B.cur].pads[i] }
  private rayTo(x: number, y: number) { const r = this.cv.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1), this.cam) }
  private pick(x: number, y: number) { this.rayTo(x, y); return (this.ray.intersectObjects(this.hits, false)[0]?.object.userData.ctl as Ctl) ?? null }
  /** Le carré sous le pointeur, pour y déposer un son. */
  padAt(x: number, y: number): PadHit | null { const c = this.pick(x, y); return c?.kind === 'pad' ? { pad: this.slot(c.fond!, c.slot!), fond: c.fond! } : null }
  private setFader(c: Ctl, e: PointerEvent) { this.rayTo(e.clientX, e.clientY); const p = this.ray.ray.intersectPlane(this.plane, new THREE.Vector3()); if (!p) return; const [a, b] = c.axis!; c.set!(1 - clamp((p.z - a) / (b - a), 0, 1)) }
  private pd = (e: PointerEvent) => {
    const c = this.pick(e.clientX, e.clientY); if (!c) return; this.cv.setPointerCapture(e.pointerId); e.preventDefault(); this.busy = 30
    if (c.kind === 'pad') { const hit = { pad: this.slot(c.fond!, c.slot!), fond: c.fond! }, empty = hit.pad.mode !== 'fx' && !hit.pad.src; if (this.h.jouer() && !empty) { this.held.set(e.pointerId, { ...hit, ctl: c }); this.h.press(hit, true) } else this.h.select(hit); return }
    if (c.kind === 'btn') { c.down?.(); return }
    this.drag = { c, y: e.clientY, x: e.clientX, v: c.get!(), id: e.pointerId }; if (c.kind === 'fader') this.setFader(c, e)
  }
  private pm = (e: PointerEvent) => {
    const d = this.drag; if (!d) { if (e.pointerType === 'mouse') { const c = this.pick(e.clientX, e.clientY); this.cv.style.cursor = c ? (c.kind === 'knob' || c.kind === 'fader' ? 'grab' : 'pointer') : 'default'; this.h.hover?.(c ? c.label() : '') } return }
    this.busy = 30; if (d.c.kind === 'fader') this.setFader(d.c, e); else d.c.set!(clamp(d.v + ((d.y - e.clientY) + (e.clientX - d.x)) / 150 * (d.c.max! - d.c.min!), d.c.min!, d.c.max!))
  }
  private pu = (e: PointerEvent) => { if (this.drag?.id === e.pointerId) this.drag = null; const h = this.held.get(e.pointerId); if (h) { this.held.delete(e.pointerId); this.h.press(h, false) } }
  private dbl = (e: MouseEvent) => { const c = this.pick(e.clientX, e.clientY); if (c?.def !== undefined) c.set!(c.def) }
  points() { const r = this.cv.getBoundingClientRect(); return this.ctls.map((c) => { const v = new THREE.Vector3(); c.hit.getWorldPosition(v); v.y = TOP + 0.9; v.project(this.cam); return { label: c.label(), x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height } }) }
  private loop = () => {
    this.raf = requestAnimationFrame(this.loop); const act = this.busy > 0 || pads.voices.size > 0 || pads.next.F || pads.next.P; if (this.busy > 0) this.busy--; this.tick++; if (!act && this.tick % 12) return
    for (const f of this.fr) f(); this.r.render(this.scene, this.cam)
  }
  dispose() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.cv.removeEventListener('pointerdown', this.pd); this.cv.removeEventListener('pointermove', this.pm); removeEventListener('pointerup', this.pu); removeEventListener('pointercancel', this.pu); this.r.dispose() }
}
