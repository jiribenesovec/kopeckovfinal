import { useSyncExternalStore } from 'react'
import type { Lek } from './types'
import { najdiLek } from './data'
import { fmtCislo } from './format'

/** Klíč v localStorage – při změně formátu zvýšit verzi */
export const KLIC_BRASNY = 'moje_brasna_leky_v1'

/** Parametry ampule (stejné názvy polí jako v `Lek.vypocet`) */
export interface KonfiguraceAmpule {
  mnozstvi_v_ampuli: number
  objem_ampule_ml: number
}

/** Uložená příprava – kopíruje pole z `Lek.vypocet` a `vychozi`, aby šla 1:1 dosadit do výpočtu */
export interface VypocetPolozky extends KonfiguraceAmpule {
  jednotka_mnozstvi: string
  strikacka_ml: number
  pocet_ampuli: number
  /** Preferovaný nosný roztok (jedna z položek `Lek.vypocet.redidla`) */
  redidlo: string | null
  redit: boolean
}

export interface PolozkaBrasny {
  id: string
  lekId: string
  stitek: string
  vytvoreno: string
  vypocet: VypocetPolozky
}

interface SouborBrasny {
  format: 'moje-brasna'
  verze: 1
  exportovano: string
  polozky: PolozkaBrasny[]
}

// ---------- úložiště ----------

let cache: PolozkaBrasny[] | null = null
const posluchaci = new Set<() => void>()

function nacti(): PolozkaBrasny[] {
  try {
    const s = localStorage.getItem(KLIC_BRASNY)
    if (!s) return []
    const data = JSON.parse(s)
    return Array.isArray(data) ? data.map(normalizuj).filter((p): p is PolozkaBrasny => p != null) : []
  } catch {
    return []
  }
}

export function polozkyBrasny(): PolozkaBrasny[] {
  if (cache == null) cache = nacti()
  return cache
}

function uloz(polozky: PolozkaBrasny[]) {
  cache = polozky
  try {
    localStorage.setItem(KLIC_BRASNY, JSON.stringify(polozky))
  } catch {
    /* plné úložiště / soukromý režim – data zůstanou alespoň do obnovení stránky */
  }
  posluchaci.forEach((f) => f())
}

function prihlas(f: () => void) {
  posluchaci.add(f)
  const naStorage = (e: StorageEvent) => {
    if (e.key === KLIC_BRASNY) {
      cache = null
      f()
    }
  }
  window.addEventListener('storage', naStorage)
  return () => {
    posluchaci.delete(f)
    window.removeEventListener('storage', naStorage)
  }
}

/** Reaktivní seznam položek brašny (synchronizovaný i mezi záložkami prohlížeče) */
export function useBrasna(): PolozkaBrasny[] {
  return useSyncExternalStore(prihlas, polozkyBrasny, polozkyBrasny)
}

const noveId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

export function najdiPolozku(id: string | null | undefined) {
  return id ? polozkyBrasny().find((p) => p.id === id) : undefined
}

export function pridejPolozku(lekId: string, stitek: string, vypocet: VypocetPolozky): PolozkaBrasny {
  const p: PolozkaBrasny = { id: noveId(), lekId, stitek: stitek.trim() || 'Bez názvu', vytvoreno: new Date().toISOString(), vypocet }
  uloz([...polozkyBrasny(), p])
  return p
}

export function smazPolozku(id: string) {
  uloz(polozkyBrasny().filter((p) => p.id !== id))
}

export function prejmenujPolozku(id: string, stitek: string) {
  const t = stitek.trim()
  if (!t) return
  uloz(polozkyBrasny().map((p) => (p.id === id ? { ...p, stitek: t } : p)))
}

// ---------- konfigurace ampule ----------

const stejne = (a: number, b: number) => Math.abs(a - b) < 1e-9

export function jeVlastniAmpule(lek: Lek, k: KonfiguraceAmpule) {
  return !stejne(k.mnozstvi_v_ampuli, lek.vypocet.mnozstvi_v_ampuli) || !stejne(k.objem_ampule_ml, lek.vypocet.objem_ampule_ml)
}

/** Popis balení ve stylu podkladů, např. „1 mg / 1 ml“ (jednotka v zápisu podkladů – zobrazit přes `ug()`) */
export function popisAmpule(k: KonfiguraceAmpule, jednotka: string) {
  return `${fmtCislo(k.mnozstvi_v_ampuli)} ${jednotka} / ${fmtCislo(k.objem_ampule_ml)} ml`
}

/**
 * Kopie léku s upravenou ampulí. Datová struktura zůstává stejná, mění se jen
 * `mnozstvi_v_ampuli`, `objem_ampule_ml` a z nich odvozená koncentrace – výpočet (`spocitej`) tak běží beze změny.
 */
export function sKonfiguraci(lek: Lek, k: KonfiguraceAmpule): Lek {
  if (!jeVlastniAmpule(lek, k)) return lek
  const U = lek.vypocet.jednotka_mnozstvi
  const c = k.mnozstvi_v_ampuli / k.objem_ampule_ml
  return {
    ...lek,
    baleni_ampule: popisAmpule(k, U),
    koncentrace_ampule: { hodnota: Number(c.toPrecision(6)), jednotka: `${U}/ml` },
    vypocet: {
      ...lek.vypocet,
      mnozstvi_v_ampuli: k.mnozstvi_v_ampuli,
      objem_ampule_ml: k.objem_ampule_ml,
      koncentrace_ampule: c,
      rozpusteni: lek.vypocet.rozpusteni ? { ...lek.vypocet.rozpusteni, objem_ml: k.objem_ampule_ml } : null,
    },
  }
}

/** Lék z databáze s ampulí dle uložené položky (nebo undefined, pokud lék v datech už není) */
export function lekPolozky(p: PolozkaBrasny): Lek | undefined {
  const lek = najdiLek(p.lekId)
  return lek ? sKonfiguraci(lek, p.vypocet) : undefined
}

// ---------- export / import ----------

const kladne = (x: unknown): x is number => typeof x === 'number' && isFinite(x) && x > 0

/** Ověří a doplní položku (z localStorage nebo ze souboru); neplatné vrací null */
function normalizuj(x: unknown): PolozkaBrasny | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  const v = o.vypocet as Record<string, unknown> | undefined
  if (typeof o.lekId !== 'string' || !v) return null
  const lek = najdiLek(o.lekId)
  if (!lek) return null
  if (!kladne(v.mnozstvi_v_ampuli) || !kladne(v.objem_ampule_ml) || !kladne(v.strikacka_ml) || !kladne(v.pocet_ampuli)) return null
  const redidlo = typeof v.redidlo === 'string' && lek.vypocet.redidla.includes(v.redidlo) ? v.redidlo : lek.vypocet.redidla[0] ?? null
  return {
    id: typeof o.id === 'string' && o.id ? o.id : noveId(),
    lekId: lek.id,
    stitek: typeof o.stitek === 'string' && o.stitek.trim() ? o.stitek.trim().slice(0, 80) : lek.lek,
    vytvoreno: typeof o.vytvoreno === 'string' ? o.vytvoreno : new Date().toISOString(),
    vypocet: {
      mnozstvi_v_ampuli: v.mnozstvi_v_ampuli,
      objem_ampule_ml: v.objem_ampule_ml,
      // jednotka se vždy bere z databáze, aby nešlo omylem zaměnit mg a µg
      jednotka_mnozstvi: lek.vypocet.jednotka_mnozstvi,
      strikacka_ml: v.strikacka_ml,
      pocet_ampuli: v.pocet_ampuli,
      redidlo,
      redit: typeof v.redit === 'boolean' ? v.redit : lek.vypocet.vychozi.dospely.redit,
    },
  }
}

export function stahniBrasnu() {
  const soubor: SouborBrasny = { format: 'moje-brasna', verze: 1, exportovano: new Date().toISOString(), polozky: polozkyBrasny() }
  const blob = new Blob([JSON.stringify(soubor, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `moje-brasna-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export interface NactenySoubor {
  polozky: PolozkaBrasny[]
  /** Počet záznamů, které nešlo načíst (neznámý lék, neplatná čísla) */
  preskoceno: number
}

/** Rozebere obsah souboru brašny; při úplně neplatném souboru vyhodí chybu s českou zprávou */
export function rozeberSoubor(text: string): NactenySoubor {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Soubor není platný JSON.')
  }
  const seznam = Array.isArray(data) ? data : data && typeof data === 'object' && Array.isArray((data as SouborBrasny).polozky) ? (data as SouborBrasny).polozky : null
  if (!seznam) throw new Error('Soubor neobsahuje seznam položek brašny.')
  const polozky = seznam.map(normalizuj).filter((p): p is PolozkaBrasny => p != null)
  return { polozky, preskoceno: seznam.length - polozky.length }
}

const otisk = (p: PolozkaBrasny) => JSON.stringify([p.lekId, p.stitek, p.vypocet])

/** Sloučí (bez duplicit) nebo nahradí obsah brašny; vrací počet nově přidaných položek */
export function importujPolozky(nove: PolozkaBrasny[], rezim: 'sloucit' | 'nahradit'): number {
  if (rezim === 'nahradit') {
    uloz(nove)
    return nove.length
  }
  const stavajici = polozkyBrasny()
  const ids = new Set(stavajici.map((p) => p.id))
  const otisky = new Set(stavajici.map(otisk))
  const pridat: PolozkaBrasny[] = []
  for (const p of nove) {
    if (otisky.has(otisk(p))) continue
    const q = ids.has(p.id) ? { ...p, id: noveId() } : p
    ids.add(q.id)
    otisky.add(otisk(q))
    pridat.push(q)
  }
  uloz([...stavajici, ...pridat])
  return pridat.length
}
