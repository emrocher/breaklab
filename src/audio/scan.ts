import type { Scan } from './analyze'
export function scan(b: AudioBuffer, onP: (p: number) => void = () => {}): Promise<Scan> {
  return new Promise((ok, ko) => {
    const w = new Worker(new URL('./analyze.worker.ts', import.meta.url), { type: 'module' })
    const chs = Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, c) => new Float32Array(b.getChannelData(c)))
    w.onmessage = (e) => { if (e.data.r) { ok(e.data.r); w.terminate() } else onP(e.data.p) }
    w.onerror = (e) => { ko(new Error(e.message)); w.terminate() }
    w.postMessage({ chs, sr: b.sampleRate }, chs.map((c) => c.buffer))
  })
}
