import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { Baby, Briefcase, Check, Dices, RotateCcw, Trophy, User, X } from 'lucide-react'
import { generujUlohu, jeSpravne, poolBrasny, poolPro, tolerance, type FiltrTrenazeru, type Uloha } from '../lib/trenazer'
import { jeVlastniAmpule, useBrasna } from '../lib/brasna'
import { najdiLek } from '../lib/data'
import { fmtCislo, fmtObjem, fmtRychlost, parseCislo, ug } from '../lib/format'
import { Callout, Card, RedidloBadge, Segmented, VlastniAmpuleStitek, cx } from './ui'
import { TypBadge } from './VyberLeku'
import { PodaniKarta, PostupVypoctu, PripravaKarta, VarovaniSeznam } from './Vysledky'

interface Skore {
  celkem: number
  spravne: number
  serie: number
  nejSerie: number
}

const SKORE_KLIC = 'trenazer-skore'
const nacistSkore = (): Skore => {
  try {
    const s = sessionStorage.getItem(SKORE_KLIC)
    if (s) return JSON.parse(s)
  } catch {
    /* ignore */
  }
  return { celkem: 0, spravne: 0, serie: 0, nejSerie: 0 }
}

const FILTRY: { value: FiltrTrenazeru; label: string }[] = [
  { value: 'vse', label: 'Všechny' },
  { value: 'bolus', label: 'Bolusy' },
  { value: 'perfuzor', label: 'Perfuzor' },
  { value: 'pediatrie', label: 'Pediatrie' },
]

type Pole = 'vLeku' | 'vRedidla' | 'cil'

const BRASNA_KLIC = 'trenazer-jen-brasna'

export function Trenazer() {
  const brasna = useBrasna()
  const [jenBrasna, setJenBrasna] = useState(() => {
    try {
      return sessionStorage.getItem(BRASNA_KLIC) === '1'
    } catch {
      return false
    }
  })
  const brasnaAktivni = jenBrasna && brasna.length > 0
  const [filtr, setFiltr] = useState<FiltrTrenazeru>('vse')
  const [uloha, setUloha] = useState<Uloha>(() => generujUlohu('vse', brasnaAktivni ? brasna : undefined))
  const [odp, setOdp] = useState<Record<Pole, string>>({ vLeku: '', vRedidla: '', cil: '' })
  const [vyhodnoceni, setVyhodnoceni] = useState<Record<Pole, boolean> | null>(null)
  const [skore, setSkore] = useState<Skore>(nacistSkore)

  useEffect(() => {
    try {
      sessionStorage.setItem(SKORE_KLIC, JSON.stringify(skore))
    } catch {
      /* ignore */
    }
  }, [skore])

  useEffect(() => {
    try {
      sessionStorage.setItem(BRASNA_KLIC, jenBrasna ? '1' : '0')
    } catch {
      /* ignore */
    }
  }, [jenBrasna])

  function nova(f: FiltrTrenazeru = filtr, b: boolean = brasnaAktivni) {
    setUloha(generujUlohu(f, b ? brasna : undefined))
    setOdp({ vLeku: '', vRedidla: '', cil: '' })
    setVyhodnoceni(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const { vstup, vysledek: v } = uloha
  const lek = vstup.lek
  const typ = lek.typ_podani
  const neredeny = v.priprava.vRedidla <= 0.0001
  // u neředěného bolusu je správně i natažení přesně objemu dávky
  const prijatelneVLeku = typ === 'bolus' && neredeny && v.podani.objemMl! <= v.priprava.vLeku ? [v.odpoved.vLeku, v.podani.objemMl!] : [v.odpoved.vLeku]

  function vyhodnot() {
    const r: Record<Pole, boolean> = {
      vLeku: jeSpravne(parseCislo(odp.vLeku), prijatelneVLeku),
      vRedidla: jeSpravne(parseCislo(odp.vRedidla), v.odpoved.vRedidla),
      cil: jeSpravne(parseCislo(odp.cil), v.odpoved.cil),
    }
    setVyhodnoceni(r)
    const ok = r.vLeku && r.vRedidla && r.cil
    setSkore((s) => {
      const serie = ok ? s.serie + 1 : 0
      return { celkem: s.celkem + 1, spravne: s.spravne + (ok ? 1 : 0), serie, nejSerie: Math.max(s.nejSerie, serie) }
    })
    setTimeout(() => document.getElementById('reseni')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  const uspesnost = skore.celkem ? Math.round((skore.spravne / skore.celkem) * 100) : null
  const nazevNadoby = typ === 'infuze' ? 'infuze' : typ === 'nebulizace' ? 'nebulizátoru' : 'stříkačky'

  const pole: { klic: Pole; label: string; jednotka: string; spravne: number; fmt: (x: number) => string }[] = [
    { klic: 'vLeku', label: typ === 'infuze' && lek.vypocet.redeni === 'neredit' ? 'Kolik ml roztoku podáte' : 'Kolik ml léku natáhnete z ampule', jednotka: 'ml', spravne: v.odpoved.vLeku, fmt: fmtObjem },
    { klic: 'vRedidla', label: `Kolik ml ${v.priprava.redidlo ?? lek.vypocet.redidla[0] ?? 'ředidla'} doplníte`, jednotka: 'ml', spravne: v.odpoved.vRedidla, fmt: fmtObjem },
    {
      klic: 'cil',
      label: typ === 'bolus' ? 'Kolik ml podáte pacientovi' : typ === 'nebulizace' ? 'Celkový objem v nebulizátoru' : typ === 'perfuzor' ? 'Rychlost na dávkovači' : 'Rychlost infuze',
      jednotka: v.odpoved.cilJednotka,
      spravne: v.odpoved.cil,
      fmt: v.odpoved.cilJednotka === 'ml/h' ? fmtRychlost : fmtObjem,
    },
  ]

  const vyplneno = odp.vLeku.trim() !== '' && odp.vRedidla.trim() !== '' && odp.cil.trim() !== ''

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Úspěšnost" value={uspesnost == null ? '–' : `${uspesnost} %`} sub={`${skore.spravne} / ${skore.celkem}`} highlight />
        <Stat label="Série" value={String(skore.serie)} sub={`nejlepší ${skore.nejSerie}`} />
        <button
          type="button"
          onClick={() => setSkore({ celkem: 0, spravne: 0, serie: 0, nejSerie: 0 })}
          className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-line bg-surface p-2 text-xs font-semibold text-muted hover:text-ink"
        >
          <RotateCcw size={18} /> Vynulovat
        </button>
      </div>

      <div>
        <p className="mb-2 px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Okruh příkladů</p>
        <Segmented
          ariaLabel="Filtr trenažéru"
          value={filtr}
          onChange={(f) => {
            setFiltr(f)
            nova(f)
          }}
          options={FILTRY.map((f) => ({ ...f, sub: `${brasnaAktivni ? poolBrasny(f.value, brasna).length : poolPro(f.value).length} pol.` }))}
        />
        <label
          className={cx(
            'mt-2 flex min-h-12 items-center gap-3 rounded-xl border-2 px-3.5 py-2.5',
            brasnaAktivni ? 'border-hivis bg-hivis/10' : 'border-line bg-surface',
            brasna.length === 0 ? 'cursor-not-allowed opacity-55' : 'cursor-pointer',
          )}
        >
          <Briefcase size={18} className={cx('shrink-0', brasnaAktivni ? 'text-hivis' : 'text-muted')} />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Procvičovat pouze vybavení z Moje brašna</span>
            <span className="block text-xs text-muted">
              {brasna.length === 0 ? 'Nejprve si v Kalkulačce uložte alespoň 1 lék do brašny.' : `${brasna.length} uložených předvoleb · ampule a stříkačka dle brašny`}
            </span>
          </span>
          <input
            type="checkbox"
            role="switch"
            className="peer sr-only"
            disabled={brasna.length === 0}
            checked={brasnaAktivni}
            onChange={(e) => {
              setJenBrasna(e.target.checked)
              nova(filtr, e.target.checked && brasna.length > 0)
            }}
          />
          <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full bg-line transition-colors peer-checked:bg-brand peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-surface after:shadow after:transition-transform peer-checked:after:translate-x-5" />
        </label>
        {brasnaAktivni && poolBrasny(filtr, brasna).length === 0 && (
          <Callout uroven="info" className="mt-2">
            V okruhu „{FILTRY.find((f) => f.value === filtr)?.label}“ nemáte v brašně žádný lék s dávkou v podkladech – příklady se proto generují z celé databáze.
          </Callout>
        )}
      </div>

      <Card className="rise overflow-hidden" key={uloha.klic}>
        <div className="-m-4 mb-4 flex items-center justify-between gap-3 border-b border-line bg-surface-2 px-4 py-3 sm:-m-5 sm:mb-5 sm:px-5">
          <div className="flex items-center gap-2">
            <TypBadge typ={typ} />
            <span className="inline-flex items-center gap-1 text-sm font-semibold">
              {vstup.skupina === 'dite' ? <Baby size={16} /> : <User size={16} />}
              {vstup.skupina === 'dite' ? 'Dítě' : 'Dospělý'}
            </span>
          </div>
          <span className="tabular font-mono text-2xl font-semibold">{fmtCislo(vstup.hmotnost)} kg</span>
        </div>

        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Zadání</p>
        <h2 className="mt-1 font-wide text-2xl font-bold leading-tight">{lek.lek}</h2>
        <p className="mt-1 text-[15px] leading-snug">{lek.indikace}</p>
        {uloha.polozka && (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-md bg-hivis/20 px-1.5 py-0.5 font-semibold">
              <Briefcase size={12} /> Moje brašna: {uloha.polozka.stitek}
            </span>
            {(() => {
              const zdroj = najdiLek(uloha.polozka.lekId)
              return zdroj && jeVlastniAmpule(zdroj, uloha.polozka.vypocet) ? <VlastniAmpuleStitek /> : null
            })()}
          </p>
        )}

        <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          <Info k="Ordinace">
            <span className="tabular font-mono text-base font-semibold">
              {fmtCislo(vstup.davka)} {ug(vstup.jednotkaDavky)}
            </span>
            {uloha.predvolba && <span className="ml-1.5 text-muted">({uloha.predvolba.popis})</span>}
            <span className="ml-1.5 text-muted">{ug(lek.cesta_podani)}</span>
          </Info>
          <Info k="Dostupná ampule">
            <span className="font-semibold">{ug(lek.baleni_ampule)}</span> <span className="text-muted">({fmtCislo(lek.koncentrace_ampule.hodnota)} {ug(lek.koncentrace_ampule.jednotka)})</span>
          </Info>
          <Info k="Příprava" wide>
            {typ === 'bolus' || typ === 'perfuzor' ? (
              <>
                Natáhněte <strong>{fmtCislo(vstup.pocetAmpuli)} amp.</strong> do stříkačky <strong>{vstup.objem} ml</strong>
                {v.priprava.neredi ? (
                  ', neřeďte.'
                ) : (
                  <>
                    {' '}a doplňte do plna <RedidloBadge nazev={v.priprava.redidlo ?? ''} vyhradne={lek.vypocet.redidlo_vyhradne} />
                  </>
                )}
              </>
            ) : typ === 'infuze' && lek.vypocet.redeni === 'neredit' ? (
              <>Hotový infuzní roztok, podání během <strong>{vstup.doba} min</strong>.</>
            ) : typ === 'infuze' ? (
              <>
                Celou dávku přidejte do <RedidloBadge nazev={vstup.redidlo ?? ''} vyhradne={lek.vypocet.redidlo_vyhradne} /> na celkový objem <strong>{vstup.objem} ml</strong>, podání během <strong>{vstup.doba} min</strong>.
              </>
            ) : (
              <>
                Dávku nakapejte do nebulizátoru a doplňte <RedidloBadge nazev={vstup.redidlo ?? ''} /> na celkem <strong>{vstup.objem} ml</strong>.
              </>
            )}
          </Info>
        </dl>
        <p className="mt-3 text-xs text-muted">
          Nezapomeňte zkontrolovat max. jednotlivou dávku. Tolerance: objemy pod 1 ml ±0,02 ml, ostatní ±0,1 ml (u velkých hodnot ±1 %).
        </p>

        <form
          className="mt-5 space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!vyhodnoceni && vyplneno) vyhodnot()
          }}
        >
          {pole.map((p, i) => {
            const stav = vyhodnoceni?.[p.klic]
            return (
              <div key={p.klic}>
                <label htmlFor={`odp-${p.klic}`} className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
                  <span className="grid size-6 place-items-center rounded-md bg-ink font-mono text-xs text-bg">{String.fromCharCode(65 + i)}</span>
                  {p.label}
                </label>
                <div
                  className={cx(
                    'flex items-center overflow-hidden rounded-xl border-2 bg-surface',
                    stav == null ? 'border-line focus-within:border-brand' : stav ? 'border-ok bg-ok-bg' : 'border-danger bg-danger-bg',
                  )}
                >
                  <input
                    id={`odp-${p.klic}`}
                    inputMode="decimal"
                    autoComplete="off"
                    disabled={!!vyhodnoceni}
                    value={odp[p.klic]}
                    onChange={(e) => setOdp({ ...odp, [p.klic]: e.target.value })}
                    placeholder="0"
                    className="tabular min-h-14 w-full min-w-0 bg-transparent px-4 font-mono text-2xl font-semibold outline-none placeholder:text-line"
                  />
                  <span className="pr-4 font-mono text-sm text-muted">{p.jednotka}</span>
                  {stav != null && <span className={cx('mr-3 grid size-8 shrink-0 place-items-center rounded-full', stav ? 'bg-ok text-bg' : 'bg-danger text-bg')}>{stav ? <Check size={18} /> : <X size={18} />}</span>}
                </div>
                {stav === false && (
                  <p className="mt-1 text-sm font-semibold text-danger">
                    Správně: {p.fmt(p.spravne)} {p.jednotka}
                    {p.klic === 'vLeku' && prijatelneVLeku.length > 1 && ` (nebo přesně objem dávky ${fmtObjem(prijatelneVLeku[1])} ml)`}
                    <span className="font-normal text-muted"> · tolerance ±{fmtCislo(tolerance(p.spravne))}</span>
                  </p>
                )}
                {stav === true && <p className="mt-1 text-sm font-semibold text-ok">Správně ({p.fmt(p.spravne)} {p.jednotka})</p>}
              </div>
            )
          })}
          {!vyhodnoceni ? (
            <button type="submit" disabled={!vyplneno} className="min-h-14 w-full rounded-xl bg-brand text-lg font-bold text-on-brand transition-transform active:scale-[0.98] disabled:opacity-40">
              Vyhodnotit
            </button>
          ) : (
            <button type="button" onClick={() => nova()} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-ink text-lg font-bold text-bg active:scale-[0.98]">
              <Dices size={22} /> Další příklad
            </button>
          )}
          {!vyhodnoceni && (
            <button type="button" onClick={() => nova()} className="w-full py-2 text-sm font-semibold text-muted hover:text-ink">
              Přeskočit a vygenerovat jiný příklad
            </button>
          )}
        </form>
      </Card>

      {vyhodnoceni && (
        <div id="reseni" className="rise scroll-mt-20 space-y-4">
          {vyhodnoceni.vLeku && vyhodnoceni.vRedidla && vyhodnoceni.cil ? (
            <div className="flex items-center gap-3 rounded-2xl bg-ok-bg p-4 text-ok">
              <Trophy size={28} />
              <p className="font-wide text-lg font-bold">Výborně, vše správně!</p>
            </div>
          ) : (
            <Callout uroven="danger">Některé hodnoty nesedí. Projděte si správný postup níže.</Callout>
          )}
          <p className="px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Správné řešení · příprava {nazevNadoby}</p>
          <PripravaKarta lek={lek} v={v} kapacita={vstup.objem} />
          <PodaniKarta lek={lek} v={v} davkaPopis={`${fmtCislo(vstup.davka)} ${ug(vstup.jednotkaDavky)}`} />
          <PostupVypoctu v={v} otevreno />
          <VarovaniSeznam v={v} />
          {lek.poznamka && (
            <div className="rounded-xl border-l-4 border-hivis bg-surface px-3.5 py-3 text-sm leading-snug">
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted">Poznámka z podkladů</p>
              {ug(lek.poznamka)}
            </div>
          )}
          <button type="button" onClick={() => nova()} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-brand text-lg font-bold text-on-brand active:scale-[0.98]">
            <Dices size={22} /> Další příklad
          </button>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, sub, highlight }: { label: string; value: string; sub: string; highlight?: boolean }) {
  return (
    <div className={cx('rounded-2xl border p-3', highlight ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface')}>
      <p className={cx('text-[11px] font-semibold uppercase tracking-wider', highlight ? 'opacity-80' : 'text-muted')}>{label}</p>
      <p className="tabular font-mono text-2xl font-semibold leading-tight">{value}</p>
      <p className={cx('text-xs', highlight ? 'opacity-80' : 'text-muted')}>{sub}</p>
    </div>
  )
}

function Info({ k, children, wide }: { k: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={cx('rounded-xl bg-surface-2 px-3 py-2.5', wide && 'sm:col-span-2')}>
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">{k}</dt>
      <dd className="mt-0.5 leading-relaxed">{children}</dd>
    </div>
  )
}
