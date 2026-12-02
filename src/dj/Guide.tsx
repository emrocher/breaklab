import { useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import { BEATFX, FX_AIDE, PADFX } from './mixer'

const G = '#39ff14', C = '#19e3ff', P = '#ff2bd6', Y = '#ffd400', O = '#ff7a00', D = '#a29dbd', L = '#ffffff2e', T = '#f4f2ff'
const X_ = (x: number) => (x + 38) * 10, Y_ = (z: number) => (z + 19) * 10 + 8

function Mark({ x, z, n, c = G }: { x: number; z: number; n: number; c?: string }) {
  return <g><circle cx={X_(x)} cy={Y_(z)} r={14} fill={c} /><text x={X_(x)} y={Y_(z) + 5.5} textAnchor="middle" fontSize={16} fontWeight={700} fill="#07060f">{n}</text></g>
}
const PLATINE: [number, string, string][] = [
  [1, 'Jog', 'Centre : scratch. Bord : pousse ou retiens le son pour le recaler.'],
  [2, 'Play', 'Lance ou met en pause.'],
  [3, 'Cue', 'À l’arrêt : pose le point de départ. En lecture : revient à ce point. Maintenu sur ce point : écoute tant que tu appuies.'],
  [4, 'Pads', 'Huit touches. Leur rôle dépend du mode choisi au-dessus.'],
  [5, 'Modes', 'Cues (repères), Roll (bégaiement), Samples (corne, sirène…), Sauts, FX (effets à maintenir).'],
  [6, 'Boucle', 'Boucle le passage en cours. ÷2 et ×2 changent sa longueur.'],
  [7, 'Sync', 'Cale cette platine sur l’autre, en vitesse et sur le temps.'],
  [8, 'Tempo', 'Change la vitesse de ±16 %. La hauteur du son change aussi, comme un vinyle.'],
  [9, 'Gain', 'Niveau d’entrée. Règle-le pour que les deux vumètres montent pareil.'],
  [10, 'Aigus, médiums, graves', 'À fond à gauche, la bande disparaît presque. Double-clic : retour au centre.'],
  [11, 'Filtre', 'À gauche le son s’étouffe, à droite il perd ses graves. Au centre, rien.'],
  [12, 'Volume', 'Le volume de la platine.'],
  [13, 'Crossfader', 'Passe de A à B. Au centre, on entend les deux.'],
  [14, 'Beat FX', 'Type, dose, temps, puis le bouton Effet. Choisis A, B ou A+B.'],
  [15, 'Master', 'Volume général.'],
  [16, 'Samples', 'Volume des samples joués aux pads.'],
]
function SchemaPlatine() {
  const box = (x: number, z: number, w: number, d: number, f = '#2a2640', r = 3) => <rect x={X_(x - w / 2)} y={Y_(z - d / 2)} width={w * 10} height={d * 10} rx={r} fill={f} />
  const pads = []; for (let i = 0; i < 8; i++) pads.push(<g key={i}>{box(-30.9 + (i % 4) * 4.3, 10 + (i < 4 ? 0 : 4.2), 3.5, 3, C + '55', 5)}</g>)
  const knobs = (x: number) => [-16, -11.9, -7.8, -3.7, 0.4].map((z) => <circle key={z} cx={X_(x)} cy={Y_(z)} r={11} fill="#3a3652" />)
  return (
    <svg viewBox="0 0 760 396" role="img" aria-label="Schéma de la platine avec ses commandes numérotées">
      <rect x={2} y={10} width={756} height={376} rx={16} fill="#12101d" stroke={L} />
      <line x1={X_(-12.2)} y1={14} x2={X_(-12.2)} y2={382} stroke={L} /><line x1={X_(12.2)} y1={14} x2={X_(12.2)} y2={382} stroke={L} />
      <circle cx={X_(-26)} cy={Y_(-4.6)} r={88} fill="#26243a" stroke={C} strokeWidth={2} /><circle cx={X_(-26)} cy={Y_(-4.6)} r={36} fill="#07060f" />
      <circle cx={X_(23.2)} cy={Y_(-4.6)} r={88} fill="#26243a" stroke={P} strokeWidth={2} /><circle cx={X_(23.2)} cy={Y_(-4.6)} r={36} fill="#07060f" /><text x={X_(23.2)} y={Y_(-4.6) + 7} textAnchor="middle" fontSize={20} fill={P} fontWeight={700}>B</text>
      <circle cx={X_(-35.5)} cy={Y_(8.1)} r={19} fill={O + '66'} /><circle cx={X_(-35.5)} cy={Y_(13.9)} r={19} fill={G + '55'} />
      {pads}{[0, 1, 2, 3, 4].map((i) => <g key={i}>{box(-30.9 - 0.2 + i * 3.35, 6.1, 3.05, 1, '#3a3652')}</g>)}
      {box(-35.1, -16.2, 2.4, 1.3, Y + '66')}{box(-31.8, -16.2, 1.9, 1.3, Y + '44')}{box(-29.1, -16.2, 1.9, 1.3, Y + '44')}
      {box(-14.3, -13.4, 3.2, 1.5, C + '66')}{box(-14.3, -2, 0.6, 15.6, '#000')}{box(-14.3, -5, 2.6, 1.2, C)}
      {knobs(-7.2)}{knobs(7.2)}
      {box(-7.2, 8.5, 0.6, 10, '#000')}{box(-7.2, 6, 2.6, 1.2, C)}{box(7.2, 8.5, 0.6, 10, '#000')}{box(7.2, 6, 2.6, 1.2, P)}
      {box(0, 15.1, 12.6, 0.6, '#000')}{box(0, 15.1, 1.2, 2.6, G)}
      {box(0, 3.4, 8.6, 8.4, '#231f3e', 6)}<circle cx={X_(0)} cy={Y_(-16)} r={10} fill="#3a3652" /><circle cx={X_(0)} cy={Y_(12)} r={9} fill="#3a3652" />
      <Mark x={-26} z={-4.6} n={1} c={C} /><Mark x={-35.5} z={13.9} n={2} /><Mark x={-35.5} z={8.1} n={3} c={O} /><Mark x={-24.5} z={12} n={4} c={C} /><Mark x={-17.2} z={6.1} n={5} c={T} /><Mark x={-35.1} z={-16.2} n={6} c={Y} /><Mark x={-14.3} z={-13.4} n={7} c={C} /><Mark x={-14.3} z={0.5} n={8} c={T} />
      <Mark x={-7.2} z={-16} n={9} c={T} /><Mark x={-7.2} z={-7.8} n={10} c={T} /><Mark x={-7.2} z={0.4} n={11} c={P} /><Mark x={-7.2} z={10} n={12} c={C} /><Mark x={0} z={15.1} n={13} /><Mark x={0} z={3.4} n={14} /><Mark x={0} z={-16} n={15} /><Mark x={0} z={12} n={16} c={P} />
    </svg>
  )
}
function SchemaCalage() {
  const row = (y: number, c: string, dx: number, step: number, n: string) => <g><text x={0} y={y + 7} fontSize={17} fontWeight={700} fill={c}>{n}</text>{Array.from({ length: 9 }, (_, i) => { const x = 36 + dx + i * step; return x < 330 ? <rect key={i} x={x} y={y - 15} width={i % 4 === 0 ? 7 : 4} height={30} rx={2} fill={c} /> : null })}</g>
  const col = (ox: number, title: string, tc: string, b: React.ReactNode) => <g transform={`translate(${ox} 0)`}><text x={36} y={22} fontSize={17} fontWeight={700} fill={tc}>{title}</text>{b}</g>
  return (
    <svg viewBox="0 0 720 150" role="img" aria-label="Deux lignes de temps décalées à gauche, alignées à droite">
      {col(0, 'Ça galope', O, <>{row(60, C, 0, 34, 'A')}{row(115, P, 12, 32, 'B')}</>)}
      {col(380, 'C’est calé', G, <>{row(60, C, 0, 34, 'A')}{row(115, P, 0, 34, 'B')}</>)}
    </svg>
  )
}
function SchemaTransition() {
  const X = (m: number) => 56 + m * 40, H = (v: number) => 200 - v * 150
  const pl = (p: [number, number][], c: string, dash?: string) => <polyline points={p.map(([m, v]) => `${X(m)},${H(v)}`).join(' ')} fill="none" stroke={c} strokeWidth={4} strokeDasharray={dash} strokeLinejoin="round" />
  return (
    <svg viewBox="0 0 720 268" role="img" aria-label="Volumes et graves des platines A et B sur seize mesures, avec échange des graves à la mesure huit">
      {[0, 4, 8, 12, 16].map((m) => <g key={m}><line x1={X(m)} y1={44} x2={X(m)} y2={200} stroke={L} /><text x={X(m)} y={222} textAnchor="middle" fontSize={16} fill={D}>{m}</text></g>)}
      <text x={X(8)} y={248} textAnchor="middle" fontSize={16} fill={D}>mesures</text>
      <text x={X(8)} y={30} textAnchor="middle" fontSize={16} fontWeight={700} fill={Y}>échange des graves</text>
      <line x1={X(8)} y1={40} x2={X(8)} y2={200} stroke={Y} strokeWidth={2} />
      {pl([[0, 1], [12, 1], [16, 0]], C)}{pl([[0, 0], [4, 1], [16, 1]], P)}{pl([[0, 0.96], [8, 0.96], [8.2, 0.04], [16, 0.04]], C, '3 8')}{pl([[0, 0.04], [8, 0.04], [8.2, 0.96], [16, 0.96]], P, '3 8')}
      <g fontSize={15} fontWeight={600}><line x1={420} y1={250} x2={446} y2={250} stroke={C} strokeWidth={4} /><text x={452} y={255} fill={T}>Volume</text><line x1={525} y1={250} x2={551} y2={250} stroke={T} strokeWidth={4} strokeDasharray="3 8" /><text x={557} y={255} fill={T}>Graves</text></g>
    </svg>
  )
}
function SchemaPhrases() {
  const bar = (y: number, n: string, c: string, seg: [number, number, string, string][], ox: number) => <g><text x={0} y={y + 22} fontSize={18} fontWeight={700} fill={c}>{n}</text>{seg.map(([a, b, f, t]) => <g key={t + a}><rect x={ox + a * 19 + 1} y={y} width={(b - a) * 19 - 2} height={34} rx={5} fill={f} /><text x={ox + (a + b) / 2 * 19} y={y + 23} textAnchor="middle" fontSize={15} fontWeight={700} fill="#07060f">{t}</text></g>)}</g>
  return (
    <svg viewBox="0 0 720 122" role="img" aria-label="La fin du morceau A se superpose à l'intro du morceau B, le refrain de B arrive quand A finit">
      {bar(14, 'A', C, [[0, 16, C, 'Drop'], [16, 32, C + 'aa', 'Fin de A']], 30)}
      {bar(62, 'B', P, [[16, 32, P + 'aa', 'Intro de B'], [32, 34.2, P, '']], 30)}
      <text x={660} y={113} textAnchor="end" fontSize={15} fill={Y} fontWeight={700}>Le drop de B arrive ici</text><line x1={30 + 32 * 19} y1={8} x2={30 + 32 * 19} y2={96} stroke={Y} strokeWidth={2} />
    </svg>
  )
}
function Camelot() {
  const arc = (r0: number, r1: number, i: number) => { const a0 = (i * 30 - 105) * Math.PI / 180, a1 = (i * 30 - 75) * Math.PI / 180, p = (r: number, a: number) => `${190 + r * Math.cos(a)} ${190 + r * Math.sin(a)}`; return `M${p(r0, a0)}A${r0} ${r0} 0 0 1 ${p(r0, a1)}L${p(r1, a1)}A${r1} ${r1} 0 0 0 ${p(r1, a0)}Z` }
  const mid = (r: number, i: number) => { const a = (i * 30 - 90) * Math.PI / 180; return [190 + r * Math.cos(a), 190 + r * Math.sin(a)] }
  const hi = (n: number, l: string) => (n === 8 && l === 'A' ? G : (l === 'A' && (n === 7 || n === 9)) || (n === 8 && l === 'B') ? Y : '#231f3e'), ink = (n: number, l: string) => (hi(n, l) === '#231f3e' ? T : '#07060f')
  const seg = []
  for (let n = 1; n <= 12; n++) for (const [l, r0, r1, rt] of [['B', 184, 134, 159], ['A', 134, 84, 109]] as [string, number, number, number][]) { const [x, y] = mid(rt, n % 12); seg.push(<g key={n + l}><path d={arc(r0, r1, n % 12)} fill={hi(n, l)} stroke="#07060f" strokeWidth={2} /><text x={x} y={y + 6} textAnchor="middle" fontSize={17} fontWeight={700} fill={ink(n, l)}>{n}{l}</text></g>) }
  return <svg className="wheel" viewBox="0 0 380 380" role="img" aria-label="Roue Camelot : depuis 8A, les voisines compatibles sont 7A, 9A et 8B">{seg}<text x={190} y={186} textAnchor="middle" fontSize={16} fill={T} fontWeight={700}>La mineur</text><text x={190} y={208} textAnchor="middle" fontSize={16} fill={G} fontWeight={700}>= 8A</text></svg>
}

const EXOS: [string, string, string][] = [
  ['ecoute', 'Caler à l’oreille', 'Lance A. Lance B au volume bas, sans Sync. Bouge le Tempo et pousse le bord du jog jusqu’à ce que les deux kicks tombent ensemble. Vérifie sur les formes d’onde, puis recommence.'],
  ['swap', 'L’échange de graves', 'Mixe deux breaks sur 16 mesures. Baisse à fond les Graves de B au départ. À la mesure 8, en un geste : Graves de A à gauche, Graves de B au centre.'],
  ['cue', 'Quatre repères', 'Pose 4 hot cues sur un morceau : le début, le drop, une montée, une fin. Saute de l’un à l’autre en rythme avec une boucle sur l’autre platine.'],
  ['echo', 'La sortie en écho', 'Sur le morceau qui part : Écho, A, Effet allumé. Coupe le Volume sur le premier temps. Le son s’éteint tout seul dans ses répétitions.'],
  ['filtre', 'Le filtre qui monte', 'Tourne le Filtre de A à droite sur 8 mesures pendant que B entre. Rends-lui le centre juste avant le drop, ou coupe A à cet instant.'],
  ['roll', 'Le roll de fin', 'Mode Roll. Maintiens 1/4 sur la dernière mesure, puis 1/8 sur les deux derniers temps. Relâche sur le temps : le morceau reprend là où il serait.'],
  ['rewind', 'Le rewind jungle', 'En plein drop, mode FX, maintiens Backspin une seconde. Ajoute la Sirène en Samples. Reprends depuis le hot cue du drop.'],
  ['double', 'Le double drop', 'Cale les drops de A et B pour qu’ils arrivent au même instant. Graves de B coupées, puis laisse les deux batteries tourner. Seules les batteries se superposent, jamais les basses.'],
  ['set', 'Trois morceaux en harmonie', 'Choisis trois sons voisins sur la roue, ajoute-les avec +Set, et enchaîne-les. Enregistre le set, écoute-le le lendemain.'],
]

const ONGLETS = ['La platine', 'Premier mix', 'Transitions', 'Key', 'Effets', 'S’entraîner'] as const
type Ong = (typeof ONGLETS)[number]

export function Guide({ onClose, onDemo }: { onClose: () => void; onDemo: () => void }) {
  const [tab, setTab] = useState<Ong>('La platine')
  const [fait, setFait] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('bl-exos') || '[]') } catch { return [] } })
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [onClose])
  const coche = (id: string) => setFait((f) => { const n = f.includes(id) ? f.filter((x) => x !== id) : [...f, id]; try { localStorage.setItem('bl-exos', JSON.stringify(n)) } catch { /* navigation privée */ } return n })
  return (
    <aside className="guide" aria-label="Guide de la platine">
      <header><h2>Guide <em>du DJ</em></h2><button className="ico" onClick={onClose} aria-label="Fermer le guide"><X size={18} /></button></header>
      <div className="gTabs" role="tablist">{ONGLETS.map((o) => <button key={o} role="tab" aria-selected={tab === o} className={tab === o ? 'on' : ''} onClick={() => setTab(o)}>{o}</button>)}</div>
      <div className="gBody">
        {tab === 'La platine' && <>
          <p className="gLead">Tout se joue à la souris sur la platine. Tourne un bouton en glissant vers le haut ou le bas. Survole une commande pour voir son nom en bas à gauche.</p>
          <SchemaPlatine />
          <p className="gNote">La platine B est le miroir de la A pour tout ce qui concerne le son.</p>
          <dl className="gLeg">{PLATINE.map(([n, t, d]) => <div key={n}><dt><i>{n}</i></dt><dd><b>{t}</b> {d}</dd></div>)}</dl>
        </>}
        {tab === 'Premier mix' && <>
          <p className="gLead">En cinq minutes, tu passes d’un son à l’autre. Le bouton charge deux breaks pour t’entraîner.</p>
          <button className="cta" onClick={onDemo}>Charger deux sons d’entraînement</button>
          <ol className="gSteps">
            <li><b>Mets le crossfader à gauche.</b> On n’entend que A.</li>
            <li><b>Lance A avec Play.</b></li>
            <li><b>Appuie sur Sync de la platine B.</b> Elle prend la vitesse de A.</li>
            <li><b>Lance B sur le premier temps</b>, ce trait blanc plus épais sur sa forme d’onde.</li>
            <li><b>Si ça galope, repousse Sync</b> ou pousse le bord du jog B.</li>
            <li><b>Amène le crossfader doucement vers la droite</b>, sur 8 ou 16 mesures.</li>
            <li><b>Une fois au bout, arrête A.</b> Charge le son suivant dessus, et recommence dans l’autre sens.</li>
          </ol>
          <h3>Ce qu’on veut entendre</h3>
          <SchemaCalage />
          <p>À gauche, les kicks se cognent. À droite, ils tombent ensemble. Sync le fait pour toi, mais t’entraîner sans lui te donne de l’oreille.</p>
          <h3>Le Set</h3>
          <p>Dans la liste du bas, <b>+Set</b> ajoute un son à ton set. L’onglet Set permet de les remettre dans l’ordre. <b>Transition auto</b> fait le passage pour toi, et <b>Set automatique</b> enchaîne tout seul, pratique pour voir bouger les faders et comprendre le geste.</p>
          <p><b>Enregistrer</b> capture tout ce qui sort, et le set arrive dans Mes sons.</p>
        </>}
        {tab === 'Transitions' && <>
          <p className="gLead">La jungle et la DnB se comptent par blocs de 8, 16 et 32 mesures. Mixe bloc contre bloc, jamais au hasard.</p>
          <h3>Superpose la fin de A et l’intro de B</h3>
          <SchemaPhrases />
          <p>Lance B assez tôt pour que son drop tombe à la fin du bloc de A. Compte à l’envers, ou pose un hot cue au point de départ.</p>
          <h3>Le mix classique sur 16 mesures</h3>
          <SchemaTransition />
          <ul className="gList">
            <li><b>Jamais deux basses en même temps.</b> Elles se battent et le son devient boueux.</li>
            <li><b>B entre avec ses graves coupés.</b> Monte son volume sur les 4 premières mesures.</li>
            <li><b>À la mesure 8, échange les graves</b> d’un seul geste, sur le temps.</li>
            <li><b>Fais sortir A</b> sur les 4 dernières mesures.</li>
          </ul>
          <h3>Quatre autres passages</h3>
          <dl className="gDefs">
            <div><dt>Coupe sèche</dt><dd>Crossfader d’un coup sur le premier temps du drop. Le plus simple, et très jungle.</dd></div>
            <div><dt>Sortie en écho</dt><dd>Écho sur le morceau qui part, puis coupe son volume.</dd></div>
            <div><dt>Filtre</dt><dd>Filtre vers la droite sur le morceau qui part, pendant que l’autre arrive.</dd></div>
            <div><dt>Double drop</dt><dd>Deux drops au même instant, une seule basse. Le grand classique de la DnB.</dd></div>
          </dl>
        </>}
        {tab === 'Key' && <>
          <p className="gLead">La key dit quelles notes joue le morceau. Deux keys voisines sonnent bien ensemble. Sinon, les basses et les mélodies grincent.</p>
          <Camelot />
          <p>Chaque key a un code, affiché dans les listes de sons. Depuis ton code, tu peux aller :</p>
          <ul className="gList"><li><b>sur le même code</b> : 8A vers 8A, le plus sûr ;</li><li><b>d’un cran</b> : 8A vers 7A ou 9A ;</li><li><b>sur l’autre anneau</b> : 8A vers 8B, le morceau s’éclaire.</li></ul>
          <p>Le filtre <b>Compatibles</b> dans la bibliothèque fait ce calcul pour toi. Quand tu accélères un son avec le Tempo, sa key monte aussi : environ un demi-ton pour 6 % de vitesse.</p>
          <p className="gNote">Le scan peut se tromper de key. Si ça grince alors que les codes sont voisins, fais confiance à ton oreille.</p>
        </>}
        {tab === 'Effets' && <>
          <p className="gLead">Deux familles d’effets. Beat FX reste allumé jusqu’à ce que tu l’éteignes. Le mode FX des pads marche tant que tu appuies.</p>
          <h3>Beat FX</h3>
          <ol className="gSteps"><li>Choisis l’effet dans la barre sous la platine, ou avec le bouton Type.</li><li>Choisis A, B ou A+B.</li><li>Règle Dose, et Temps pour les effets rythmés.</li><li>Appuie sur Effet.</li></ol>
          <dl className="gDefs">{BEATFX.map(([t, n]) => <div key={t}><dt>{n}</dt><dd>{FX_AIDE[t]}</dd></div>)}</dl>
          <h3>Pads FX, à maintenir</h3>
          <dl className="gDefs">{PADFX.map(([n, d]) => <div key={n}><dt>{n}</dt><dd>{d}</dd></div>)}</dl>
          <p className="gNote">Un effet, ça s’utilise court. Si on l’entend tout le temps, c’est trop.</p>
        </>}
        {tab === 'S’entraîner' && <>
          <p className="gLead">Un exercice par session, dix minutes, c’est suffisant. Coche ceux que tu maîtrises.</p>
          <p className="gProg"><b>{fait.length}</b> sur {EXOS.length}</p>
          <ul className="gExos">{EXOS.map(([id, t, d]) => <li key={id} className={fait.includes(id) ? 'ok' : ''}><button onClick={() => coche(id)} aria-pressed={fait.includes(id)} aria-label={`Marquer ${t} comme maîtrisé`}>{fait.includes(id) && <Check size={15} />}</button><div><b>{t}</b><p>{d}</p></div></li>)}</ul>
        </>}
      </div>
    </aside>
  )
}
