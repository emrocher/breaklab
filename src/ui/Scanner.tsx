import { useEffect, useRef, useState } from 'react'
import { ScanLine, X } from 'lucide-react'
import { ctx, normalize as _n, toWav } from '../audio/engine'
import { scan } from '../audio/scan'
import type { Scan } from '../audio/analyze'
import { keyFr } from '../audio/loops'
import { putSon, uid, type Son } from '../store/db'
void _n

type St = { file: File; p: number; buf?: AudioBuffer; r?: Scan; err?: string }

/** Machine d'analyse : décode le fichier, cherche BPM et tonalité, puis laisse corriger. */
export function Scanner({ files, onDone, onClose, action = 'Poser sur la piste' }: { files: File[]; onDone: (s: Son, i: number) => void; onClose: () => void; action?: string }) {
  const [i, setI] = useState(0)
  const [st, setSt] = useState<St>({ file: files[0], p: 0 })
  const [bpm, setBpm] = useState(0)
  const cv = useRef<HTMLCanvasElement>(null)
  const file = files[i]

  useEffect(() => {
    let vivant = true
    setSt({ file, p: 0 })
    ;(async () => {
      try {
        const buf = await ctx.decodeAudioData(await file.arrayBuffer())
        if (!vivant) return
        setSt({ file, p: 0.05, buf })
        const r = await scan(buf, (p) => { if (vivant) setSt((s) => ({ ...s, p })) })
        if (vivant) { setSt({ file, p: 1, buf, r }); setBpm(r.bpm) }
      } catch { if (vivant) setSt({ file, p: 0, err: 'Ce fichier ne peut pas être lu. Essaie un MP3, WAV, M4A ou AIFF.' }) }
    })()
    return () => { vivant = false }
  }, [file])

  useEffect(() => {
    const c = cv.current; if (!c || !st.buf) return
    const x = c.getContext('2d')!, W = c.width, H = c.height, d = st.buf.getChannelData(0), step = d.length / W
    x.clearRect(0, 0, W, H)
    for (let a = 0; a < W; a++) { let m = 0; const z = Math.floor((a + 1) * step); for (let k = Math.floor(a * step); k < z; k += 31) m = Math.max(m, Math.abs(d[k])); const h = m * H * 0.95; x.fillStyle = a / W <= st.p ? '#39ff14' : '#3a3652'; x.fillRect(a, (H - h) / 2, 1, h) }
  }, [st.buf, st.p])

  const garder = async () => {
    if (!st.buf || !st.r) return
    const blob = /\.(mp3|m4a|aac|wav|aiff?)$/i.test(file.name) ? file : toWav(st.buf)
    const son: Son = { id: uid(), nom: file.name.replace(/\.[^.]+$/, ''), kind: 'import', blob, bpm, key: st.r.key, camelot: st.r.camelot, beat0: st.r.beat0, dur: st.buf.duration, created: Date.now() }
    await putSon(son); onDone(son, i)
    if (i + 1 < files.length) setI(i + 1); else onClose()
  }

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Analyse du son">
      <div className="scan">
        <header><span className="tag"><ScanLine size={15} /> Machine d’analyse{files.length > 1 ? ` ${i + 1}/${files.length}` : ''}</span><button className="ico" onClick={onClose} aria-label="Fermer"><X size={18} /></button></header>
        <h2 title={file.name}>{file.name}</h2>
        {st.err ? <p className="err">{st.err}</p> : <>
          <div className={`scanWave ${st.r ? '' : 'run'}`}><canvas ref={cv} width={720} height={130} /><i style={{ left: `${st.p * 100}%` }} /></div>
          {!st.r && <p className="muted">{st.buf ? `Écoute en cours, ${Math.round(st.p * 100)} %` : 'Ouverture du fichier…'}</p>}
          {st.r && <>
            <div className="scanRes">
              <div><small>BPM</small><b>{bpm}</b><div className="row"><button onClick={() => setBpm((b) => Math.round(b * 5) / 10)}>÷2</button><button onClick={() => setBpm((b) => +(b - 0.5).toFixed(1))}>−</button><button onClick={() => setBpm((b) => +(b + 0.5).toFixed(1))}>+</button><button onClick={() => setBpm((b) => b * 2)}>×2</button></div></div>
              <div><small>Tonalité</small><b className={st.r.key ? '' : 'dim'}>{st.r.key ? `${keyFr(st.r.key)}` : 'Aucune nette'}</b><span className="muted">{st.r.camelot ? `Camelot ${st.r.camelot}` : 'Son surtout rythmique'}</span></div>
            </div>
            <p className={st.r.conf < 0.4 || (st.r.key && st.r.keyConf < 0.35) ? 'warn' : 'muted'}>{st.r.conf < 0.4 || (st.r.key && st.r.keyConf < 0.35) ? 'Résultat incertain, vérifie à l’oreille.' : 'Résultat net. Tu peux quand même le corriger.'}</p>
            <button className="cta" onClick={garder}>{action}</button>
          </>}
        </>}
      </div>
    </div>
  )
}
