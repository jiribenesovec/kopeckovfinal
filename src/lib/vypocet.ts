import type { Lek, Mnozstvi, Skupina, TypPodani } from './types'
import { faktor, parseJednotku, prevod } from './jednotky'
import { fmtCislo, fmtObjem, fmtRychlost, ug } from './format'
import { davkaPro } from './data'

export interface Vstup {
  lek: Lek
  skupina: Skupina
  hmotnost: number
  /** Ordinovaná dávka (číslo) v jednotce `jednotkaDavky` */
  davka: number
  jednotkaDavky: string
  /** Specifické maximum předvolby (např. adenosin u dětí 1. dávka max. 6 mg) – v jednotce max. dávky */
  maxPredvolby?: number
  /** Objem stříkačky / vaku / nebulizátoru [ml] */
  objem: number
  pocetAmpuli: number
  redit: boolean
  redidlo: string | null
  /** Doba infuze [min] */
  doba?: number
}

export interface Krok {
  nazev: string
  vzorec?: string
  dosazeni: string
}

export interface Varovani {
  uroven: 'danger' | 'warning' | 'info'
  text: string
}

export interface Vysledek {
  typ: TypPodani
  chyba: string | null
  /** Jednotka množství léku v ampuli (mg, ug, g, mmol) */
  jednotka: string
  /** Vypočtená dávka před zastropováním (u perfuzoru hodinové množství) */
  davkaVypoctena: number
  /** Dávka k podání (po kontrole max./min.) v `jednotka` (u perfuzoru za hodinu) */
  davkaFinalni: number
  zastropovano: boolean
  navyseno: boolean
  max: Mnozstvi | null
  priprava: {
    pocetAmpuli: number
    vLeku: number
    vRedidla: number
    vCelkem: number
    redidlo: string | null
    mnozstvi: number
    koncentrace: number
    rozpusteni: { objem_ml: number; roztok: string } | null
    neredi: boolean
  }
  podani: {
    objemMl?: number
    rychlostMlH?: number
    kapkyMin?: number
    dobaMin?: number
    vydrzH?: number
  }
  /** Hodnoty pro vyhodnocení trenažéru */
  odpoved: { vLeku: number; vRedidla: number; cil: number; cilPopis: string; cilJednotka: string }
  kroky: Krok[]
  varovani: Varovani[]
}

const J = (j: string) => ug(j)
const n = (x: number) => fmtCislo(x)
const ml = (x: number) => `${fmtObjem(x)} ml`
const EPS = 1e-9

export function maxPro(lek: Lek, skupina: Skupina): Mnozstvi | null {
  return skupina === 'dospely' ? lek.vypocet.max_dospely : lek.vypocet.max_dite
}

export function predvolbyPro(lek: Lek, skupina: Skupina) {
  return (skupina === 'dospely' ? lek.vypocet.predvolby_dospely : lek.vypocet.predvolby_dite) ?? []
}

/** Koncentrace ve vhodnější jednotce pro čtení (mg/ml < 0,1 → navíc µg/ml) */
export function fmtKoncentrace(c: number, jednotka: string): string {
  const zaklad = `${n(c)} ${J(jednotka)}/ml`
  if (jednotka === 'mg' && c < 1) return `${zaklad} (${n(c * 1000)} µg/ml)`
  if (jednotka === 'g') return `${zaklad} (${n(c * 1000)} mg/ml)`
  return zaklad
}

export function spocitej(vstup: Vstup): Vysledek {
  const { lek, skupina, hmotnost: w, davka, jednotkaDavky, objem, pocetAmpuli: nAmp, redidlo } = vstup
  const v = lek.vypocet
  const U = v.jednotka_mnozstvi
  const cA = v.koncentrace_ampule
  const vA = v.objem_ampule_ml
  const mA = v.mnozstvi_v_ampuli
  const typ = lek.typ_podani
  const kroky: Krok[] = []
  const varovani: Varovani[] = []
  const pj = parseJednotku(jednotkaDavky)
  const neredi = v.redeni === 'neredit'
  const redit = v.redeni === 'redit' ? true : neredi ? false : vstup.redit
  let max = maxPro(lek, skupina)
  if (max && vstup.maxPredvolby != null) {
    max = { hodnota: Math.min(max.hodnota, vstup.maxPredvolby), jednotka: max.jednotka }
  }
  const rozsah = davkaPro(lek, skupina)

  // Upozornění k ředidlu a ředění
  if (v.redidlo_vyhradne && v.varovani_redidlo) varovani.push({ uroven: 'danger', text: v.varovani_redidlo })
  else if (v.varovani_redidlo) varovani.push({ uroven: 'info', text: v.varovani_redidlo })
  if (neredi && v.duvod_neredeni)
    varovani.push({ uroven: /NEŘED|VŽDY|NIKDY/.test(v.duvod_neredeni) ? 'danger' : 'info', text: ug(v.duvod_neredeni) })

  if (rozsah.jednotka === jednotkaDavky && rozsah.min != null) {
    const mx = rozsah.max ?? rozsah.min
    if (davka < rozsah.min - EPS || davka > mx + EPS) {
      varovani.push({
        uroven: 'warning',
        text: `Zadaná dávka ${n(davka)} ${J(jednotkaDavky)} je mimo rozmezí z podkladů (${n(rozsah.min)}${mx !== rozsah.min ? `–${n(mx)}` : ''} ${J(jednotkaDavky)}).`,
      })
    }
  }

  const prazdny = (chyba: string): Vysledek => ({
    typ,
    chyba,
    jednotka: U,
    davkaVypoctena: 0,
    davkaFinalni: 0,
    zastropovano: false,
    navyseno: false,
    max,
    priprava: { pocetAmpuli: nAmp, vLeku: 0, vRedidla: 0, vCelkem: 0, redidlo, mnozstvi: 0, koncentrace: 0, rozpusteni: v.rozpusteni, neredi },
    podani: {},
    odpoved: { vLeku: 0, vRedidla: 0, cil: 0, cilPopis: '', cilJednotka: '' },
    kroky,
    varovani,
  })

  if (!(w > 0)) return prazdny('Zadejte hmotnost pacienta.')
  if (!(davka > 0)) return prazdny('Zadejte dávku.')
  if (!(objem > 0)) return prazdny('Zvolte objem stříkačky.')

  if (v.rozpusteni) {
    kroky.push({
      nazev: 'Rozpuštění prášku',
      vzorec: 'c = množství v balení / objem rozpouštědla',
      dosazeni: `${n(mA)} ${J(U)} / ${ml(v.rozpusteni.objem_ml)} ${v.rozpusteni.roztok} = ${fmtKoncentrace(cA, U)}`,
    })
  }

  // ---------- PERFUZOR ----------
  if (typ === 'perfuzor') {
    let d = davka
    let zastropovano = false
    if (max) {
      const pm = parseJednotku(max.jednotka)
      if (pm.naKg === pj.naKg && pm.cas === pj.cas) {
        const maxVDavce = prevod(max.hodnota, pm.mnozstvi, pj.mnozstvi)
        if (d > maxVDavce + EPS) {
          varovani.unshift({
            uroven: 'danger',
            text: `Dávka ${n(d)} ${J(jednotkaDavky)} překračuje maximum ${n(max.hodnota)} ${J(max.jednotka)} – výpočet zastropován na maximum.`,
          })
          kroky.push({ nazev: 'Kontrola maximální dávky', dosazeni: `${n(d)} > ${n(maxVDavce)} ${J(jednotkaDavky)} → použito ${n(maxVDavce)} ${J(jednotkaDavky)}` })
          d = maxVDavce
          zastropovano = true
        }
      }
    } else {
      varovani.push({ uroven: 'info', text: `Max. dávka: ${ug(lek.max_jednotliva_davka)}` })
    }

    const prep = pripravaStrikacky()
    if (prep.chyba) return prazdny(prep.chyba)
    const { vLeku, vRedidla, vCelkem, mnozstvi, c } = prep
    // hodinové množství v jednotce dávky
    const zaHodinu = d * (pj.naKg ? w : 1) * (pj.cas === 'min' ? 60 : 1)
    const f = faktor(U, pj.mnozstvi)
    const cD = c * f
    if (f !== 1) {
      kroky.push({
        nazev: `Převod koncentrace na ${J(pj.mnozstvi)}/ml`,
        vzorec: `1 ${J(U)} = ${n(f)} ${J(pj.mnozstvi)}`,
        dosazeni: `${n(c)} ${J(U)}/ml × ${n(f)} = ${n(cD)} ${J(pj.mnozstvi)}/ml`,
      })
    }
    const rychlost = zaHodinu / cD
    const citatel = [`${n(d)} ${J(jednotkaDavky)}`, pj.naKg ? `${n(w)} kg` : null, pj.cas === 'min' ? '60' : null].filter(Boolean).join(' × ')
    kroky.push({
      nazev: 'Rychlost lineárního dávkovače',
      vzorec:
        pj.cas === 'min'
          ? `Rychlost [ml/h] = (dávka [${J(jednotkaDavky)}]${pj.naKg ? ' × hmotnost [kg]' : ''} × 60) / c [${J(pj.mnozstvi)}/ml]`
          : `Rychlost [ml/h] = dávka [${J(jednotkaDavky)}]${pj.naKg ? ' × hmotnost [kg]' : ''} / c [${J(pj.mnozstvi)}/ml]`,
      dosazeni: `(${citatel}) / ${n(cD)} ${J(pj.mnozstvi)}/ml = ${fmtRychlost(rychlost)} ml/h`,
    })
    const vydrz = vCelkem / rychlost
    kroky.push({ nazev: 'Výdrž stříkačky', vzorec: 'čas [h] = objem stříkačky / rychlost', dosazeni: `${ml(vCelkem)} / ${fmtRychlost(rychlost)} ml/h ≈ ${n(vydrz, 1)} h` })
    const davkaVypoctena = davka * (pj.naKg ? w : 1) * (pj.cas === 'min' ? 60 : 1)
    return {
      typ,
      chyba: null,
      jednotka: pj.mnozstvi,
      davkaVypoctena,
      davkaFinalni: zaHodinu,
      zastropovano,
      navyseno: false,
      max,
      priprava: { pocetAmpuli: nAmp, vLeku, vRedidla, vCelkem, redidlo: vRedidla > 0 ? redidlo : null, mnozstvi, koncentrace: c, rozpusteni: v.rozpusteni, neredi: !redit },
      podani: { rychlostMlH: rychlost, vydrzH: vydrz },
      odpoved: { vLeku, vRedidla, cil: rychlost, cilPopis: 'Rychlost dávkovače', cilJednotka: 'ml/h' },
      kroky,
      varovani,
    }
  }

  // ---------- CELKOVÁ DÁVKA (bolus, infuze, nebulizace) ----------
  const celkemVJedn = davka * (pj.naKg ? w : 1)
  if (pj.naKg) {
    kroky.push({
      nazev: 'Celková dávka dle hmotnosti',
      vzorec: 'Dávka = hmotnost [kg] × dávka na kg',
      dosazeni: `${n(w)} kg × ${n(davka)} ${J(jednotkaDavky)} = ${n(celkemVJedn)} ${J(pj.mnozstvi)}`,
    })
  }
  let D = prevod(celkemVJedn, pj.mnozstvi, U)
  if (pj.mnozstvi !== U) {
    kroky.push({
      nazev: 'Převod jednotek',
      vzorec: `1 ${J(pj.mnozstvi)} = ${n(faktor(pj.mnozstvi, U))} ${J(U)}`,
      dosazeni: `${n(celkemVJedn)} ${J(pj.mnozstvi)} = ${n(D)} ${J(U)}`,
    })
  }
  const davkaVypoctena = D
  let zastropovano = false
  let navyseno = false
  if (max) {
    const maxU = prevod(max.hodnota, parseJednotku(max.jednotka).mnozstvi, U)
    if (D > maxU + EPS) {
      varovani.unshift({
        uroven: 'danger',
        text: `Vypočtená dávka ${n(D)} ${J(U)} překračuje max. jednotlivou dávku ${n(maxU)} ${J(U)} – automaticky zastropováno.`,
      })
      kroky.push({ nazev: 'Kontrola max. jednotlivé dávky', vzorec: `max. ${ug(lek.max_jednotliva_davka)}`, dosazeni: `${n(D)} ${J(U)} > ${n(maxU)} ${J(U)} → podat ${n(maxU)} ${J(U)}` })
      D = maxU
      zastropovano = true
    } else {
      kroky.push({ nazev: 'Kontrola max. jednotlivé dávky', vzorec: `max. ${ug(lek.max_jednotliva_davka)}`, dosazeni: `${n(D)} ${J(U)} ≤ ${n(maxU)} ${J(U)} → v pořádku` })
    }
  } else {
    varovani.push({ uroven: 'info', text: `Max. jednotlivá dávka: ${ug(lek.max_jednotliva_davka) || 'neuvedeno v podkladech'}` })
  }
  if (skupina === 'dite' && v.min_dite) {
    const minU = prevod(v.min_dite.hodnota, parseJednotku(v.min_dite.jednotka).mnozstvi, U)
    if (D < minU - EPS) {
      varovani.unshift({ uroven: 'danger', text: `Vypočtená dávka ${n(D)} ${J(U)} je pod minimální jednotlivou dávkou ${n(minU)} ${J(U)} – navýšeno na minimum.` })
      kroky.push({ nazev: 'Kontrola min. jednotlivé dávky', dosazeni: `${n(D)} ${J(U)} < ${n(minU)} ${J(U)} → podat ${n(minU)} ${J(U)}` })
      D = minU
      navyseno = true
    }
  }

  const zaklad = { typ, chyba: null, jednotka: U, davkaVypoctena, davkaFinalni: D, zastropovano, navyseno, max }

  // ---------- BOLUS ----------
  if (typ === 'bolus') {
    const prep = pripravaStrikacky()
    if (prep.chyba) return prazdny(prep.chyba)
    const { vLeku, vRedidla, vCelkem, mnozstvi, c } = prep
    const vPodani = D / c
    kroky.push({
      nazev: 'Objem bolusu k podání',
      vzorec: `V_podání [ml] = dávka [${J(U)}] / c_stříkačka [${J(U)}/ml]`,
      dosazeni: `${n(D)} ${J(U)} / ${n(c)} ${J(U)}/ml = ${ml(vPodani)}`,
    })
    if (vPodani > vCelkem + 0.005) {
      const potreba = Math.ceil(D / mA - EPS)
      varovani.unshift({
        uroven: 'danger',
        text: `Připravené množství (${n(mnozstvi)} ${J(U)} = ${ml(vCelkem)}) na dávku nestačí. Potřeba alespoň ${potreba} amp. nebo větší stříkačka / další stříkačka.`,
      })
    }
    if (vPodani < 0.1) varovani.push({ uroven: 'warning', text: 'Objem pod 0,1 ml se špatně odměřuje – zkontrolujte ředění a velikost stříkačky.' })
    return {
      ...zaklad,
      priprava: { pocetAmpuli: nAmp, vLeku, vRedidla, vCelkem, redidlo: vRedidla > 0 ? redidlo : null, mnozstvi, koncentrace: c, rozpusteni: v.rozpusteni, neredi: !redit },
      podani: { objemMl: vPodani },
      odpoved: { vLeku, vRedidla, cil: vPodani, cilPopis: 'Objem k podání', cilJednotka: 'ml' },
      kroky,
      varovani,
    }
  }

  // ---------- INFUZE / NEBULIZACE: odměřená dávka do nosného roztoku ----------
  const T = vstup.doba ?? 0
  if (typ === 'infuze' && !(T > 0)) return prazdny('Zadejte dobu podání infuze.')

  if (typ === 'infuze' && neredi) {
    // hotový infuzní roztok (např. paracetamol 10 mg/ml) – podá se jen odpovídající objem
    const vPodani = D / cA
    kroky.push({ nazev: 'Objem infuze k podání', vzorec: `V [ml] = dávka [${J(U)}] / c [${J(U)}/ml]`, dosazeni: `${n(D)} ${J(U)} / ${n(cA)} ${J(U)}/ml = ${ml(vPodani)}` })
    const rychlost = (vPodani / T) * 60
    const kapky = (vPodani * 20) / T
    kroky.push({ nazev: 'Rychlost infuze', vzorec: 'Rychlost [ml/h] = objem [ml] / čas [min] × 60', dosazeni: `${ml(vPodani)} / ${n(T)} min × 60 = ${fmtRychlost(rychlost)} ml/h` })
    kroky.push({ nazev: 'Kapková infuze (20 kapek = 1 ml)', vzorec: 'Kapky/min = (objem [ml] × 20) / čas [min]', dosazeni: `(${ml(vPodani)} × 20) / ${n(T)} min = ${n(kapky, 0)} kapek/min` })
    if (vPodani > vA * nAmp + 0.005) varovani.unshift({ uroven: 'danger', text: `Objem ${ml(vPodani)} přesahuje balení (${ml(vA * nAmp)}).` })
    return {
      ...zaklad,
      priprava: { pocetAmpuli: Math.ceil(vPodani / vA - EPS), vLeku: vPodani, vRedidla: 0, vCelkem: vPodani, redidlo: null, mnozstvi: D, koncentrace: cA, rozpusteni: v.rozpusteni, neredi: true },
      podani: { objemMl: vPodani, rychlostMlH: rychlost, kapkyMin: kapky, dobaMin: T },
      odpoved: { vLeku: vPodani, vRedidla: 0, cil: rychlost, cilPopis: 'Rychlost infuze', cilJednotka: 'ml/h' },
      kroky,
      varovani,
    }
  }

  const vLeku = D / cA
  const ampule = Math.ceil(vLeku / vA - EPS)
  kroky.push({
    nazev: 'Objem léku z ampule',
    vzorec: `V_léku [ml] = dávka [${J(U)}] / c_ampule [${J(U)}/ml]`,
    dosazeni: `${n(D)} ${J(U)} / ${n(cA)} ${J(U)}/ml = ${ml(vLeku)} (otevřít ${ampule} amp. po ${ml(vA)})`,
  })
  if (typ === 'nebulizace') {
    const vRedidla = Math.max(0, objem - vLeku)
    const vCelkem = vLeku + vRedidla
    kroky.push({ nazev: 'Doplnění nebulizátoru', vzorec: 'V_FR [ml] = celkový objem − V_léku', dosazeni: `${ml(objem)} − ${ml(vLeku)} = ${ml(vRedidla)}` })
    const c = D / vCelkem
    kroky.push({ nazev: 'Koncentrace v nebulizátoru', vzorec: 'c = dávka / celkový objem', dosazeni: `${n(D)} ${J(U)} / ${ml(vCelkem)} = ${fmtKoncentrace(c, U)}` })
    if (v.nebulizace) varovani.push({ uroven: 'info', text: `Inhalovat celý objem, pohon ${v.nebulizace.kyslik}.` })
    return {
      ...zaklad,
      priprava: { pocetAmpuli: ampule, vLeku, vRedidla, vCelkem, redidlo: vRedidla > 0 ? redidlo : null, mnozstvi: D, koncentrace: c, rozpusteni: null, neredi: false },
      podani: { objemMl: vCelkem },
      odpoved: { vLeku, vRedidla, cil: vCelkem, cilPopis: 'Celkový objem v nebulizátoru', cilJednotka: 'ml' },
      kroky,
      varovani,
    }
  }

  // infuze s ředěním: celá dávka do nosného roztoku, podá se celý objem
  if (vLeku > objem + EPS) return prazdny(`Objem léku (${ml(vLeku)}) je větší než zvolený objem infuze (${ml(objem)}).`)
  const vRedidla = objem - vLeku
  kroky.push({ nazev: 'Objem nosného roztoku', vzorec: 'V_ředidla [ml] = V_celkem [ml] − V_léku [ml]', dosazeni: `${ml(objem)} − ${ml(vLeku)} = ${ml(vRedidla)}` })
  const c = D / objem
  kroky.push({ nazev: 'Výsledná koncentrace infuze', vzorec: 'c = dávka / V_celkem', dosazeni: `${n(D)} ${J(U)} / ${ml(objem)} = ${fmtKoncentrace(c, U)}` })
  const rychlost = (objem / T) * 60
  const kapky = (objem * 20) / T
  kroky.push({ nazev: 'Rychlost infuze', vzorec: 'Rychlost [ml/h] = objem [ml] / čas [min] × 60', dosazeni: `${ml(objem)} / ${n(T)} min × 60 = ${fmtRychlost(rychlost)} ml/h` })
  kroky.push({ nazev: 'Kapková infuze (20 kapek = 1 ml)', vzorec: 'Kapky/min = (objem [ml] × 20) / čas [min]', dosazeni: `(${ml(objem)} × 20) / ${n(T)} min = ${n(kapky, 0)} kapek/min` })
  return {
    ...zaklad,
    priprava: { pocetAmpuli: ampule, vLeku, vRedidla, vCelkem: objem, redidlo, mnozstvi: D, koncentrace: c, rozpusteni: v.rozpusteni, neredi: false },
    podani: { objemMl: objem, rychlostMlH: rychlost, kapkyMin: kapky, dobaMin: T },
    odpoved: { vLeku, vRedidla, cil: rychlost, cilPopis: 'Rychlost infuze', cilJednotka: 'ml/h' },
    kroky,
    varovani,
  }

  /** Příprava stříkačky z ampulí (bolus, perfuzor) dle vzorců 3–5 z podkladů */
  function pripravaStrikacky():
    | { chyba: string }
    | { chyba: null; vLeku: number; vRedidla: number; vCelkem: number; mnozstvi: number; c: number } {
    if (!(nAmp > 0)) return { chyba: 'Zadejte počet ampulí.' }
    const vZAmpuli = nAmp * vA
    if (redit) {
      kroky.push({
        nazev: 'Objem léku z ampule',
        vzorec: 'V_léku [ml] = počet ampulí × objem ampule [ml]',
        dosazeni: `${n(nAmp)} × ${ml(vA)} = ${ml(vZAmpuli)}`,
      })
      if (vZAmpuli > objem + EPS) return { chyba: `Objem léku (${ml(vZAmpuli)}) se nevejde do stříkačky ${ml(objem)}. Zvolte větší stříkačku nebo méně ampulí.` }
      const mnozstvi = nAmp * mA
      const vRedidla = objem - vZAmpuli
      kroky.push({ nazev: 'Objem nosného roztoku', vzorec: 'V_ředidla [ml] = V_stříkačky [ml] − V_léku [ml]', dosazeni: `${ml(objem)} − ${ml(vZAmpuli)} = ${ml(vRedidla)} ${redidlo ?? ''}`.trim() })
      const c = mnozstvi / objem
      kroky.push({
        nazev: 'Výsledná koncentrace ve stříkačce',
        vzorec: `c [${J(U)}/ml] = množství léku [${J(U)}] / V_stříkačky [ml]`,
        dosazeni: `(${n(nAmp)} × ${n(mA)} ${J(U)}) / ${ml(objem)} = ${n(mnozstvi)} ${J(U)} / ${ml(objem)} = ${fmtKoncentrace(c, U)}`,
      })
      return { chyba: null, vLeku: vZAmpuli, vRedidla, vCelkem: objem, mnozstvi, c }
    }
    const vCelkem = Math.min(vZAmpuli, objem)
    kroky.push({
      nazev: 'Objem léku z ampule (neředěně)',
      vzorec: 'V_léku [ml] = počet ampulí × objem ampule [ml]',
      dosazeni:
        vZAmpuli > objem + EPS
          ? `${n(nAmp)} × ${ml(vA)} = ${ml(vZAmpuli)} → do stříkačky ${ml(objem)} se vejde jen ${ml(vCelkem)}`
          : `${n(nAmp)} × ${ml(vA)} = ${ml(vZAmpuli)}`,
    })
    const mnozstvi = vCelkem * cA
    kroky.push({ nazev: 'Koncentrace ve stříkačce', vzorec: 'neředí se → c_stříkačka = c_ampule', dosazeni: `${fmtKoncentrace(cA, U)} (ve stříkačce ${n(mnozstvi)} ${J(U)})` })
    return { chyba: null, vLeku: vCelkem, vRedidla: 0, vCelkem, mnozstvi, c: cA }
  }
}
