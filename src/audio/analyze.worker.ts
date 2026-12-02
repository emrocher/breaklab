import { analyze } from './analyze'
self.onmessage = (e: MessageEvent<{ chs: Float32Array[]; sr: number }>) => {
  const r = analyze(e.data.chs, e.data.sr, (p) => self.postMessage({ p }))
  self.postMessage({ r })
}
