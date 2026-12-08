import type { Lek, Predvolba, Skupina } from './types'
import { davkaPro, leky, maDavku } from './data'
import { predvolbyPro, spocitej, type Vstup, type Vysledek } from './vypocet'
import { lekPolozky, type PolozkaBrasny } from './brasna'

export type FiltrTrenazeru = 'vse' | 'bolus' | 'perfuzor' | 'pediatrie'

export interface Uloha {
  klic: string
  vstup: Vstup
  vysledek: Vysledek
  predvolba: Predvolba | null
  /** Položka z Moje brašna, ze které příklad vychází (ampule a stříkačka dle studenta) */
  polozka: PolozkaBrasny | null
}

const rnd = (a: number, b: number) => Math.floor(Math.random() * (b - a + 1)) + a
const vyber = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]
const dveCifry = (x: number) => Number(x.toPrecision(2))

export function poolPro(filtr: FiltrTrenazeru): Lek[] {
  return leky.filter((l) => {
    if (filtr === 'bolus') return l.typ_podani === 'bolus' && (maDavku(l, 'dospely') || maDavku(l, 'dite'))
    if (filtr === 'perfuzor') return l.typ_podani === 'perfuzor' && (maDavku(l, 'dospely') || maDavku(l, 'dite'))
    if (filtr === 'pediatrie') return maDavku(l, 'dite')
    return maDavku(l, 'dospely') || maDavku(l, 'dite')
  })
}

/** Položky brašny, jejichž lék spadá do zvoleného okruhu */
export function poolBrasny(filtr: FiltrTrenazeru, polozky: PolozkaBrasny[]): PolozkaBrasny[] {
  const ids = new Set(poolPro(filtr).map((l) => l.id))
  return polozky.filter((p) => ids.has(p.lekId))
}

/** Předvolby použitelné bez znalosti věku (bez věkových pásem) a odpovídající hmotnosti */
function pouzitelnePredvolby(lek: Lek, skupina: Skupina, w: number): Predvolba[] {
  const zakl = davkaPro(lek, skupina).jednotka
  const vse = predvolbyPro(lek, skupina)
  const sHmotnosti = vse.filter((p) => p.hmotnost_od != null || p.hmotnost_do != null)
  if (sHmotnosti.length) return sHmotnosti.filter((p) => odpovidaHmotnosti(p, w))
  return vse.filter((p) => !p.jednotka || p.jednotka === zakl)
}

export function odpovidaHmotnosti(p: Predvolba, w: number) {
  if (p.hmotnost_od != null && w < p.hmotnost_od) return false
  if (p.hmotnost_do != null && w >= p.hmotnost_do) return false
  return true
}

const STRIKACKY = [2, 5, 10, 20, 50]

/**
 * Vygeneruje příklad. Pokud je předán neprázdný seznam položek brašny, vybírá jen z nich
 * a použije přesně uloženou ampuli, stříkačku, počet ampulí a nosný roztok.
 */
export function generujUlohu(filtr: FiltrTrenazeru, brasna?: PolozkaBrasny[]): Uloha {
  const zBrasny = brasna ? poolBrasny(filtr, brasna) : []
  const pool = poolPro(filtr)
  if (!pool.length) return generujUlohu('vse', brasna)
  for (let pokus = 0; pokus < 40; pokus++) {
    const polozka = zBrasny.length ? vyber(zBrasny) : null
    const lek = polozka ? lekPolozky(polozka) : vyber(pool)
    if (!lek) continue
    const lzeDite = maDavku(lek, 'dite')
    const lzeDosp = maDavku(lek, 'dospely')
    const skupina: Skupina =
      filtr === 'pediatrie' ? 'dite' : lzeDite && lzeDosp ? (Math.random() < 0.3 ? 'dite' : 'dospely') : lzeDite ? 'dite' : 'dospely'
    const w = skupina === 'dospely' ? rnd(48, 115) : rnd(4, 38)
    const rozsah = davkaPro(lek, skupina)
    const predvolby = pouzitelnePredvolby(lek, skupina, w)
    let davka: number
    let jednotka = rozsah.jednotka!
    let predvolba: Predvolba | null = null
    if (predvolby.length) {
      predvolba = vyber(predvolby)
      davka = predvolba.hodnota
      jednotka = predvolba.jednotka ?? jednotka
    } else if (rozsah.max == null || rozsah.max === rozsah.min) {
      davka = rozsah.min!
    } else {
      const k = rnd(0, 4)
      davka = dveCifry(rozsah.min! + ((rozsah.max - rozsah.min!) * k) / 4)
    }
    const vych = polozka
      ? { strikacka_ml: polozka.vypocet.strikacka_ml, pocet_ampuli: polozka.vypocet.pocet_ampuli, redit: polozka.vypocet.redit }
      : lek.vypocet.vychozi[skupina]
    const vstup: Vstup = {
      lek,
      skupina,
      hmotnost: w,
      davka,
      jednotkaDavky: jednotka,
      maxPredvolby: predvolba?.max,
      objem: lek.typ_podani === 'nebulizace' && !polozka ? lek.vypocet.nebulizace?.objem_do ?? vych.strikacka_ml : vych.strikacka_ml,
      pocetAmpuli: vych.pocet_ampuli,
      redit: vych.redit,
      redidlo: (polozka?.vypocet.redidlo && lek.vypocet.redidla.includes(polozka.vypocet.redidlo) ? polozka.vypocet.redidlo : null) ?? lek.vypocet.redidla[0] ?? null,
      doba: lek.vypocet.infuze?.[skupina].vychozi,
    }
    let vysledek = spocitej(vstup)
    // bolus: pokud připravené množství nestačí, přidej ampule (a případně větší stříkačku)
    if (!vysledek.chyba && lek.typ_podani === 'bolus' && (vysledek.podani.objemMl ?? 0) > vysledek.priprava.vCelkem + 0.005) {
      const n = Math.ceil(vysledek.davkaFinalni / lek.vypocet.mnozstvi_v_ampuli - 1e-9)
      const potrebnyObjem = n * lek.vypocet.objem_ampule_ml
      // s vybavením z brašny zůstává uložená stříkačka – přidat lze jen ampule, které se do ní vejdou
      const s = polozka ? (potrebnyObjem <= vstup.objem + 1e-9 ? vstup.objem : undefined) : STRIKACKY.find((x) => x >= potrebnyObjem && x >= vstup.objem)
      if (!s) continue
      vstup.pocetAmpuli = n
      vstup.objem = s
      vysledek = spocitej(vstup)
      if ((vysledek.podani.objemMl ?? 0) > vysledek.priprava.vCelkem + 0.005) continue
    }
    if (vysledek.chyba) continue
    return { klic: `${polozka?.id ?? lek.id}-${Date.now()}-${pokus}`, vstup, vysledek, predvolba, polozka }
  }
  // nouzově: bez brašny / všechny léky s výchozími hodnotami
  return zBrasny.length ? generujUlohu(filtr) : generujUlohu('vse')
}

/** Tolerance zaokrouhlení: pod 1 ml ±0,02; jinak ±0,1 nebo ±1 % (co je větší) */
export function tolerance(spravne: number) {
  if (Math.abs(spravne) < 1) return 0.02
  return Math.max(0.1, Math.abs(spravne) * 0.01)
}

export function jeSpravne(zadano: number | null, spravne: number | number[]) {
  if (zadano == null) return false
  const moznosti = Array.isArray(spravne) ? spravne : [spravne]
  return moznosti.some((s) => Math.abs(zadano - s) <= tolerance(s) + 1e-9)
}
