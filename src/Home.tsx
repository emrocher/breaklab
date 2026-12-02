import { ArrowRight, Disc3, FolderHeart, Grid3x3, LayoutGrid, Library, SlidersHorizontal } from 'lucide-react'

export type Page = 'home' | 'sons' | 'beat' | 'studio' | 'mes' | 'dj' | 'pads'
const R: { p: Page; n: string; t: string; c: string; I: typeof Disc3 }[] = [
  { p: 'beat', n: 'Beat Maker', t: 'Des carrés, des kicks, ton groove.', c: 'c1', I: Grid3x3 },
  { p: 'studio', n: 'Studio', t: 'Pistes, cuts, effets, calage BPM.', c: 'c2', I: SlidersHorizontal },
  { p: 'dj', n: 'DJ Set 3D', t: 'Deux platines, un set entier.', c: 'c3', I: Disc3 },
  { p: 'pads', n: 'Pads', t: 'Des carrés à lancer en direct.', c: 'c6', I: LayoutGrid },
  { p: 'sons', n: 'Sons', t: 'Breaks, basses et stabs, BPM et key.', c: 'c4', I: Library },
  { p: 'mes', n: 'Mes sons', t: 'Tout ce que tu gardes.', c: 'c5', I: FolderHeart },
]
const torn = (seed: number, up: boolean) => { let s = seed; const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }; const a: string[] = []; for (let x = 0; x <= 100; x += 1.4) a.push(`${x.toFixed(1)}% ${(up ? 3 + r() * 11 : 86 + r() * 11).toFixed(1)}%`); return a }

export function Home({ go }: { go: (p: Page) => void }) {
  const clip = `polygon(${[...torn(7, true), ...torn(23, false).reverse()].join(',')})`
  const clip2 = `polygon(${[...torn(41, true), ...torn(59, false).reverse()].join(',')})`
  return (
    <div className="home">
      <section className="hero">
        <div className="splat a" aria-hidden /><div className="splat b" aria-hidden /><div className="splat c" aria-hidden />
        <h1 className="tag1">Break<br />Lab</h1>
        <div className="tear white" style={{ clipPath: clip2 }} aria-hidden />
        <div className="tear" style={{ clipPath: clip }} aria-hidden>{Array.from({ length: 3 }, (_, i) => <span key={i}>JUNGLE DNB BREAKS BASS JUNGLE DNB BREAKS BASS JUNGLE DNB</span>)}</div>
        <div className="heroTxt">
          <h2>Casse le beat.<br /><em>Refais la jungle.</em></h2>
          <p>Crée tes breaks, pose tes morceaux sur les pistes, puis mixe le tout sur deux platines en 3D. Tous les sons sont gratuits.</p>
          <button className="btnBig" onClick={() => go('beat')}>Faire un beat <i><ArrowRight size={20} /></i></button>
        </div>
      </section>
      <section className="route">
        <p className="kick2">Six machines, un seul son</p>
        <div className="pills">{R.map((x, i) => <button key={x.p} className={`pill ${x.c}`} onClick={() => go(x.p)}><b>0{i + 1}</b><span><strong>{x.n}</strong><small>{x.t}</small></span><x.I size={34} /></button>)}</div>
      </section>
      <footer className="sig">Site conçu et développé par <a href="https://emilie-rocherieux.netlify.app" target="_blank" rel="noreferrer">Emilie Rocherieux</a> · Sons CC0 issus de la Versilian Community Sample Library et de Sonic Pi, boucles composées pour Breaklab. Touche F : grand écran</footer>
    </div>
  )
}
