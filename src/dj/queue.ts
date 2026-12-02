export type Q = { key: string; src: string }
let q: Q[] = []
const subs = new Set<() => void>()
export const queue = { get: () => q, set: (n: Q[]) => { q = n; subs.forEach((f) => f()) }, subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f) } } }
let n = 0
export const addToQueue = (src: string) => queue.set([...q, { key: `q${n++}`, src }])
