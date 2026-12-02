import { kvGet, kvSet, uid } from '../store/db'
import type { FxState } from '../audio/fx'

export type Row = { id: string; src: string; vol: number; pan: number; pitch: number; mute: boolean; solo: boolean; steps: number[]; notes: number[]; vels: (number | null)[] }
export type Pattern = { nom: string; bpm: number; swing: number; bars: number; rows: Row[]; fx: FxState[] }

const row = (src: string, vol = 0.85): Row => ({ id: uid(), src, vol, pan: 0, pitch: 0, mute: false, solo: false, steps: new Array(64).fill(0), notes: new Array(64).fill(0), vels: new Array(64).fill(null) })
const KIT = ['sy-kk-dnb', 'sy-sn-dnb', 'jg-gh-1', 'ac-hh-c1', 'ac-hh-o', 'ac-tamb', 'ac-con-1', 'ac-tom-h', 'sy-ride', 'sy-sub-c', 'sy-stab-cm', 'sy-crash']
export const VIDE = (): Pattern => ({ nom: 'Mon beat', bpm: 174, swing: 0, bars: 2, rows: KIT.map((s) => row(s, s.startsWith('jg-gh') ? 0.5 : 0.85)), fx: [] })

export const GENRES = ['Jungle', 'DnB', 'Techno', 'Dub', 'House'] as const
export type Genre = (typeof GENRES)[number]
const KITS: Record<Genre, string[]> = {
  Jungle: ['ac-kick-2', 'ac-sn-5', 'jg-gh-2', 'ac-hh-c3', 'ac-hh-o', 'ac-tamb', 'ac-con-1', 'ac-tom-h', 'ac-ride', 'sy-sub-c', 'sy-stab-cm', 'ac-crash'],
  DnB: KIT,
  Techno: ['sp-bd_tek', 'sp-elec_filt_snare', 'sp-elec_tick', 'sp-hat_metal', 'sp-hat_len', 'sp-hat_raw', 'sp-elec_ping', 'sp-elec_bong', 'sy-ride', 'sy-sub-c', 'sy-stab-cm', 'sy-crash'],
  Dub: ['sp-bd_boom', 'sp-sn_dub', 'ac-rim-1', 'ac-hh-c2', 'ac-hh-o', 'ac-shk-2', 'sp-tabla_ghe1', 'ac-tom-h', 'ac-ride', 'sy-sub-c', 'sy-stab-cm', 'ac-crash'],
  House: ['sp-bd_haus', 'sy-cl-1', 'sp-elec_tick', 'sp-hat_tap', 'sy-hh-o', 'ac-shk-1', 'ac-con-1', 'ac-tom-h', 'sy-ride', 'sy-sub-c', 'sy-stab-cm', 'sy-crash'],
}
const SN = ['....X.......X...'], K4 = ['X...X...X...X...'], OFF = ['..x...x...x...x.'], H8 = ['x.x.x.x.x.x.x.x.'], H16 = ['xxxxxxxxxxxxxxxx'], HJ = ['x.xxx.xxx.xxx.xx']
/* Lignes : 0 kick, 1 snare, 2 ghost, 3 charley, 4 ouvert, 5 shaker, 6 percu, 7 tom, 8 ride, 9 basse, 10 stab. */
export const PRESETS: { nom: string; genre: Genre; bpm: number; swing?: number; r: Record<number, string[]> }[] = [
  { nom: 'Classique', genre: 'Jungle', bpm: 165, swing: 0.12, r: { 0: ['X.x.......x.....', 'X..x......x..x..'], 1: SN, 2: ['.......x.x....x.', '.x.....x.x....x.'], 3: ['x.xxx.x.x.xxx.x.'], 6: ['.......x.......x'] } },
  { nom: 'Ragga', genre: 'Jungle', bpm: 168, swing: 0.08, r: { 0: ['X.......x.x.....'], 1: SN, 2: ['.......x......x.'], 3: HJ, 6: ['..x....x..x.....'], 9: ['X.....x.....X...', 'X.....x...X.....'] } },
  { nom: 'Cassée', genre: 'Jungle', bpm: 172, swing: 0.06, r: { 0: ['X..x..x...x..x..', 'X.....x..x.x....'], 1: SN, 2: ['..x....x.x.....x', '.......x..x...x.'], 3: H8, 4: ['......x.......x.'] } },
  { nom: 'Rewind', genre: 'Jungle', bpm: 170, swing: 0.05, r: { 0: ['X.x.....x.x.....', 'X.....x...x..x..'], 1: SN, 2: ['.x.....x..x...x.'], 3: H16, 8: ['X...X...X...X...'] } },
  { nom: 'Atmosphère', genre: 'Jungle', bpm: 160, swing: 0.08, r: { 0: ['X.........x.....', 'X.....x...x.....'], 1: SN, 2: ['.......x......x.', '..........x...x.'], 3: HJ, 9: ['X.......X.......'], 10: ['..X.............', '..........X.....'] } },
  { nom: 'Deux pas', genre: 'DnB', bpm: 174, r: { 0: ['X.........x.....'], 1: SN, 3: H8, 4: ['..............x.'] } },
  { nom: 'Roller', genre: 'DnB', bpm: 174, r: { 0: ['X.........x.....', 'X.......x.x.....'], 1: SN, 2: ['.......x........', '..............x.'], 3: H16, 9: ['X.....X...X.....', 'X.....X...X...X.'] } },
  { nom: 'Liquid', genre: 'DnB', bpm: 172, swing: 0.06, r: { 0: ['X.........x.....', 'X.........x.x...'], 1: SN, 2: ['.......x........', '..........x...x.'], 3: HJ, 5: OFF } },
  { nom: 'Neuro', genre: 'DnB', bpm: 176, r: { 0: ['X..x......x.....', 'X.....x...x..x..'], 1: SN, 3: ['x...x...x...x...'], 7: ['...............x', '.......x........'], 9: ['X...X.....X.....'] } },
  { nom: 'Demi-temps', genre: 'DnB', bpm: 170, r: { 0: ['X.....x...x.....'], 1: ['........X.......'], 3: H8, 4: ['......x.........'] } },
  { nom: 'Foule', genre: 'DnB', bpm: 174, r: { 0: ['X.........X.x...'], 1: SN, 2: ['.......x......x.'], 3: H16, 5: OFF, 8: ['X.......X.......'] } },
  { nom: 'Quatre au sol', genre: 'Techno', bpm: 134, r: { 0: K4, 3: H8, 4: OFF } },
  { nom: 'Hangar', genre: 'Techno', bpm: 134, r: { 0: K4, 4: OFF, 5: H16, 6: ['...x..x....x..x.'] } },
  { nom: 'Détroit', genre: 'Techno', bpm: 130, swing: 0.06, r: { 0: K4, 1: ['....x.......x...'], 3: HJ, 4: OFF, 6: ['..x..x....x.....'], 9: OFF } },
  { nom: 'Berlin', genre: 'Techno', bpm: 138, r: { 0: K4, 4: OFF, 5: H16, 9: ['..xx..xx..xx..xx'] } },
  { nom: 'Usine', genre: 'Techno', bpm: 145, r: { 0: ['X...X...X...X.x.'], 1: SN, 3: H16, 7: ['.......x......x.'] } },
  { nom: 'Minimal', genre: 'Techno', bpm: 128, r: { 0: K4, 2: ['...x.......x..x.'], 3: OFF, 6: ['......x.........', '.........x......'] } },
  { nom: 'Acide', genre: 'Techno', bpm: 136, r: { 0: K4, 4: OFF, 1: ['....x.......x...'], 9: ['x.xx.x.xx.x.x.xx', 'x.xx.x.xx.xxx.x.'] } },
  { nom: 'Cassée', genre: 'Techno', bpm: 132, r: { 0: ['X..x..X...X.....', 'X.....X..x..X...'], 1: ['....x.......x...'], 3: H8, 4: ['..............x.'] } },
  { nom: 'Groove dur', genre: 'Techno', bpm: 140, r: { 0: K4, 4: OFF, 5: ['x.xx.xx.x.xx.xx.'], 6: ['...x...x...x..x.'] } },
  { nom: 'Hypnose', genre: 'Techno', bpm: 126, r: { 0: K4, 8: H8, 6: ['...x..x..x..x...'], 9: ['X.......X.......'] } },
  { nom: 'One drop', genre: 'Dub', bpm: 74, swing: 0.08, r: { 0: ['........X.......'], 1: ['........X.......'], 3: H8 } },
  { nom: 'Steppers', genre: 'Dub', bpm: 76, swing: 0.05, r: { 0: K4, 1: SN, 3: H8, 5: OFF } },
  { nom: 'Rockers', genre: 'Dub', bpm: 74, swing: 0.06, r: { 0: ['X.......X.......', 'X.....x.X.......'], 1: SN, 3: HJ, 9: ['X.....x.X.......'] } },
  { nom: 'Club', genre: 'House', bpm: 124, r: { 0: K4, 1: ['....x.......x...'], 3: H8, 4: OFF } },
  { nom: 'Chaleur', genre: 'House', bpm: 128, swing: 0.08, r: { 0: K4, 1: ['....x.......x...'], 4: OFF, 5: H16, 6: ['...x...x......x.'] } },
  { nom: 'Vieux garage', genre: 'House', bpm: 122, swing: 0.14, r: { 0: ['X.....x.X.......', 'X.......X.....x.'], 1: ['....x.......x...'], 3: H16, 4: OFF } },
  { nom: 'Deep', genre: 'House', bpm: 120, swing: 0.1, r: { 0: K4, 1: ['............x...'], 4: OFF, 9: ['..x...x...x...x.'], 10: ['...x.....x......'] } },
]
const lvl: Record<string, number> = { '.': 0, x: 1, X: 2, o: 3 }

const migre = (p: Pattern): Pattern => p.rows.some((r) => r.src === 'ac-sn-g' || !r.notes || !r.vels) ? { ...p, rows: p.rows.map((r) => ({ ...r, notes: r.notes ?? new Array(64).fill(0), vels: r.vels ?? new Array(64).fill(null), ...(r.src === 'ac-sn-g' ? { src: 'jg-gh-1', vol: Math.min(r.vol, 0.5) } : {}) })) } : p
let pat: Pattern = VIDE()
const subs = new Set<() => void>()
let timer = 0
export const beat = {
  get: () => pat,
  subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f) } },
  set(next: Pattern) { pat = migre(next); subs.forEach((f) => f()); clearTimeout(timer); timer = window.setTimeout(() => void kvSet('beat', pat), 400) },
  preset(i: number) {
    const p = PRESETS[i], rows = KITS[p.genre].map((src) => row(src, src.startsWith('jg-gh') || src === 'sp-elec_tick' || src === 'ac-rim-1' ? 0.5 : 0.85))
    for (const [k, bars] of Object.entries(p.r)) { const r = rows[+k]; if (!r) continue; for (let b = 0; b < 4; b++) { const l = bars[b % bars.length]; for (let s = 0; s < 16; s++) r.steps[b * 16 + s] = lvl[l[s]] } }
    beat.set({ ...pat, bpm: p.bpm, swing: p.swing ?? 0, bars: Math.max(pat.bars, Math.max(...Object.values(p.r).map((b) => b.length))), rows })
  },
  newRow: (src: string) => row(src),
  async restore() { const s = await kvGet<Pattern>('beat'); if (s?.rows) { pat = migre(s); subs.forEach((f) => f()) } },
}
void beat.restore()
