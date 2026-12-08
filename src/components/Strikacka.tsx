import { redidloBarva } from './ui'
import { fmtObjem } from '../lib/format'

/** Schematická stříkačka se stupnicí: zelená = lék z ampule, barva ředidla = nosný roztok */
export function Strikacka({ kapacita, vLeku, vRedidla, redidlo }: { kapacita: number; vLeku: number; vRedidla: number; redidlo: string | null }) {
  const x0 = 46
  const x1 = 290
  const w = x1 - x0
  const celkem = Math.min(kapacita, vLeku + vRedidla)
  const wLek = (Math.min(vLeku, kapacita) / kapacita) * w
  const wRed = (Math.max(0, celkem - Math.min(vLeku, kapacita)) / kapacita) * w
  const plunger = x1 - wLek - wRed
  const krok = kapacita <= 2 ? 0.2 : kapacita <= 5 ? 0.5 : kapacita <= 10 ? 1 : kapacita <= 20 ? 2 : kapacita <= 50 ? 5 : 10
  const ticks: number[] = []
  for (let v = 0; v <= kapacita + 1e-9; v += krok) ticks.push(Number(v.toFixed(2)))
  const cRed = redidloBarva(redidlo)
  return (
    <svg viewBox="0 0 340 92" className="h-auto w-full" role="img" aria-label={`Stříkačka ${kapacita} ml: ${fmtObjem(vLeku)} ml léku a ${fmtObjem(vRedidla)} ml ředidla`}>
      <defs>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="var(--drug)" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="var(--surface)" strokeOpacity="0.35" strokeWidth="2" />
        </pattern>
      </defs>
      {/* píst */}
      <rect x="8" y="40" width={Math.max(0, plunger - 8)} height="8" fill="var(--muted)" opacity="0.45" style={{ transition: 'width .4s' }} />
      <rect x="2" y="28" width="7" height="32" rx="2" fill="var(--muted)" opacity="0.7" />
      <rect x={x0 - 8} y="16" width="8" height="56" rx="2" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="1.5" />
      {/* válec */}
      <rect x={x0} y="22" width={w} height="44" rx="6" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="2" />
      <rect x={x1 - wLek} y="24" width={wLek} height="40" fill="url(#hatch)" style={{ transition: 'all .4s' }} />
      <rect x={x1 - wLek - wRed} y="24" width={wRed} height="40" fill={cRed} opacity="0.55" style={{ transition: 'all .4s' }} />
      <rect x={plunger - 5} y="23" width="6" height="42" rx="1.5" fill="var(--ink)" style={{ transition: 'all .4s' }} />
      {/* stupnice */}
      {ticks.map((t, i) => {
        const x = x1 - (t / kapacita) * w
        const big = i % 2 === 0
        return (
          <g key={t}>
            <line x1={x} x2={x} y1="22" y2={big ? 34 : 29} stroke="var(--ink)" strokeWidth="1.2" />
            {big && (
              <text x={x} y="16" textAnchor="middle" fontSize="9" fontFamily="var(--font-mono)" fill="var(--muted)">
                {String(t).replace('.', ',')}
              </text>
            )}
          </g>
        )
      })}
      {/* kónus a jehla */}
      <path d={`M${x1} 34 L${x1 + 18} 40 L${x1 + 18} 48 L${x1} 54 Z`} fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="2" />
      <line x1={x1 + 18} y1="44" x2="336" y2="44" stroke="var(--ink)" strokeWidth="2" />
      <text x={x0} y="84" fontSize="10" fontFamily="var(--font-mono)" fill="var(--muted)">
        {kapacita} ml
      </text>
    </svg>
  )
}

/** Infuzní vak / nebulizátor – vertikální nádoba */
export function Vak({ kapacita, vLeku, vRedidla, redidlo, popis }: { kapacita: number; vLeku: number; vRedidla: number; redidlo: string | null; popis: string }) {
  const top = 30
  const bottom = 150
  const h = bottom - top
  const celkem = vLeku + vRedidla
  const scale = Math.max(kapacita, celkem)
  const hLek = (vLeku / scale) * h
  const hRed = (vRedidla / scale) * h
  const cRed = redidloBarva(redidlo)
  return (
    <svg viewBox="0 0 120 176" className="h-44 w-auto" role="img" aria-label={`${popis}: ${fmtObjem(vLeku)} ml léku + ${fmtObjem(vRedidla)} ml roztoku`}>
      <defs>
        <pattern id="hatch2" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="var(--drug)" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="var(--surface)" strokeOpacity="0.35" strokeWidth="2" />
        </pattern>
        <clipPath id="bag">
          <rect x="18" y={top} width="84" height={h} rx="14" />
        </clipPath>
      </defs>
      <rect x="50" y="6" width="20" height="10" rx="3" fill="none" stroke="var(--ink)" strokeWidth="2" />
      <line x1="60" y1="16" x2="60" y2={top} stroke="var(--ink)" strokeWidth="2" />
      <g clipPath="url(#bag)">
        <rect x="18" y={bottom - hRed - hLek} width="84" height={hRed} fill={cRed} opacity="0.55" style={{ transition: 'all .4s' }} />
        <rect x="18" y={bottom - hLek} width="84" height={hLek} fill="url(#hatch2)" style={{ transition: 'all .4s' }} />
      </g>
      <rect x="18" y={top} width="84" height={h} rx="14" fill="none" stroke="var(--ink)" strokeWidth="2" />
      {[0.25, 0.5, 0.75].map((p) => (
        <line key={p} x1="18" x2="30" y1={bottom - p * h} y2={bottom - p * h} stroke="var(--ink)" strokeWidth="1.2" />
      ))}
      <line x1="60" y1={bottom} x2="60" y2="172" stroke="var(--ink)" strokeWidth="2" />
    </svg>
  )
}
