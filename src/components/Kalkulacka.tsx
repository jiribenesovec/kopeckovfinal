import { useCallback, useMemo, useState } from 'react'
import { ArrowDown, Baby, BookOpen, Briefcase, Check, ChevronDown, RotateCcw, Star, User } from 'lucide-react'
import { davkaPro, maDavku, najdiLek, skupinyLeku } from '../lib/data'
import type { Lek, Predvolba, Skupina } from '../lib/types'
import { fmtCislo, fmtObjem, fmtRychlost, parseCislo, ug, zaokrouhli } from '../lib/format'
import { predvolbyPro, spocitej } from '../lib/vypocet'
import { odpovidaHmotnosti } from '../lib/trenazer'
import { Callout, Chip, CollapsibleCard, Dialog, Label, Neuvedeno, RedidloBadge, Segmented, Stepper, VlastniAmpuleStitek, cx } from './ui'
import { jeVlastniAmpule, popisAmpule, pridejPolozku, sKonfiguraci, type PolozkaBrasny } from '../lib/brasna'
import { TypBadge, VyberLeku } from './VyberLeku'
import { PodaniKarta, PostupVypoctu, PripravaKarta, VarovaniSeznam } from './Vysledky'
import { PodkladyKarta } from './PodkladyKarta'

interface Nastaveni {
  davka: string
  jednotka: string
  predvolba: number | null
  objem: number
  pocet: number
  redit: boolean
  redidlo: string | null
  doba: string
  /** Množství účinné látky v 1 ampuli (v jednotce léku) */
  mnozstviAmp: string
  /** Objem 1 ampule [ml] */
  objemAmp: string
}

const txt = (x: number) => String(x).replace('.', ',')

const VAHA_VYCHOZI: Record<Skupina, number> = { dospely: 80, dite: 20 }

function popisRedidla(r: string): string {
  if (/G\s?5/i.test(r)) return '5% glukóza'
  if (/FR/i.test(r)) return '0,9% NaCl'
  return ''
}

function vychoziPredvolba(predvolby: Predvolba[], w: number): number | null {
  if (!predvolby.length) return null
  const podminene = predvolby.findIndex((p) => (p.hmotnost_od != null || p.hmotnost_do != null) && odpovidaHmotnosti(p, w))
  return podminene >= 0 ? podminene : 0
}

function vychozi(lek: Lek, sk: Skupina, w: number): Nastaveni {
  const vy = lek.vypocet.vychozi[sk]
  const rozsah = davkaPro(lek, sk)
  const pv = predvolbyPro(lek, sk)
  const idx = vychoziPredvolba(pv, w)
  const p = idx != null ? pv[idx] : null
  return {
    davka: p ? String(p.hodnota) : rozsah.min != null ? String(rozsah.min) : '',
    jednotka: p?.jednotka ?? rozsah.jednotka ?? '',
    predvolba: idx,
    objem: lek.typ_podani === 'nebulizace' ? lek.vypocet.nebulizace?.objem_do ?? vy.strikacka_ml : vy.strikacka_ml,
    pocet: vy.pocet_ampuli,
    redit: vy.redit,
    redidlo: lek.vypocet.redidla[0] ?? null,
    doba: lek.vypocet.infuze ? String(lek.vypocet.infuze[sk].vychozi) : '',
    mnozstviAmp: txt(lek.vypocet.mnozstvi_v_ampuli),
    objemAmp: txt(lek.vypocet.objem_ampule_ml),
  }
}

/** Výchozí nastavení s přípravou převzatou z uložené položky brašny */
function zPolozky(lek: Lek, sk: Skupina, w: number, p: PolozkaBrasny): Nastaveni {
  const v = p.vypocet
  return {
    ...vychozi(lek, sk, w),
    objem: v.strikacka_ml,
    pocet: v.pocet_ampuli,
    redit: v.redit,
    redidlo: v.redidlo && lek.vypocet.redidla.includes(v.redidlo) ? v.redidlo : lek.vypocet.redidla[0] ?? null,
    mnozstviAmp: txt(v.mnozstvi_v_ampuli),
    objemAmp: txt(v.objem_ampule_ml),
  }
}

function krokObjemu(v: number, dir: 1 | -1) {
  const k = v < 1 || (dir < 0 && v <= 1) ? 0.1 : v < 10 || (dir < 0 && v <= 10) ? 0.5 : 5
  return Math.max(0.1, zaokrouhli(v + dir * k, 2))
}

function krokDavky(v: number) {
  const a = Math.abs(v)
  return a < 0.1 ? 0.01 : a < 1 ? 0.05 : a < 10 ? 0.5 : a < 100 ? 5 : a < 1000 ? 50 : 250
}

function dalsiAmpule(v: number, dir: 1 | -1) {
  if (dir > 0) return v < 1 ? zaokrouhli(v + 0.1, 1) : v + 1
  return v <= 1 ? Math.max(0.1, zaokrouhli(v - 0.1, 1)) : v - 1
}

function nastavHash(id: string, predvolba?: string) {
  history.replaceState(null, '', `#/kalkulacka?lek=${id}${predvolba ? `&brasna=${encodeURIComponent(predvolba)}` : ''}`)
}

export function Kalkulacka({ pocatecniLek, polozka }: { pocatecniLek?: string | null; polozka?: PolozkaBrasny | null }) {
  const startId = polozka && najdiLek(polozka.lekId) ? polozka.lekId : najdiLek(pocatecniLek) ? pocatecniLek! : null
  const [lekId, setLekId] = useState<string | null>(startId)
  const lek = najdiLek(lekId)
  const [skupina, setSkupina] = useState<Skupina>('dospely')
  const [hmotnost, setHmotnost] = useState('80')
  const [aktivni, setAktivni] = useState<PolozkaBrasny | null>(polozka && lek && polozka.lekId === lek.id ? polozka : null)
  const [n, setN] = useState<Nastaveni | null>(() => (lek ? (aktivni ? zPolozky(lek, 'dospely', 80, aktivni) : vychozi(lek, 'dospely', 80)) : null))
  const [ukladani, setUkladani] = useState(false)
  const [stitek, setStitek] = useState('')
  const [ulozeno, setUlozeno] = useState<string | null>(null)

  const w = parseCislo(hmotnost) ?? 0

  function zvolLek(id: string) {
    const l = najdiLek(id)!
    setLekId(id)
    setAktivni(null)
    setN(vychozi(l, skupina, w || VAHA_VYCHOZI[skupina]))
    nastavHash(id)
  }

  function zvolSkupinu(sk: Skupina) {
    setSkupina(sk)
    const nw = VAHA_VYCHOZI[sk]
    setHmotnost(String(nw))
    if (!lek) return
    if (aktivni) setN(zPolozky(lek, sk, nw, aktivni))
    // vybavení (ampule) se změnou pacienta nemění
    else setN({ ...vychozi(lek, sk, nw), ...(n ? { mnozstviAmp: n.mnozstviAmp, objemAmp: n.objemAmp } : {}) })
  }

  function zmenHmotnost(s: string) {
    setHmotnost(s)
    const nw = parseCislo(s)
    if (!lek || !n || nw == null) return
    const pv = predvolbyPro(lek, skupina)
    const aktualni = n.predvolba != null ? pv[n.predvolba] : null
    if (aktualni && (aktualni.hmotnost_od != null || aktualni.hmotnost_do != null) && !odpovidaHmotnosti(aktualni, nw)) {
      const idx = pv.findIndex((p) => (p.hmotnost_od != null || p.hmotnost_do != null) && odpovidaHmotnosti(p, nw))
      if (idx >= 0) setN({ ...n, predvolba: idx, davka: String(pv[idx].hodnota), jednotka: pv[idx].jednotka ?? davkaPro(lek, skupina).jednotka ?? '' })
    }
  }

  const upd = (patch: Partial<Nastaveni>) => n && setN({ ...n, ...patch })

  const maDav = lek ? maDavku(lek, skupina) : false
  const predvolby = lek ? predvolbyPro(lek, skupina) : []
  const rozsah = lek ? davkaPro(lek, skupina) : null

  const mAmp = n ? parseCislo(n.mnozstviAmp) : null
  const vAmp = n ? parseCislo(n.objemAmp) : null
  const ampuleOk = mAmp != null && mAmp > 0 && vAmp != null && vAmp > 0
  const vlastni = !!lek && ampuleOk && jeVlastniAmpule(lek, { mnozstvi_v_ampuli: mAmp, objem_ampule_ml: vAmp })
  /** Lék s ampulí upravenou dle uživatele – vstupuje do beze změny zachovaného výpočtu */
  const lekK = useMemo(
    () => (lek && ampuleOk ? sKonfiguraci(lek, { mnozstvi_v_ampuli: mAmp!, objem_ampule_ml: vAmp! }) : lek),
    [lek, ampuleOk, mAmp, vAmp],
  )

  const vysledek = useMemo(() => {
    if (!lekK || !n || !maDav || !ampuleOk) return null
    const pv = n.predvolba != null ? predvolby[n.predvolba] : undefined
    return spocitej({
      lek: lekK,
      skupina,
      hmotnost: w,
      davka: parseCislo(n.davka) ?? 0,
      jednotkaDavky: n.jednotka,
      maxPredvolby: pv && parseCislo(n.davka) === pv.hodnota ? pv.max : undefined,
      objem: n.objem,
      pocetAmpuli: n.pocet,
      redit: n.redit,
      redidlo: n.redidlo,
      doba: parseCislo(n.doba) ?? undefined,
    })
  }, [lekK, n, skupina, w, maDav, predvolby, ampuleOk])

  const skupinaLeku = lek ? skupinyLeku.find((s) => s.nazev === lek.skupina) : null

  const volbyObjemu = (() => {
    if (!lek || !n) return []
    const vy = lek.vypocet.vychozi[skupina].strikacka_ml
    let zakl: number[]
    if (lek.typ_podani === 'nebulizace') zakl = [lek.vypocet.nebulizace!.objem_od, lek.vypocet.nebulizace!.objem_do]
    else if (lek.typ_podani === 'infuze') zakl = [50, 100, 250, 500]
    else zakl = [2, 5, 10, 20, 50]
    return [...new Set([...zakl, vy, n.objem])].sort((a, b) => a - b).map((v) => ({ value: v, label: `${v} ml`, sub: v === vy ? 'podklady' : undefined }))
  })()

  function otevriUlozeni() {
    if (!lek || !n) return
    setStitek(aktivni ? `${aktivni.stitek} (kopie)` : vlastni ? `${lek.lek} – ${ug(popisAmpule({ mnozstvi_v_ampuli: mAmp!, objem_ampule_ml: vAmp! }, lek.vypocet.jednotka_mnozstvi))}` : `${lek.lek} – standardní sada`)
    setUkladani(true)
  }

  function ulozDoBrasny() {
    if (!lek || !n || !ampuleOk) return
    const p = pridejPolozku(lek.id, stitek, {
      mnozstvi_v_ampuli: mAmp!,
      objem_ampule_ml: vAmp!,
      jednotka_mnozstvi: lek.vypocet.jednotka_mnozstvi,
      strikacka_ml: n.objem,
      pocet_ampuli: n.pocet,
      redidlo: n.redidlo,
      redit: n.redit,
    })
    setAktivni(p)
    nastavHash(lek.id, p.id)
    setUkladani(false)
    setUlozeno(p.stitek)
    setTimeout(() => setUlozeno(null), 3000)
  }

  const zavriDialog = useCallback(() => setUkladani(false), [])

  const hlavniVysledek =
    vysledek && !vysledek.chyba
      ? vysledek.typ === 'bolus' || vysledek.typ === 'nebulizace'
        ? `${fmtObjem(vysledek.podani.objemMl!)} ml`
        : `${fmtRychlost(vysledek.podani.rychlostMlH!)} ml/h`
      : null

  const souhrnPripravy = (() => {
    if (!lek || !n) return undefined
    const neredi = lek.vypocet.redeni === 'neredit' || (lek.vypocet.redeni === 'volitelne' && !n.redit)
    const casti: string[] = []
    if (!(lek.typ_podani === 'infuze' && lek.vypocet.redeni === 'neredit')) casti.push(`${n.objem} ml`)
    if (lek.typ_podani === 'bolus' || lek.typ_podani === 'perfuzor') casti.push(`${fmtCislo(n.pocet)} amp.`)
    if (neredi) casti.push('neředí se')
    else if (n.redidlo) casti.push(n.redidlo)
    if (lek.typ_podani === 'infuze' && n.doba) casti.push(`${n.doba} min`)
    return casti.join(' · ')
  })()

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start lg:gap-6">
      <div className="space-y-4">
        {aktivni && lek && (
          <div className="flex items-center gap-3 rounded-xl border-2 border-hivis bg-surface px-3.5 py-2.5 text-sm">
            <Briefcase size={18} className="shrink-0 text-hivis" />
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-muted">Načteno z Moje brašna</span>
              <span className="block truncate font-semibold">{aktivni.stitek}</span>
            </span>
            <button type="button" onClick={() => { setAktivni(null); setN(vychozi(lek, skupina, w || VAHA_VYCHOZI[skupina])); nastavHash(lek.id) }} className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:bg-surface-2 hover:text-ink">
              Výchozí nastavení
            </button>
          </div>
        )}

        <CollapsibleCard kicker="Lék" title="Výběr léku a indikace" summary={lek?.lek} defaultOpen>
          <VyberLeku lek={lek} onChange={zvolLek} />
          {lek && skupinaLeku && (
            <div className="mt-4">
              <Label hint={`${skupinaLeku.indikace.length} ${skupinaLeku.indikace.length === 1 ? 'položka' : 'položky'} v podkladech`}>Indikace</Label>
              <div className="space-y-2">
                {skupinaLeku.indikace.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => l.id !== lek.id && zvolLek(l.id)}
                    aria-pressed={l.id === lek.id}
                    className={cx(
                      'flex w-full items-start gap-3 rounded-xl border-2 px-3.5 py-3 text-left transition-colors',
                      l.id === lek.id ? 'border-brand bg-brand/8' : 'border-line hover:border-brand/60',
                    )}
                  >
                    <span className={cx('mt-1 size-4 shrink-0 rounded-full border-2', l.id === lek.id ? 'border-brand bg-brand' : 'border-line')} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold leading-snug">{l.indikace}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                        <TypBadge typ={l.typ_podani} /> {ug(l.cesta_podani)}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </CollapsibleCard>

        {lek && n && (
          <>
            <CollapsibleCard
              kicker="Pacient"
              title="Věková skupina a hmotnost"
              summary={`${skupina === 'dospely' ? 'Dospělý' : 'Dítě'} · ${w > 0 ? `${fmtCislo(w)} kg` : '–'}`}
              defaultOpen
            >
              <Segmented
                size="lg"
                ariaLabel="Věková skupina"
                value={skupina}
                onChange={zvolSkupinu}
                options={[
                  { value: 'dospely', label: <span className="inline-flex items-center gap-2"><User size={18} /> Dospělý</span> },
                  { value: 'dite', label: <span className="inline-flex items-center gap-2"><Baby size={18} /> Dítě</span> },
                ]}
              />
              <div className="mt-4">
                <Label htmlFor="hmotnost" hint={!(w > 0) ? <span className="text-danger">zadejte hmotnost</span> : undefined}>
                  Hmotnost pacienta
                </Label>
                <Stepper
                  id="hmotnost"
                  value={hmotnost}
                  onChange={zmenHmotnost}
                  onStep={(d) => zmenHmotnost(String(Math.max(0.5, zaokrouhli((w || 0) + d * (w < 10 ? 0.5 : 1), 1))))}
                  unit="kg"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(skupina === 'dospely' ? [50, 60, 70, 80, 90, 100, 120] : [3, 5, 10, 15, 20, 30, 40]).map((v) => (
                    <Chip key={v} active={w === v} onClick={() => zmenHmotnost(String(v))} className="min-w-12">
                      {v}
                    </Chip>
                  ))}
                </div>
              </div>
            </CollapsibleCard>

            <CollapsibleCard
              kicker="Dávka"
              title={skupina === 'dospely' ? 'Dávka – dospělý' : 'Dávka – dítě'}
              summary={maDav && n.davka ? `${n.davka.replace('.', ',')} ${ug(n.jednotka)}` : 'neuvedeno'}
              defaultOpen
            >
              <p className="mb-3 rounded-lg bg-surface-2 px-3 py-2 text-sm">
                <span className="font-semibold">Podklady: </span>
                {ug(rozsah?.text) || <Neuvedeno />}
              </p>
              {!maDav ? (
                <Callout uroven="warning">
                  {skupina === 'dite' ? 'Dětská' : 'Dávka pro dospělé'} dávka: <strong>neuvedeno v podkladech</strong>. Výpočet pro tuto skupinu proto není k dispozici.
                </Callout>
              ) : (
                <>
                  {predvolby.length > 0 && (
                    <div className="mb-3 flex flex-wrap gap-1.5">
                      {predvolby.map((p, i) => (
                        <Chip
                          key={i}
                          active={n.predvolba === i && parseCislo(n.davka) === p.hodnota}
                          onClick={() => upd({ predvolba: i, davka: String(p.hodnota), jednotka: p.jednotka ?? rozsah!.jednotka! })}
                        >
                          <span className="tabular font-mono">{fmtCislo(p.hodnota)} {ug(p.jednotka ?? rozsah!.jednotka!)}</span>
                          <span className="ml-1.5 font-normal opacity-75">{p.popis}</span>
                        </Chip>
                      ))}
                    </div>
                  )}
                  {predvolby.length === 0 && rozsah && rozsah.max != null && rozsah.max !== rozsah.min && (
                    <div className="mb-3 flex flex-wrap gap-1.5">
                      {[rozsah.min!, rozsah.max].map((v, i) => (
                        <Chip key={i} active={parseCislo(n.davka) === v} onClick={() => upd({ davka: String(v), jednotka: rozsah.jednotka! })}>
                          <span className="tabular font-mono">{fmtCislo(v)} {ug(rozsah.jednotka!)}</span>
                          <span className="ml-1.5 font-normal opacity-75">{i === 0 ? 'min.' : 'max.'}</span>
                        </Chip>
                      ))}
                    </div>
                  )}
                  <Label htmlFor="davka" hint={rozsah?.min != null && <>rozmezí {fmtCislo(rozsah.min)}{rozsah.max != null && rozsah.max !== rozsah.min ? `–${fmtCislo(rozsah.max)}` : ''} {ug(rozsah.jednotka)}</>}>
                    Ordinovaná dávka
                  </Label>
                  <Stepper
                    id="davka"
                    value={n.davka}
                    onChange={(s) => upd({ davka: s })}
                    onStep={(d) => {
                      const v = parseCislo(n.davka) ?? 0
                      const k = krokDavky(d < 0 ? v - 1e-9 : v)
                      upd({ davka: String(Math.max(k, zaokrouhli(v + d * k, 4))) })
                    }}
                    unit={ug(n.jednotka)}
                  />
                </>
              )}
            </CollapsibleCard>

            {maDav && (
              <CollapsibleCard
                kicker="Příprava · kliknutím upravíte"
                title={lek.typ_podani === 'infuze' ? 'Infuze a ředění' : lek.typ_podani === 'nebulizace' ? 'Nebulizátor a ředění' : 'Stříkačka, ředění a ampule'}
                summary={souhrnPripravy}
                defaultOpen={false}
              >
                {!(lek.typ_podani === 'infuze' && lek.vypocet.redeni === 'neredit') && (
                  <div className="mb-4">
                    <Label hint={`výchozí dle podkladů: ${lek.vypocet.vychozi[skupina].strikacka_ml} ml`}>
                      {lek.typ_podani === 'infuze' ? 'Celkový objem infuze' : lek.typ_podani === 'nebulizace' ? 'Celkový objem v nebulizátoru' : 'Velikost stříkačky'}
                    </Label>
                    <Segmented ariaLabel="Objem" value={n.objem} onChange={(v) => upd({ objem: v })} options={volbyObjemu} />
                  </div>
                )}
                {(lek.typ_podani === 'bolus' || lek.typ_podani === 'perfuzor') && (
                  <div className="mb-4">
                    <Label
                      htmlFor="ampule"
                      hint={
                        <>
                          = {fmtObjem(n.pocet * (vAmp ?? 0))} ml · {fmtCislo(n.pocet * (mAmp ?? 0))} {ug(lek.vypocet.jednotka_mnozstvi)}
                        </>
                      }
                    >
                      Počet ampulí <span className="font-normal text-muted">(podklady: {fmtCislo(lek.vypocet.vychozi[skupina].pocet_ampuli)})</span>
                    </Label>
                    <Stepper
                      id="ampule"
                      value={String(n.pocet).replace('.', ',')}
                      onChange={(s) => {
                        const v = parseCislo(s)
                        if (v != null && v > 0) upd({ pocet: v })
                      }}
                      onStep={(d) => upd({ pocet: dalsiAmpule(n.pocet, d) })}
                      unit="amp."
                    />
                  </div>
                )}
                {(lek.typ_podani === 'bolus' || lek.typ_podani === 'perfuzor') && (
                  <div className="mb-4">
                    <Label>Ředění</Label>
                    {lek.vypocet.redeni === 'volitelne' ? (
                      <Segmented
                        ariaLabel="Ředění"
                        value={n.redit ? 'ano' : 'ne'}
                        onChange={(v) => upd({ redit: v === 'ano' })}
                        options={[
                          { value: 'ano', label: `Naředit do ${n.objem} ml` },
                          { value: 'ne', label: 'Neředit' },
                        ]}
                      />
                    ) : (
                      <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-sm font-semibold">
                        {lek.vypocet.redeni === 'redit' ? `Dle podkladů se ředí do objemu stříkačky (${n.objem} ml).` : 'Dle podkladů se neředí.'}
                      </p>
                    )}
                  </div>
                )}
                {lek.vypocet.redidla.length > 0 && (n.redit || lek.typ_podani === 'infuze' || lek.typ_podani === 'nebulizace' || lek.vypocet.redeni === 'redit') && (
                  <div className="mb-4">
                    <Label hint="výběr ředidla">Nosný roztok</Label>
                    {lek.vypocet.redidla.length > 1 ? (
                      <Segmented
                        ariaLabel="Nosný roztok"
                        value={n.redidlo ?? ''}
                        onChange={(v) => upd({ redidlo: v })}
                        options={lek.vypocet.redidla.map((r, i) => {
                          const popis = popisRedidla(r)
                          return {
                            value: r,
                            label: r,
                            sub: [popis, i === 0 ? 'primárně' : ''].filter(Boolean).join(' · ') || undefined,
                          }
                        })}
                      />
                    ) : (
                      <RedidloBadge nazev={lek.vypocet.redidla[0]} vyhradne={lek.vypocet.redidlo_vyhradne} />
                    )}
                    <p className="mt-2 text-xs text-muted">{ug(lek.nosny_roztok)}</p>
                  </div>
                )}
                {lek.typ_podani === 'infuze' && lek.vypocet.infuze && (
                  <div className="mb-4">
                    <Label htmlFor="doba" hint={`podklady: ${lek.vypocet.infuze[skupina].od === lek.vypocet.infuze[skupina].do ? lek.vypocet.infuze[skupina].od : `${lek.vypocet.infuze[skupina].od}–${lek.vypocet.infuze[skupina].do}`} min`}>
                      Doba podání
                    </Label>
                    <Stepper id="doba" value={n.doba} onChange={(s) => upd({ doba: s })} onStep={(d) => upd({ doba: String(Math.max(1, (parseCislo(n.doba) ?? 0) + d * 5)) })} unit="min" inputMode="numeric" />
                  </div>
                )}

                <details className={cx('group rounded-xl border-2', vlastni ? 'border-dashed border-warn/60' : 'border-line')} open={vlastni || !ampuleOk}>
                  <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm font-semibold">
                    <span className="flex flex-wrap items-center gap-2">
                      <span>Dostupná {lek.vypocet.rozpusteni ? 'lahvička' : 'ampule'}</span>
                      {vlastni ? <VlastniAmpuleStitek /> : <span className="font-normal text-xs text-muted">({ug(lek.baleni_ampule)})</span>}
                    </span>
                    <ChevronDown size={18} className="shrink-0 text-muted transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="border-t border-line/60 p-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="amp-mnozstvi">Množství v 1 {lek.vypocet.rozpusteni ? 'balení' : 'ampuli'}</Label>
                        <Stepper
                          id="amp-mnozstvi"
                          value={n.mnozstviAmp}
                          onChange={(s) => upd({ mnozstviAmp: s })}
                          onStep={(d) => {
                            const v = parseCislo(n.mnozstviAmp) ?? 0
                            const k = krokDavky(d < 0 ? v - 1e-9 : v)
                            upd({ mnozstviAmp: txt(Math.max(k, zaokrouhli(v + d * k, 4))) })
                          }}
                          unit={ug(lek.vypocet.jednotka_mnozstvi)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="amp-objem">{lek.vypocet.rozpusteni ? 'Objem po rozpuštění' : 'Objem 1 ampule'}</Label>
                        <Stepper
                          id="amp-objem"
                          value={n.objemAmp}
                          onChange={(s) => upd({ objemAmp: s })}
                          onStep={(d) => upd({ objemAmp: txt(krokObjemu(parseCislo(n.objemAmp) ?? 0, d)) })}
                          unit="ml"
                        />
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                      {ampuleOk ? (
                        <span className="text-muted">
                          Koncentrace ampule: <strong className="tabular font-mono text-ink">{fmtCislo(mAmp! / vAmp!)} {ug(lek.vypocet.jednotka_mnozstvi)}/ml</strong>
                        </span>
                      ) : (
                        <span className="font-semibold text-danger">Zadejte kladné množství i objem ampule.</span>
                      )}
                      {(vlastni || !ampuleOk) && (
                        <button
                          type="button"
                          onClick={() => upd({ mnozstviAmp: txt(lek.vypocet.mnozstvi_v_ampuli), objemAmp: txt(lek.vypocet.objem_ampule_ml) })}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-muted hover:bg-surface-2 hover:text-ink"
                        >
                          <RotateCcw size={14} /> Vrátit dle podkladů
                        </button>
                      )}
                    </div>
                  </div>
                </details>

                <button
                  type="button"
                  onClick={otevriUlozeni}
                  disabled={!ampuleOk}
                  className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-xl border-2 border-hivis bg-hivis/15 px-4 py-3 text-base font-bold transition-transform active:scale-[0.98] disabled:opacity-40"
                >
                  <Star size={20} className="text-hivis" fill="currentColor" /> Uložit do Moje brašna
                </button>
                {ulozeno && (
                  <p role="status" className="pop mt-2 flex items-center justify-center gap-1.5 text-sm font-semibold text-ok">
                    <Check size={16} /> Uloženo do brašny jako „{ulozeno}“
                  </p>
                )}
              </CollapsibleCard>
            )}
          </>
        )}
      </div>

      <div id="vysledek" className="scroll-mt-20 space-y-4 lg:sticky lg:top-20">
        {!lek && <EmptyState />}
        {lek && !maDav && (
          <Callout uroven="warning">
            Pro skupinu „{skupina === 'dite' ? 'dítě' : 'dospělý'}“ není u tohoto léku dávka v podkladech uvedena (<em>neuvedeno v podkladech</em>). Přepněte skupinu nebo zvolte jiný lék.
          </Callout>
        )}
        {lek && vysledek?.chyba && <Callout uroven="danger">{vysledek.chyba}</Callout>}
        {lek && n && !ampuleOk && maDav && <Callout uroven="warning">Výpočet čeká na platné parametry ampule (množství i objem musí být větší než 0).</Callout>}
        {lek && lekK && n && vysledek && !vysledek.chyba && (
          <div className="rise space-y-4">
            {vlastni && (
              <div className="flex flex-wrap items-center gap-2 px-1 text-xs text-muted">
                <VlastniAmpuleStitek />
                <span>
                  počítáno s ampulí {ug(popisAmpule({ mnozstvi_v_ampuli: mAmp!, objem_ampule_ml: vAmp! }, lek.vypocet.jednotka_mnozstvi))} místo {ug(lek.baleni_ampule)}
                </span>
              </div>
            )}
            <PripravaKarta lek={lekK} v={vysledek} kapacita={n.objem} />
            <PodaniKarta lek={lekK} v={vysledek} davkaPopis={`${n.davka.replace('.', ',')} ${ug(n.jednotka)}`} />
            <PostupVypoctu v={vysledek} />
            <VarovaniSeznam
              v={vysledek}
              poznamka={lek.poznamka}
              poznamkaUpozorneni={vlastni ? `Poznámka se vztahuje k ampuli z podkladů (${ug(lek.baleni_ampule)}).` : undefined}
            />
          </div>
        )}
        {lek && <PodkladyKarta lek={lek} />}
      </div>

      {hlavniVysledek && (
        <a
          href="#vysledek"
          onClick={(e) => {
            e.preventDefault()
            document.getElementById('vysledek')?.scrollIntoView({ behavior: 'smooth' })
          }}
          className={cx(
            'fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-between rounded-xl px-4 py-3 shadow-lg lg:hidden',
            vysledek?.zastropovano ? 'bg-danger text-on-brand dark:text-bg' : 'bg-ink text-bg',
          )}
        >
          <span className="text-sm font-semibold">{vysledek?.zastropovano ? 'Zastropováno · výsledek' : 'Výsledek'}</span>
          <span className="flex items-center gap-2 font-mono text-xl font-semibold">
            {hlavniVysledek} <ArrowDown size={18} />
          </span>
        </a>
      )}

      <Dialog open={ukladani} onClose={zavriDialog} title={<span className="inline-flex items-center gap-2"><Star size={20} className="text-hivis" fill="currentColor" /> Uložit do Moje brašna</span>}>
        {lek && n && ampuleOk && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (stitek.trim()) ulozDoBrasny()
            }}
          >
            <Label htmlFor="stitek">Štítek předvolby</Label>
            <input
              id="stitek"
              autoFocus
              maxLength={80}
              value={stitek}
              onChange={(e) => setStitek(e.target.value)}
              onFocus={(e) => e.target.select()}
              placeholder="např. ZZS – 1ml ampule"
              className="min-h-12 w-full rounded-xl border-2 border-line bg-surface px-3 text-base font-semibold outline-none focus:border-brand"
            />
            <dl className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-surface-2 p-3 text-sm">
              <dt className="text-muted">Lék</dt>
              <dd className="font-semibold">{lek.lek}</dd>
              <dt className="text-muted">Ampule</dt>
              <dd className="font-semibold">{ug(popisAmpule({ mnozstvi_v_ampuli: mAmp!, objem_ampule_ml: vAmp! }, lek.vypocet.jednotka_mnozstvi))}</dd>
              <dt className="text-muted">{lek.typ_podani === 'infuze' ? 'Objem infuze' : lek.typ_podani === 'nebulizace' ? 'Objem' : 'Stříkačka'}</dt>
              <dd className="font-semibold">{n.objem} ml</dd>
              {(lek.typ_podani === 'bolus' || lek.typ_podani === 'perfuzor') && (
                <>
                  <dt className="text-muted">Počet ampulí</dt>
                  <dd className="font-semibold">{fmtCislo(n.pocet)}</dd>
                </>
              )}
              {n.redidlo && (
                <>
                  <dt className="text-muted">Nosný roztok</dt>
                  <dd className="font-semibold">{n.redidlo}</dd>
                </>
              )}
            </dl>
            {vlastni && <VlastniAmpuleStitek className="mt-3" />}
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={zavriDialog} className="min-h-12 flex-1 rounded-xl border border-line font-semibold">
                Zrušit
              </button>
              <button type="submit" disabled={!stitek.trim()} className="min-h-12 flex-[2] rounded-xl bg-brand font-bold text-on-brand disabled:opacity-40">
                Uložit předvolbu
              </button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="rounded-2xl border-2 border-dashed border-line p-8 text-center">
      <BookOpen className="mx-auto mb-3 text-muted" size={32} />
      <p className="font-wide text-lg font-bold">Začněte výběrem léku</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted">Vyhledejte lék nebo indikaci. Výsledek – příprava stříkačky, objem či rychlost a postup výpočtu – se zobrazí zde.</p>
    </div>
  )
}
