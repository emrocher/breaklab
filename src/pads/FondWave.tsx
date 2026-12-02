import { useEffect, useRef } from 'react'
import { peaks } from '../audio/engine'
import { pads, type FondCourant } from './engine'

/** Graphique entier du fond en cours, découpé en mesures, pour savoir quand changer. */
export function FondWave() {
  const cv = useRef<HTMLCanvasElement>(null), nom = useRef<HTMLElement>(null), info = useRef<HTMLSpanElement>(null), box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const c = cv.current!, x = c.getContext('2d')!, dim = document.createElement('canvas'), lit = document.createElement('canvas'); let id = 0, key = '', tN = '', tI = '', last = false
    const dpr = Math.min(2, devicePixelRatio || 1), fit = () => { c.width = Math.max(1, c.clientWidth * dpr); c.height = Math.max(1, c.clientHeight * dpr); key = '' }, ro = new ResizeObserver(fit); ro.observe(c); fit()
    const bake = (f: FondCourant) => {
      const W = c.width, H = c.height, p = peaks(f.buf), N = p.length, D = f.buf.duration, a0 = Math.floor(f.start / D * N), z0 = Math.max(a0 + 1, Math.min(N, Math.ceil((f.start + f.len) / D * N))); let mx = 0.001; for (let i = a0; i < z0; i++) if (p[i] > mx) mx = p[i]
      const paint = (cn: HTMLCanvasElement, col: string, grid: string) => {
        cn.width = W; cn.height = H; const g = cn.getContext('2d')!; g.fillStyle = col
        for (let i = 0; i < W; i += 2 * dpr) { const a = a0 + Math.floor(i / W * (z0 - a0)), z = Math.max(a + 1, a0 + Math.floor((i + 2 * dpr) / W * (z0 - a0))); let m = 0; for (let k = a; k < z; k++) if (p[k] > m) m = p[k]; const h = Math.max(dpr, m / mx * (H - 16 * dpr)); g.fillRect(i, (H - h) / 2, 1.5 * dpr, h) }
        const every = W / f.bars > 26 * dpr ? 1 : Math.ceil(26 * dpr / (W / f.bars)); g.font = `600 ${10 * dpr}px "JetBrains Mono",monospace`; g.textBaseline = 'top'
        for (let i = 0; i < f.bars; i++) { const px = i / f.bars * W; g.fillStyle = grid; g.fillRect(px, 0, i % 4 === 0 ? 2 * dpr : dpr, H); if (i % every === 0) { g.fillStyle = '#ffffffb0'; g.fillText(String(i + 1), px + 4 * dpr, 2 * dpr) } }
      }
      paint(dim, `${f.color}55`, '#ffffff30'); paint(lit, f.color, '#ffffff80')
    }
    const text = (n: string, i: string, l: boolean) => { if (n !== tN) { tN = n; nom.current!.textContent = n } if (i !== tI) { tI = i; info.current!.textContent = i } if (l !== last) { last = l; box.current!.classList.toggle('last', l) } }
    const draw = () => {
      id = requestAnimationFrame(draw); const f = pads.fondCourant(), W = c.width, H = c.height; x.clearRect(0, 0, W, H)
      if (!f) { key = ''; text('Aucun fond en cours', 'Lance un fond pour voir son graphique', false); return }
      const k = `${f.id}${W}${H}${f.bars}${f.len}${f.color}`; if (k !== key) { key = k; bake(f) }
      x.drawImage(dim, 0, 0); const px = Math.max(1, Math.min(W, f.phase * W)); x.drawImage(lit, 0, 0, px, H, 0, 0, px, H); x.fillStyle = '#fff'; x.fillRect(px - dpr, 0, 2 * dpr, H)
      const cur = Math.min(f.bars, Math.floor(f.phase * f.bars) + 1), rest = f.bars - cur + 1
      text(f.nom, f.next ? `Ensuite : ${f.next.nom}, dans ${f.next.beats} temps` : f.waiting ? 'Démarre à la prochaine mesure' : `Mesure ${cur} sur ${f.bars} · ${rest === 1 ? 'dernière mesure' : `reste ${rest} mesures`}`, !f.waiting && !f.next && rest === 1)
    }
    draw(); return () => { cancelAnimationFrame(id); ro.disconnect() }
  }, [])
  return <div className="fondW" ref={box}><div className="fwT"><small>Fond</small><b ref={nom} /><span ref={info} /></div><canvas ref={cv} aria-label="Graphique du fond en cours" /></div>
}
