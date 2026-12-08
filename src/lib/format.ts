/** Převod zápisu „ug“ z podkladů na správný symbol „µg“ */
export function ug(s: string | null | undefined): string {
  if (!s) return ''
  return s.replace(/\bug\b/g, 'µg')
}

const nf = (dp: number) =>
  new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: dp, minimumFractionDigits: 0 })

export function zaokrouhli(n: number, dp: number) {
  const f = 10 ** dp
  return Math.round((n + Number.EPSILON) * f) / f
}

/** Objem: pod 1 ml na 2 desetinná místa, jinak na 1 desetinné místo */
export function dpObjem(v: number) {
  return Math.abs(v) < 1 ? 2 : 1
}

export function fmtObjem(v: number) {
  return nf(dpObjem(v)).format(zaokrouhli(v, dpObjem(v)))
}

/** Obecné číslo – automatická přesnost podle velikosti */
export function fmtCislo(n: number, maxDp?: number) {
  if (!isFinite(n)) return '–'
  const a = Math.abs(n)
  const dp = maxDp ?? (a === 0 ? 0 : a < 0.01 ? 4 : a < 0.1 ? 3 : a < 10 ? 2 : a < 100 ? 1 : 0)
  return nf(dp).format(zaokrouhli(n, dp))
}

export function fmtRychlost(v: number) {
  return nf(dpObjem(v)).format(zaokrouhli(v, dpObjem(v)))
}

export function parseCislo(s: string): number | null {
  if (s == null) return null
  const t = String(s).trim().replace(/\s/g, '').replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return isFinite(n) ? n : null
}
