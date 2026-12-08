/** Jednotky množství léku a jejich převod. Hmotnostní jednotky se převádějí přes mg, mmol samostatně. */
const HMOTNOST: Record<string, number> = { g: 1000, mg: 1, ug: 0.001 }

export interface RozparsovanaJednotka {
  mnozstvi: string // g | mg | ug | mmol
  naKg: boolean
  cas: 'min' | 'h' | null
}

/** „ug/kg/min“ → { mnozstvi: 'ug', naKg: true, cas: 'min' } */
export function parseJednotku(j: string): RozparsovanaJednotka {
  const casti = j.split('/').map((x) => x.trim())
  return {
    mnozstvi: casti[0],
    naKg: casti.includes('kg'),
    cas: casti.includes('min') ? 'min' : casti.includes('h') ? 'h' : null,
  }
}

/** Převede hodnotu z jednotky `z` do jednotky `na` (g/mg/ug nebo mmol). */
export function prevod(hodnota: number, z: string, na: string): number {
  if (z === na) return hodnota
  if (z in HMOTNOST && na in HMOTNOST) return (hodnota * HMOTNOST[z]) / HMOTNOST[na]
  throw new Error(`Nelze převést ${z} → ${na}`)
}

/** Faktor převodu (pro výpis kroků), např. mg → ug = 1000 */
export function faktor(z: string, na: string): number {
  return prevod(1, z, na)
}
