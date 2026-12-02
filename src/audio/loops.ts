import { ctx, normalize } from './engine'
import { camelotOf } from './analyze'
import { getShot } from './oneshots'

export type Genre = 'Jungle' | 'DnB' | 'Dub' | 'Techno' | 'House'
export type Kind = 'break' | 'bass' | 'stab' | 'pad'
export type Loop = { id: string; nom: string; kind: Kind; genre: Genre; bpm: number; bars: number; key: string | null; camelot: string | null }
type Bk = { nom: string; genre: Genre; bpm: number; kit: Record<string, string>; tune?: number; swing?: number; tr: Record<string, string[]> }

/* x = coup, X = accent, o = ghost, . = silence. Une chaîne = une mesure de 16 doubles-croches. */
const ACO = { k: 'ac-kick-1', s: 'ac-sn-3', g: 'jg-gh-1', h: 'ac-hh-c1', o: 'ac-hh-o', r: 'ac-ride', t: 'ac-tamb', p: 'ac-con-1', c: 'ac-crash' }
const OLD = { k: 'ac-kick-2', s: 'ac-sn-5', g: 'jg-gh-2', h: 'ac-hh-c3', o: 'ac-hh-o', r: 'ac-ride', t: 'ac-shk-1', p: 'ac-bon-h', c: 'ac-crash' }
const CLN = { k: 'sy-kk-dnb', s: 'sy-sn-dnb', g: 'jg-gh-3', h: 'sy-hh-c', o: 'sy-hh-o', r: 'sy-ride', t: 'sy-shk', p: 'sy-tom-m', c: 'sy-crash' }
const HRD = { k: 'sy-kk-hard', s: 'sy-sn-neuro', g: 'jg-gh-4', h: 'sy-hh-t', o: 'sy-hh-m', r: 'sy-ride', t: 'sy-shk', p: 'sy-zap', c: 'sy-crash' }
const SFT = { k: 'sy-kk-round', s: 'ac-sn-4', g: 'jg-gh-5', h: 'ac-hh-c2', o: 'ac-hh-o', r: 'ac-ride', t: 'ac-shk-2', p: 'ac-con-3', c: 'ac-crash' }

const BREAKS: Bk[] = [
  { nom: 'Rue Haute', genre: 'Jungle', bpm: 165, kit: OLD, tune: 3, swing: 0.012, tr: { k: ['X.x.......x.....', 'X.x.......x..x..'], s: ['....X..o.o..X..o', '.o..X..o.o..X.o.'], h: ['x.x.x.x.x.x.x.x.'], o: ['..............x.', '................'] } },
  { nom: 'Faubourg', genre: 'Jungle', bpm: 170, kit: OLD, tune: 4, swing: 0.01, tr: { k: ['X.........x.....', 'X..x......x.....', 'X.........x.x...', 'X..x.....x......'], s: ['....X.o..o..X.o.', '.o..X....o..X..o', '....X.o.o...X.o.', '.o..X..o..o.X.oX'], h: ['x.xxx.x.x.xxx.x.'] } },
  { nom: 'Quai Noir', genre: 'Jungle', bpm: 160, kit: ACO, tune: 5, swing: 0.014, tr: { k: ['X.x...x...x.....', 'X.....x.x.x.....'], s: ['....X.....o.X...', '..o.X..o....X.o.'], h: ['xxxxxxxxxxxxxxxx'], t: ['..x...x...x...x.'] } },
  { nom: 'Bacchanale', genre: 'Jungle', bpm: 172, kit: OLD, tune: 2, swing: 0.008, tr: { k: ['X..x..x...x..x..', 'X.....x..x.x....', 'X..x..x...x..x..', 'X.x...x....x....'], s: ['....X.o.oo..X.oo', '.oo.X..oo...X.o.', '....X.oo.o..X.oo', 'oo.oX.oo.o.oXoXo'], h: ['x.x.x.x.x.x.x.x.'], p: ['.......x.......x'] } },
  { nom: 'Ragga Nuit', genre: 'Jungle', bpm: 168, kit: ACO, tune: 2, tr: { k: ['X.......x.x.....'], s: ['....X..o....X.o.'], h: ['x.xxx.xxx.xxx.xx'], p: ['..x....x..x.....'], o: ['......x.......x.'] } },
  { nom: 'Amnésie', genre: 'Jungle', bpm: 175, kit: OLD, tune: 6, swing: 0.008, tr: { k: ['X.x.....x.x.....', 'X.....x...x..x..'], s: ['....X.oXo.o.X.o.', '.o.oX.o..oo.XoXo'], h: ['x.x.x.x.x.x.x.x.'], r: ['X...............'] } },
  { nom: 'Deux Pas', genre: 'DnB', bpm: 174, kit: CLN, tr: { k: ['X.........x.....'], s: ['....X.......X...'], h: ['x.x.x.x.x.x.x.x.'], t: ['.x.x.x.x.x.x.x.x'] } },
  { nom: 'Roller', genre: 'DnB', bpm: 174, kit: CLN, tr: { k: ['X.........x.....', 'X.......x.x.....'], s: ['....X..o....X...', '....X.......X.o.'], h: ['xxxxxxxxxxxxxxxx'], o: ['..............x.'] } },
  { nom: 'Acier', genre: 'DnB', bpm: 176, kit: HRD, tr: { k: ['X.........x..x..', 'X.....x...x.....'], s: ['....X.......X...'], h: ['x.xxx.xxx.xxx.xx'], p: ['...............x', '.......x........'] } },
  { nom: 'Compteur', genre: 'DnB', bpm: 172, kit: HRD, tr: { k: ['X..x......x.....'], s: ['....X.......X.o.'], h: ['x...x...x...x...'], t: ['xxxxxxxxxxxxxxxx'] } },
  { nom: 'Demi-Temps', genre: 'DnB', bpm: 170, kit: HRD, tr: { k: ['X.....x...x.....', 'X.........x..x..'], s: ['........X.......'], h: ['x.x.x.x.x.x.x.x.'], o: ['......x.........'] } },
  { nom: 'Velours', genre: 'DnB', bpm: 172, kit: SFT, tune: 1, swing: 0.006, tr: { k: ['X.........x.....', 'X.........x.x...'], s: ['....X..o....X...', '....X......oX.o.'], h: ['xoxoxoxoxoxoxoxo'], t: ['..x...x...x...x.'] } },
  { nom: 'Pluie Fine', genre: 'DnB', bpm: 170, kit: SFT, swing: 0.01, tr: { k: ['X.........x.....'], s: ['....X.......X...'], h: ['x.xxx.xxx.xxx.xx'], p: ['.....x.....x..x.'], o: ['..............x.'] } },
  { nom: 'Soir d’Été', genre: 'DnB', bpm: 174, kit: { ...SFT, s: 'ac-sn-1' }, tune: 1, tr: { k: ['X.........x.....', 'X.....x...x.....'], s: ['....X.o.....X...', '....X.......X.o.'], h: ['xxxxxxxxxxxxxxxx'], r: ['x...x...x...x...'] } },
]

const HSE = { k: 'sp-bd_haus', s: 'sy-cl-1', g: 'sp-elec_tick', h: 'sp-hat_tap', o: 'sy-hh-o', r: 'sy-ride', t: 'ac-shk-1', p: 'ac-con-1', c: 'sy-crash' }
const TEK = { k: 'sp-bd_tek', s: 'sp-elec_filt_snare', g: 'sp-elec_tick', h: 'sp-hat_metal', o: 'sp-hat_len', r: 'sy-ride', t: 'sp-hat_raw', p: 'sp-elec_ping', c: 'sy-crash' }
const DUB = { k: 'sp-bd_boom', s: 'sp-sn_dub', g: 'ac-rim-1', h: 'ac-hh-c2', o: 'ac-hh-o', r: 'sy-ride', t: 'ac-shk-2', p: 'sp-tabla_ghe1', c: 'sy-crash' }
BREAKS.push(
  { nom: 'One Drop', genre: 'Dub', bpm: 72, kit: DUB, swing: 0.02, tr: { k: ['........X.......'], s: ['........X.......'], h: ['x.x.x.x.x.x.x.x.'], p: ['......x.......x.'] } },
  { nom: 'Steppers', genre: 'Dub', bpm: 76, kit: DUB, tr: { k: ['X...X...X...X...'], s: ['....X.......X...'], h: ['x.x.x.x.x.x.x.x.'], t: ['..x...x...x...x.'] } },
  { nom: 'Rockers', genre: 'Dub', bpm: 74, kit: DUB, swing: 0.015, tr: { k: ['X.......X.......', 'X.....x.X.......'], s: ['....X.......X...'], h: ['x.xxx.xxx.xxx.xx'] } },
  { nom: 'Hangar', genre: 'Techno', bpm: 134, kit: TEK, tr: { k: ['X...X...X...X...'], s: ['................', '............X...'], h: ['..x...x...x...x.'], t: ['x.x.x.x.x.x.x.x.'] } },
  { nom: 'Béton', genre: 'Techno', bpm: 140, kit: TEK, tr: { k: ['X...X...X...X...'], s: ['....x.......x...'], o: ['..x...x...x...x.'], p: ['.......x......x.', '...x.......x....'] } },
  { nom: 'Nuit Blanche', genre: 'Techno', bpm: 132, kit: TEK, tr: { k: ['X...X...X...X...'], t: ['xxxxxxxxxxxxxxxx'], o: ['..x...x...x...x.'], p: ['...x..x....x..x.'] } },
  { nom: 'Détroit', genre: 'Techno', bpm: 130, kit: TEK, swing: 0.01, tr: { k: ['X...X...X...X...'], s: ['....x.......x...'], h: ['x.xxx.xxx.xxx.xx'], o: ['..x...x...x...x.'], p: ['..x..x....x.....'] } },
  { nom: 'Berlin Sous-Sol', genre: 'Techno', bpm: 138, kit: TEK, tr: { k: ['X...X...X...X...'], t: ['xxxxxxxxxxxxxxxx'], o: ['..x...x...x...x.'], p: ['......x.......x.', '...x..........x.'] } },
  { nom: 'Usine', genre: 'Techno', bpm: 145, kit: TEK, tr: { k: ['X...X...X...X.x.'], s: ['....X.......X...'], h: ['xxxxxxxxxxxxxxxx'], p: ['.......x......x.'] } },
  { nom: 'Minimal Gris', genre: 'Techno', bpm: 128, kit: TEK, tr: { k: ['X...X...X...X...'], g: ['...x.......x..x.'], h: ['..x...x...x...x.'], p: ['......x.........', '.........x......'] } },
  { nom: 'Techno Cassée', genre: 'Techno', bpm: 132, kit: TEK, tr: { k: ['X..x..X...X.....', 'X.....X..x..X...'], s: ['....x.......x...'], h: ['x.x.x.x.x.x.x.x.'], o: ['..............x.'] } },
  { nom: 'Club Quatre', genre: 'House', bpm: 124, kit: HSE, tr: { k: ['X...X...X...X...'], s: ['....x.......x...'], o: ['..x...x...x...x.'], h: ['x.x.x.x.x.x.x.x.'] } },
  { nom: 'Chaleur', genre: 'House', bpm: 128, kit: HSE, swing: 0.012, tr: { k: ['X...X...X...X...'], s: ['....x.......x...'], o: ['..x...x...x...x.'], t: ['xxxxxxxxxxxxxxxx'], p: ['...x...x......x.'] } },
  { nom: 'Vieux Garage', genre: 'House', bpm: 122, kit: { ...HSE, s: 'sy-sn-rim' }, swing: 0.018, tr: { k: ['X.....x.X.......', 'X.......X.....x.'], s: ['....x.......x...'], o: ['..x...x...x...x.'], h: ['xxxxxxxxxxxxxxxx'] } },
)

/* Jungle et DnB : caisse claire sur les temps forts, tout le reste en ghost isolé, jamais de roulement. */
function ghostsSeuls(line: string) {
  const main = line[4] !== '.' || line[12] !== '.' ? [4, 12] : [8], out = line.split('').map((c, i) => (c === '.' ? '.' : main.includes(i) ? 'X' : 'o'))
  for (let i = 0; i < 16; i++) if (out[i] === 'o' && ((i > 0 && out[i - 1] !== '.') || main.includes(i + 1))) out[i] = '.'
  return out.join('')
}
for (const b of BREAKS) if (b.tr.s && (b.genre === 'Jungle' || b.genre === 'DnB')) b.tr.s = b.tr.s.map(ghostsSeuls)

type Bs = { nom: string; genre: Genre; bpm: number; synth: string; keys: string[]; notes: [number, number, number][]; bars: number }
const BASSES: Bs[] = [
  { nom: 'Sub Roulant', genre: 'DnB', bpm: 174, synth: 'sub', keys: ['F', 'G', 'A', 'C', 'D'], bars: 2, notes: [[0, 6, 0], [10, 4, 0], [16, 6, 0], [24, 2, 3], [26, 6, -2]] },
  { nom: 'Sub Dub', genre: 'Jungle', bpm: 165, synth: 'sub', keys: ['E', 'G', 'A', 'B'], bars: 4, notes: [[0, 4, 0], [6, 2, 0], [8, 6, 3], [16, 4, 0], [22, 2, -2], [24, 6, -2], [32, 4, 0], [38, 2, 0], [40, 6, 3], [48, 3, 5], [52, 3, 3], [56, 8, -2]] },
  { nom: 'Reese Sombre', genre: 'DnB', bpm: 174, synth: 'reese', keys: ['E', 'F', 'G', 'A'], bars: 4, notes: [[0, 14, 0], [16, 12, 1], [28, 4, -2], [32, 14, 0], [48, 8, 3], [56, 8, -2]] },
  { nom: 'Reese Neuro', genre: 'DnB', bpm: 176, synth: 'growl', keys: ['F', 'G', 'A#'], bars: 2, notes: [[0, 3, 0], [4, 2, 0], [6, 4, 1], [10, 2, -2], [12, 4, 0], [16, 8, 0], [24, 3, 3], [28, 4, -2]] },
  { nom: 'Wobble', genre: 'DnB', bpm: 174, synth: 'wobble', keys: ['F', 'G', 'D'], bars: 2, notes: [[0, 12, 0], [12, 4, 3], [16, 8, -2], [24, 8, 0]] },
  { nom: 'Hoover', genre: 'Jungle', bpm: 170, synth: 'hoover', keys: ['A', 'C', 'E'], bars: 2, notes: [[0, 6, 0], [8, 2, 0], [10, 4, 3], [16, 6, -2], [24, 8, -4]] },
  { nom: 'Basse Ronde', genre: 'DnB', bpm: 172, synth: 'round', keys: ['C', 'D', 'F', 'A'], bars: 4, notes: [[0, 6, 0], [10, 4, 0], [16, 6, 3], [26, 4, 3], [32, 6, 5], [42, 4, 5], [48, 6, -2], [58, 4, -2]] },
]
BASSES.push(
  { nom: 'Basse Dub', genre: 'Dub', bpm: 74, synth: 'sub', keys: ['E', 'G', 'A', 'D'], bars: 2, notes: [[0, 4, 0], [6, 2, 0], [8, 6, 3], [16, 4, 5], [22, 2, 3], [24, 6, -2]] },
  { nom: 'Rumble', genre: 'Techno', bpm: 134, synth: 'sub', keys: ['F', 'G', 'A'], bars: 2, notes: [[2, 2, 0], [6, 2, 0], [10, 2, 0], [14, 2, 0], [18, 2, 0], [22, 2, 0], [26, 2, 1], [30, 2, 0]] },
  { nom: 'Acide', genre: 'Techno', bpm: 132, synth: 'wobble', keys: ['A', 'E'], bars: 2, notes: [[0, 2, 0], [3, 1, 12], [4, 2, 0], [7, 1, 3], [8, 2, 0], [11, 1, 10], [12, 2, 7], [16, 2, 0], [19, 1, 12], [20, 2, 3], [24, 4, 5], [28, 4, -2]] },
  { nom: 'Basse Club', genre: 'House', bpm: 124, synth: 'round', keys: ['A', 'D', 'F', 'G'], bars: 2, notes: [[2, 2, 0], [6, 2, 0], [10, 2, 0], [14, 2, 3], [18, 2, 5], [22, 2, 5], [26, 2, 3], [30, 2, -2]] },
)
type St = { nom: string; genre: Genre; bpm: number; kind: Kind; synth: string; keys: string[]; bars: number; ch: [number, number, number[]][] }
const m7 = [0, 3, 7, 10], m9 = [0, 3, 7, 10, 14], M7 = [0, 4, 7, 11], m = [0, 3, 7]
const STABS: St[] = [
  { nom: 'Stab Rave', genre: 'Jungle', bpm: 165, kind: 'stab', synth: 'stab', keys: ['A', 'D', 'F'], bars: 2, ch: [[0, 2, m], [3, 2, m], [6, 2, m], [16, 2, [-2, 1, 5]], [19, 2, [-2, 1, 5]], [22, 3, [-2, 1, 5]]] },
  { nom: 'Stab Dub', genre: 'Jungle', bpm: 170, kind: 'stab', synth: 'dub', keys: ['G', 'C', 'E'], bars: 2, ch: [[4, 2, m7], [12, 2, m7], [20, 2, [-2, 2, 5, 8]], [28, 2, [-2, 2, 5, 8]]] },
  { nom: 'Touches Chaudes', genre: 'DnB', bpm: 172, kind: 'stab', synth: 'keys', keys: ['C', 'D', 'F', 'A'], bars: 4, ch: [[0, 7, m9], [10, 5, m9], [16, 7, [5, 8, 12, 15]], [26, 5, [5, 8, 12, 15]], [32, 7, [-4, 0, 3, 7]], [42, 5, [-4, 0, 3, 7]], [48, 14, [-2, 2, 5, 9]]] },
  { nom: 'Arpège Néon', genre: 'DnB', bpm: 174, kind: 'stab', synth: 'pluck', keys: ['F', 'G', 'A'], bars: 2, ch: [0, 3, 6, 8, 11, 14, 16, 19, 22, 24, 27, 30].map((s, i) => [s, 2, [[0, 12, 15, 7, 12, 19][i % 6]]]) as [number, number, number[]][] },
  { nom: 'Nappe de Nuit', genre: 'DnB', bpm: 172, kind: 'pad', synth: 'pad', keys: ['C', 'E', 'F', 'A'], bars: 4, ch: [[0, 32, m9], [32, 16, [-4, 0, 3, 7]], [48, 16, [-2, 2, 5, 9]]] },
  { nom: 'Nappe Sombre', genre: 'DnB', bpm: 174, kind: 'pad', synth: 'dark', keys: ['F', 'G'], bars: 4, ch: [[0, 32, [0, 7, 15]], [32, 32, [1, 8, 13]]] },
  { nom: 'Atmo Jungle', genre: 'Jungle', bpm: 165, kind: 'pad', synth: 'pad', keys: ['D', 'G', 'A'], bars: 4, ch: [[0, 32, m7], [32, 32, [5, 8, 12, 15]]] },
  { nom: 'Lumière', genre: 'DnB', bpm: 170, kind: 'pad', synth: 'pad', keys: ['G', 'C'], bars: 4, ch: [[0, 32, M7.map((x) => x + 3)], [32, 32, m7]] },
]

STABS.push(
  { nom: 'Skank', genre: 'Dub', bpm: 74, kind: 'stab', synth: 'dub', keys: ['E', 'G', 'A', 'D'], bars: 2, ch: [[2, 1, m], [6, 1, m], [10, 1, m], [14, 1, m], [18, 1, [5, 8, 12]], [22, 1, [5, 8, 12]], [26, 1, [-2, 2, 5]], [30, 1, [-2, 2, 5]]] },
  { nom: 'Nappe Dub', genre: 'Dub', bpm: 74, kind: 'pad', synth: 'dark', keys: ['E', 'G', 'A', 'D'], bars: 4, ch: [[0, 32, m], [32, 32, [5, 8, 12]]] },
  { nom: 'Stab Entrepôt', genre: 'Techno', bpm: 134, kind: 'stab', synth: 'dub', keys: ['F', 'G', 'A', 'E'], bars: 2, ch: [[3, 2, m], [10, 2, m], [19, 2, m], [26, 2, [1, 5, 8]]] },
  { nom: 'Nappe Machine', genre: 'Techno', bpm: 134, kind: 'pad', synth: 'dark', keys: ['F', 'G', 'A', 'E'], bars: 4, ch: [[0, 64, [0, 7, 15]]] },
  { nom: 'Accords Club', genre: 'House', bpm: 124, kind: 'stab', synth: 'keys', keys: ['A', 'D', 'F', 'G'], bars: 2, ch: [[2, 2, m7], [6, 2, m7], [11, 2, m7], [18, 2, [5, 8, 12, 15]], [22, 2, [5, 8, 12, 15]], [27, 2, [-2, 2, 5, 9]]] },
  { nom: 'Nappe Chaude', genre: 'House', bpm: 124, kind: 'pad', synth: 'pad', keys: ['A', 'D', 'F', 'G'], bars: 4, ch: [[0, 32, m9], [32, 32, [5, 8, 12, 15]]] },
)

const NOTE: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }
const FR: Record<string, string> = { C: 'Do', 'C#': 'Do#', D: 'Ré', 'D#': 'Ré#', E: 'Mi', F: 'Fa', 'F#': 'Fa#', G: 'Sol', 'G#': 'Sol#', A: 'La', 'A#': 'La#', B: 'Si' }
export const keyFr = (k: string | null) => { if (!k) return '—'; const mn = k.endsWith('m'); return FR[mn ? k.slice(0, -1) : k] + (mn ? ' mineur' : ' majeur') }
const slug = (s: string) => s.normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toLowerCase()

type Entry = Loop & { file?: string; render: (c: OfflineAudioContext, o: AudioNode, dur: number) => Promise<void> }
const E: Entry[] = []
const maxBars = (tr: Record<string, string[]>) => Math.max(...Object.values(tr).map((b) => b.length))
for (const b of BREAKS) { const bars = Math.max(2, maxBars(b.tr)); E.push({ id: `br-${slug(b.nom)}`, nom: b.nom, kind: 'break', genre: b.genre, bpm: b.bpm, bars, key: null, camelot: null, render: (c, o) => renderBreak(c, o, b, bars) }) }
for (const b of BASSES) for (const k of b.keys) { const key = k + 'm'; E.push({ id: `bs-${slug(b.nom)}-${slug(k)}${k.includes('#') ? 's' : ''}`, nom: b.nom, kind: 'bass', genre: b.genre, bpm: b.bpm, bars: b.bars, key, camelot: camelotOf(key), render: (c, o) => renderBass(c, o, b, NOTE[k]) }) }
for (const s of STABS) for (const k of s.keys) { const key = k + 'm'; E.push({ id: `st-${slug(s.nom)}-${slug(k)}`, nom: s.nom, kind: s.kind, genre: s.genre, bpm: s.bpm, bars: s.bars, key, camelot: camelotOf(key), render: (c, o) => renderChords(c, o, s, NOTE[k]) }) }
const FILES: [string, string, Kind, Genre, number, number, string | null][] = [
  ['loop_breakbeat', 'Breakbeat brut', 'break', 'Jungle', 126, 1, null], ['loop_compus', 'Compus', 'break', 'Techno', 148, 4, null], ['loop_garzul', 'Garzul', 'break', 'Techno', 120, 4, null], ['loop_safari', 'Safari', 'break', 'House', 120, 4, null],
  ['loop_mika', 'Mika', 'stab', 'House', 120, 4, 'Fm'], ['loop_tabla', 'Tabla', 'break', 'Dub', 90, 4, null], ['loop_perc1', 'Percus 1', 'break', 'Dub', 97, 1, null], ['loop_perc2', 'Percus 2', 'break', 'Dub', 97, 1, null], ['loop_drone_g_97', 'Bourdon Sol', 'pad', 'Dub', 97, 2, 'G'], ['loop_weirdo', 'Bizarre', 'stab', 'Dub', 97, 2, null],

  // Freesound, licence CC0, créés par leurs auteurs : liste dans public/sounds/sp/CREDITS-freesound.txt
  ['fs_terrain', 'Terrain Vague', 'break', 'Jungle', 175, 4, null], ['fs_bande', 'Bande Usée', 'break', 'Jungle', 170, 2, null], ['fs_cave', 'Cave 168', 'break', 'Jungle', 168, 2, null], ['fs_coin', 'Coin de Rue', 'break', 'Jungle', 170, 4, null],
  ['fs_droite', 'Ligne Droite', 'break', 'DnB', 174, 2, null], ['fs_claire', 'Ligne Claire', 'break', 'DnB', 174, 2, null], ['fs_couches', 'Couches', 'break', 'DnB', 160, 4, null], ['fs_congas', 'Congas Nocturnes', 'break', 'Jungle', 165, 4, null],
  ['fs_rlarge', 'Reese Large', 'bass', 'Jungle', 174, 4, 'Cm'], ['fs_rsouple', 'Reese Souple', 'bass', 'Jungle', 174, 4, 'Cm'], ['fs_ranalog', 'Reese Analogique', 'bass', 'Jungle', 174, 4, 'Fm'], ['fs_rtube1', 'Reese Tube 1', 'bass', 'DnB', 174, 4, 'Bm'], ['fs_rtube2', 'Reese Tube 2', 'bass', 'DnB', 174, 4, 'Bm'], ['fs_rcrasse', 'Reese Crasse', 'bass', 'DnB', 174, 4, 'Cm'], ['fs_renragee', 'Reese Enragée', 'bass', 'DnB', 160, 2, 'Fm'], ['fs_rprofonde', 'Reese Profonde', 'bass', 'DnB', 170, 4, 'Em'], ['fs_rneuro', 'Reese Mordante', 'bass', 'DnB', 172, 2, 'Fm'],]
for (const [file, nom, kind, genre, bpm, bars, key] of FILES) E.push({ id: `sp-${file}`, nom, kind, genre, bpm, bars, key, camelot: camelotOf(key), file, render: async () => {} })
export const LOOPS: Loop[] = E

function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 } }
async function renderBreak(c: OfflineAudioContext, o: AudioNode, b: Bk, bars: number) {
  const step = 60 / b.bpm / 4, rate = Math.pow(2, (b.tune ?? 0) / 12), rand = rng(b.nom.length * 77 + b.bpm)
  const bus = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = b.genre === 'Jungle' ? 11000 : 16000
  const sh = c.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) cv[i] = Math.tanh((i / 511.5 - 1) * 1.8) / Math.tanh(1.8); sh.curve = cv
  const cp = c.createDynamicsCompressor(); cp.threshold.value = -18; cp.ratio.value = 4; cp.attack.value = 0.003; cp.release.value = 0.09
  bus.connect(sh); sh.connect(lp); lp.connect(cp); cp.connect(o)
  const LV: Record<string, number> = { k: 1, s: 0.92, g: 0.5, h: 0.36, o: 0.42, r: 0.3, t: 0.3, p: 0.5, c: 0.5 }
  for (const [tr, pat] of Object.entries(b.tr)) {
    const buf = await getShot(b.kit[tr]); const ghost = tr === 's' ? await getShot(b.kit.g) : null
    for (let bar = 0; bar < bars; bar++) { const line = pat[bar % pat.length]; for (let i = 0; i < 16; i++) {
      const ch = line[i]; if (ch === '.') continue
      const t = (bar * 16 + i) * step + (i % 2 ? (b.swing ?? 0) : 0) + (i + bar > 0 ? rand() * 0.0025 : 0), s = c.createBufferSource(), g = c.createGain()
      s.buffer = ch === 'o' && ghost ? ghost : buf; s.playbackRate.value = rate * (1 + (rand() - 0.5) * 0.012)
      g.gain.value = LV[tr] * (ch === 'X' ? 1 : ch === 'o' ? 0.42 : 0.8) * (0.92 + rand() * 0.08); s.connect(g); g.connect(bus); s.start(t)
    } }
  }
}
const freq = (pc: number, oct: number, semi = 0) => 16.3516 * Math.pow(2, oct + (pc + semi) / 12)
function shape(c: BaseAudioContext, k: number) { const s = c.createWaveShaper(), a = new Float32Array(1024), n = Math.tanh(k); for (let i = 0; i < 1024; i++) a[i] = Math.tanh((i / 511.5 - 1) * k) / n; s.curve = a; return s }
function env(c: BaseAudioContext, t: number, d: number, v: number, a = 0.006, r = 0.02) { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, Math.max(t + a, t + d - r)); g.gain.linearRampToValueAtTime(0, t + d); return g }
function saws(c: BaseAudioContext, f: number, det: number[], t: number, d: number, dest: AudioNode, type: OscillatorType = 'sawtooth', v = 1) { for (const x of det) { const s = c.createOscillator(); s.type = type; s.frequency.value = f; s.detune.value = x; const g = c.createGain(); g.gain.value = v / det.length; s.connect(g); g.connect(dest); s.start(t); s.stop(t + d + 0.01) } }

async function renderBass(c: OfflineAudioContext, o: AudioNode, b: Bs, root: number) {
  const step = 60 / b.bpm / 4, beat = step * 4, oct = root >= 9 ? 1 : 2
  for (const [s0, l, semi] of b.notes) {
    const t = s0 * step, d = l * step, f = freq(root, oct, semi)
    const e = env(c, t, d, 0.9); e.connect(o)
    if (b.synth === 'sub') { const sh = shape(c, 1.4); sh.connect(e); saws(c, f, [0], t, d, sh, 'sine') ; saws(c, f * 2, [0], t, d, sh, 'sine', 0.12) }
    else if (b.synth === 'round') { const lp = c.createBiquadFilter(); lp.frequency.value = f * 4; lp.Q.value = 1; lp.connect(e); saws(c, f, [0], t, d, lp, 'triangle'); saws(c, f * 2, [0], t, d, lp, 'sine', 0.3) }
    else if (b.synth === 'reese') { const lp = c.createBiquadFilter(); lp.Q.value = 2; lp.frequency.setValueAtTime(300, t); lp.frequency.linearRampToValueAtTime(1100, t + d * 0.5); lp.frequency.linearRampToValueAtTime(320, t + d); const sh = shape(c, 2.2); lp.connect(sh); sh.connect(e); saws(c, f, [-16, -6, 6, 16], t, d, lp); saws(c, f, [0], t, d, e, 'sine', 0.6) }
    else if (b.synth === 'growl') { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 4; const l1 = c.createOscillator(); l1.type = 'sine'; l1.frequency.value = 1 / (beat / 2); const g = c.createGain(); g.gain.value = 650; bp.frequency.value = 900; l1.connect(g); g.connect(bp.frequency); l1.start(t); l1.stop(t + d); const sh = shape(c, 5); bp.connect(sh); sh.connect(e); saws(c, f, [-8, 8], t, d, bp); saws(c, f, [0], t, d, e, 'sine', 0.5) }
    else if (b.synth === 'wobble') { const lp = c.createBiquadFilter(); lp.Q.value = 7; lp.frequency.value = 520; const l1 = c.createOscillator(); l1.frequency.value = 1 / (beat / 2); const g = c.createGain(); g.gain.value = 460; l1.connect(g); g.connect(lp.frequency); l1.start(t); l1.stop(t + d); lp.connect(e); saws(c, f, [-5, 5], t, d, lp); saws(c, f, [0], t, d, lp, 'square', 0.6); saws(c, f, [0], t, d, e, 'sine', 0.5) }
    else if (b.synth === 'hoover') { const lp = c.createBiquadFilter(); lp.frequency.value = 3200; lp.connect(e); for (const det of [-20, -9, 0, 11, 22]) { const s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f * 3 * 0.84, t); s.frequency.exponentialRampToValueAtTime(f * 3, t + 0.09); s.detune.value = det; const g = c.createGain(); g.gain.value = 0.2; s.connect(g); g.connect(lp); s.start(t); s.stop(t + d) } saws(c, f, [0], t, d, e, 'sine', 0.7) }
  }
}
async function renderChords(c: OfflineAudioContext, o: AudioNode, s: St, root: number) {
  const step = 60 / s.bpm / 4, oct = root >= 9 ? 3 : 4
  const out = c.createGain(); out.connect(o)
  if (s.synth === 'stab' || s.synth === 'dub' || s.synth === 'pluck') { const dl = c.createDelay(2), fb = c.createGain(), w = c.createGain(); dl.delayTime.value = step * 3; fb.gain.value = s.synth === 'dub' ? 0.5 : 0.28; w.gain.value = 0.32; out.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(w); w.connect(o) }
  for (const [s0, l, notes] of s.ch) {
    const t = s0 * step, d = l * step
    for (const n of notes) {
      const f = freq(root, oct, n), g = c.createGain(); g.connect(out); const v = 0.8 / Math.max(2, notes.length)
      if (s.synth === 'pad' || s.synth === 'dark') {
        const lp = c.createBiquadFilter(); lp.frequency.setValueAtTime(s.synth === 'dark' ? 500 : 900, t); lp.frequency.linearRampToValueAtTime(s.synth === 'dark' ? 1000 : 2300, t + d / 2); lp.frequency.linearRampToValueAtTime(700, t + d); lp.connect(g)
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.5, d / 3)); g.gain.setValueAtTime(v, t + d - 0.35); g.gain.linearRampToValueAtTime(0, t + d); saws(c, f, [-12, 0, 11], t, d, lp)
      } else if (s.synth === 'keys') {
        g.gain.setValueAtTime(v * 1.6, t); g.gain.exponentialRampToValueAtTime(v * 0.25, t + d * 0.9); g.gain.linearRampToValueAtTime(0, t + d); saws(c, f, [0], t, d, g, 'sine'); saws(c, f * 2, [3], t, Math.min(d, 0.35), g, 'sine', 0.3)
      } else {
        const lp = c.createBiquadFilter(); lp.Q.value = 2; lp.frequency.setValueAtTime(s.synth === 'pluck' ? 3800 : 4200, t); lp.frequency.exponentialRampToValueAtTime(500, t + d); lp.connect(g)
        g.gain.setValueAtTime(v * 1.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); saws(c, f, s.synth === 'dub' ? [0] : [-8, 7], t, d, lp, s.synth === 'dub' ? 'square' : 'sawtooth')
      }
    }
  }
}

const cache = new Map<string, Promise<AudioBuffer>>()
export function getLoop(id: string): Promise<AudioBuffer> {
  let p = cache.get(id)
  if (!p) {
    const e = E.find((x) => x.id === id); if (!e) throw new Error(`Boucle inconnue : ${id}`)
    if (e.file) { p = fetch(`/sounds/sp/${e.file}.wav`).then((r) => r.arrayBuffer()).then((a) => ctx.decodeAudioData(a)); cache.set(id, p); return p }
    const dur = e.bars * 4 * 60 / e.bpm
    p = (async () => { const c = new OfflineAudioContext(2, Math.round(dur * ctx.sampleRate), ctx.sampleRate); await e.render(c, c.destination, dur); return normalize(await c.startRendering(), 0.9) })()
    cache.set(id, p)
  }
  return p
}
