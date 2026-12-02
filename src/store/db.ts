export type Son = { id: string; nom: string; kind: 'import' | 'beat' | 'mix' | 'set'; blob: Blob; bpm: number; key: string | null; camelot: string | null; beat0: number; dur: number; created: number; pattern?: unknown; projet?: string }
export type Projet = { id: string; nom: string; data: unknown; updated: number }

let dbp: Promise<IDBDatabase> | null = null
function db() {
  if (!dbp) dbp = new Promise((ok, ko) => {
    const r = indexedDB.open('breaklab', 1)
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('sons', { keyPath: 'id' }); d.createObjectStore('projets', { keyPath: 'id' }); d.createObjectStore('kv') }
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error)
  })
  return dbp
}
const req = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error) })
const st = async (n: string, m: IDBTransactionMode) => (await db()).transaction(n, m).objectStore(n)

const subs = new Set<() => void>()
export const onSons = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
const ping = () => subs.forEach((f) => f())

export const listSons = async () => (await req((await st('sons', 'readonly')).getAll() as IDBRequest<Son[]>)).sort((a, b) => b.created - a.created)
export const getSon = async (id: string) => req((await st('sons', 'readonly')).get(id) as IDBRequest<Son | undefined>)
export async function putSon(s: Son) { await req((await st('sons', 'readwrite')).put(s)); ping(); void navigator.storage?.persist?.() }
export async function delSon(id: string) { await req((await st('sons', 'readwrite')).delete(id)); ping() }
export const listProjets = async () => (await req((await st('projets', 'readonly')).getAll() as IDBRequest<Projet[]>)).sort((a, b) => b.updated - a.updated)
export async function putProjet(p: Projet) { await req((await st('projets', 'readwrite')).put(p)); ping() }
export async function delProjet(id: string) { await req((await st('projets', 'readwrite')).delete(id)); ping() }
export const kvGet = async <T,>(k: string) => req((await st('kv', 'readonly')).get(k) as IDBRequest<T | undefined>)
export const kvSet = async (k: string, v: unknown) => { await req((await st('kv', 'readwrite')).put(v, k)) }
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
