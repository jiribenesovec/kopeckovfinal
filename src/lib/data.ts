import raw from '../data/leky.json'
import type { DataLeku, Lek, Skupina } from './types'

export const data = raw as unknown as DataLeku
export const leky: Lek[] = data.leky

export function najdiLek(id: string | null | undefined): Lek | undefined {
  return leky.find((l) => l.id === id)
}

/** Unikátní skupiny léků (název bez upřesnění za pomlčkou) v pořadí podkladů */
export const skupinyLeku: { nazev: string; indikace: Lek[] }[] = (() => {
  const map = new Map<string, Lek[]>()
  for (const l of leky) {
    if (!map.has(l.skupina)) map.set(l.skupina, [])
    map.get(l.skupina)!.push(l)
  }
  return [...map.entries()].map(([nazev, indikace]) => ({ nazev, indikace }))
})()

export function davkaPro(lek: Lek, skupina: Skupina) {
  return skupina === 'dospely' ? lek.davka_dospely : lek.davka_dite
}

/** Má lék v podkladech číselnou dávku pro danou skupinu? */
export function maDavku(lek: Lek, skupina: Skupina) {
  const d = davkaPro(lek, skupina)
  return d.min != null && d.jednotka != null
}

export const TYP_POPIS: Record<string, string> = {
  bolus: 'Bolus',
  perfuzor: 'Perfuzor',
  infuze: 'Infuze',
  nebulizace: 'Nebulizace',
}
