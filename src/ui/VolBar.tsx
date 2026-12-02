/** Barre de volume bien lisible, avec un vrai curseur accessible par-dessus. */
export function VolBar({ value, max = 1.2, color, label, onChange }: { value: number; max?: number; color: string; label: string; onChange: (v: number) => void }) {
  return (
    <div className="volBar" style={{ ['--c' as string]: color }} title={label}>
      <i style={{ width: `${(value / max) * 100}%` }} />
      <b>{Math.round(value * 100)}</b>
      <input type="range" min={0} max={max} step={0.01} value={value} onChange={(e) => onChange(+e.target.value)} aria-label={label} />
    </div>
  )
}
