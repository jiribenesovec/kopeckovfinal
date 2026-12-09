import type { ReactNode } from 'react'
import { Droplets, FlaskConical, Syringe as SyringeIcon, Timer } from 'lucide-react'
import type { Lek } from '../lib/types'
import type { Vysledek } from '../lib/vypocet'
import { fmtKoncentrace } from '../lib/vypocet'
import { fmtCislo, fmtObjem, fmtRychlost, ug } from '../lib/format'
import { Callout, CollapsibleCard, RedidloBadge, cx } from './ui'
import { Strikacka, Vak } from './Strikacka'

const amp = (n: number) => `${fmtCislo(n)} amp.`

export function PripravaKarta({ lek, v, kapacita }: { lek: Lek; v: Vysledek; kapacita: number }) {
  const p = v.priprava
  const U = ug(v.typ === 'perfuzor' ? lek.vypocet.jednotka_mnozstvi : v.jednotka)
  const jeVak = v.typ === 'infuze'
  const nazevNadoby = v.typ === 'infuze' ? 'infuze' : v.typ === 'nebulizace' ? 'nebulizátoru' : 'stříkačky'
  const nedoplnuje = p.vRedidla <= 0.0001
  const souhrn = nedoplnuje ? `${fmtObjem(p.vLeku)} ml · neředí se` : `${fmtObjem(p.vLeku)} + ${fmtObjem(p.vRedidla)} ml ${p.redidlo ?? ''}`.trim()
  return (
    <CollapsibleCard
      kicker="1 · Příprava"
      title={v.typ === 'infuze' ? 'Příprava infuze' : v.typ === 'nebulizace' ? 'Příprava nebulizátoru' : 'Příprava stříkačky'}
      summary={souhrn}
      defaultOpen
    >
      <div className={cx('mb-4', jeVak ? 'flex justify-center' : '')}>
        {jeVak ? (
          <Vak kapacita={kapacita} vLeku={p.vLeku} vRedidla={p.vRedidla} redidlo={p.redidlo} popis="Infuze" />
        ) : (
          <Strikacka kapacita={v.typ === 'nebulizace' ? Math.max(kapacita, p.vCelkem) : kapacita} vLeku={p.vLeku} vRedidla={p.vRedidla} redidlo={p.redidlo} />
        )}
      </div>
      <ol className="space-y-3">
        {p.rozpusteni && (
          <Row icon={<FlaskConical size={18} />} n="0">
            Rozpusťte prášek v <B>{fmtObjem(p.rozpusteni.objem_ml)} ml</B> <RedidloBadge nazev={p.rozpusteni.roztok} />
          </Row>
        )}
        <Row icon={<SyringeIcon size={18} />} n="A" color="var(--drug)">
          {v.typ === 'infuze' && p.neredi ? (
            <>
              Hotový roztok – podat <B>{fmtObjem(p.vLeku)} ml</B> z balení {ug(lek.baleni_ampule)}
            </>
          ) : (
            <>
              Natáhněte <B>{fmtObjem(p.vLeku)} ml</B> léku{' '}
              <span className="text-muted">
                ({amp(v.typ === 'bolus' || v.typ === 'perfuzor' ? p.pocetAmpuli : p.vLeku / lek.vypocet.objem_ampule_ml)} · {ug(lek.baleni_ampule)})
              </span>
            </>
          )}
        </Row>
        <Row icon={<Droplets size={18} />} n="B" color="var(--fr)">
          {nedoplnuje ? (
            <>
              <B>Neředí se</B> <span className="text-muted">– ředidlo se nedoplňuje</span>
            </>
          ) : (
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              Doplňte <B>{fmtObjem(p.vRedidla)} ml</B>
              {p.redidlo && <RedidloBadge nazev={p.redidlo} vyhradne={lek.vypocet.redidlo_vyhradne} />}
              <span className="text-muted">do {fmtObjem(p.vCelkem)} ml</span>
            </span>
          )}
        </Row>
      </ol>
      <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-surface-2 p-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Koncentrace {nazevNadoby}</p>
          <p className="tabular font-mono text-lg font-semibold leading-tight">{fmtKoncentrace(p.koncentrace, lek.vypocet.jednotka_mnozstvi)}</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Celkem v {nazevNadoby}</p>
          <p className="tabular font-mono text-lg font-semibold leading-tight">
            {fmtCislo(p.mnozstvi)} {U} <span className="text-sm text-muted">/ {fmtObjem(p.vCelkem)} ml</span>
          </p>
        </div>
      </div>
    </CollapsibleCard>
  )
}

function Row({ icon, n, color, children }: { icon: ReactNode; n: string; color?: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg border-2 font-mono text-xs font-bold" style={{ borderColor: color ?? 'var(--line)', color: color ?? 'var(--muted)' }} aria-hidden>
        {icon ?? n}
      </span>
      <div className="min-w-0 pt-1.5 text-[15px] leading-snug">{children}</div>
    </li>
  )
}

function B({ children }: { children: ReactNode }) {
  return <strong className="tabular font-mono text-[1.05em] font-semibold">{children}</strong>
}

export function PodaniKarta({ lek, v, davkaPopis }: { lek: Lek; v: Vysledek; davkaPopis: string }) {
  const d = v.podani
  let hlavni = ''
  let jednotka = ''
  let pod: ReactNode = null
  if (v.typ === 'bolus') {
    hlavni = fmtObjem(d.objemMl!)
    jednotka = 'ml'
    pod = (
      <>
        = {fmtCislo(v.davkaFinalni)} {ug(v.jednotka)} · {ug(lek.cesta_podani)}
      </>
    )
  } else if (v.typ === 'perfuzor') {
    hlavni = fmtRychlost(d.rychlostMlH!)
    jednotka = 'ml/h'
    pod = (
      <>
        {davkaPopis} = {fmtCislo(v.davkaFinalni)} {ug(v.jednotka)}/h · stříkačka vydrží ≈ {fmtCislo(d.vydrzH!, 1)} h
      </>
    )
  } else if (v.typ === 'infuze') {
    hlavni = fmtRychlost(d.rychlostMlH!)
    jednotka = 'ml/h'
    pod = (
      <>
        {fmtObjem(d.objemMl!)} ml během {fmtCislo(d.dobaMin!)} min · dávka {fmtCislo(v.davkaFinalni)} {ug(v.jednotka)}
      </>
    )
  } else {
    hlavni = fmtObjem(d.objemMl!)
    jednotka = 'ml'
    pod = (
      <>
        celý objem inhalovat · dávka {fmtCislo(v.davkaFinalni)} {ug(v.jednotka)}
      </>
    )
  }
  return (
    <CollapsibleCard
      kicker="2 · Podání"
      title={v.typ === 'bolus' ? 'Objem k podání' : v.typ === 'nebulizace' ? 'Inhalace' : 'Rychlost podání'}
      summary={`${hlavni} ${jednotka}`}
      defaultOpen
      className={cx(v.zastropovano && 'border-danger')}
    >
      <div className="pop flex items-end gap-2" key={`${hlavni}${jednotka}`}>
        <span className="tabular font-mono text-6xl font-semibold leading-none tracking-tight text-brand sm:text-7xl">{hlavni}</span>
        <span className="pb-1.5 font-mono text-2xl font-semibold text-muted">{jednotka}</span>
      </div>
      <p className="mt-2 text-sm font-medium text-muted">{pod}</p>
      {v.typ === 'infuze' && d.kapkyMin != null && (
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-surface-2 p-3">
          <Timer size={20} className="text-muted" />
          <p className="text-sm">
            Kapková infuze: <strong className="tabular font-mono text-lg">{fmtCislo(d.kapkyMin, 0)}</strong> kapek/min{' '}
            <span className="text-muted">(přesně {fmtCislo(d.kapkyMin, 1)}; 20 kapek = 1 ml)</span>
          </p>
        </div>
      )}
      {(v.zastropovano || v.navyseno) && (
        <p className="mt-3 inline-flex rounded-md bg-danger px-2 py-1 text-xs font-bold uppercase tracking-wider text-on-brand dark:text-bg">
          {v.zastropovano ? `Zastropováno na max. ${fmtCislo(v.davkaFinalni)} ${ug(v.jednotka)}${v.typ === 'perfuzor' ? '/h' : ''}` : 'Navýšeno na min. dávku'}
        </p>
      )}
    </CollapsibleCard>
  )
}

export function PostupVypoctu({ v, otevreno = false }: { v: Vysledek; otevreno?: boolean }) {
  return (
    <CollapsibleCard kicker="3 · Postup výpočtu" title="Krok za krokem" summary={`${v.kroky.length} kroků`} defaultOpen={otevreno}>
      <ol className="space-y-0">
        {v.kroky.map((k, i) => (
          <li key={i} className="relative border-l-2 border-line pb-4 pl-5 last:pb-0">
            <span className="absolute -left-[11px] top-0 grid size-5 place-items-center rounded-full bg-ink font-mono text-[10px] font-bold text-bg">{i + 1}</span>
            <p className="text-sm font-bold">{k.nazev}</p>
            {k.vzorec && <p className="mt-0.5 font-mono text-xs text-muted">{k.vzorec}</p>}
            <p className="tabular mt-1 break-words rounded-lg bg-surface-2 px-2.5 py-1.5 font-mono text-[13px] font-semibold">{k.dosazeni}</p>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-muted">Zaokrouhlení: objemy ≥ 1 ml na 1 desetinné místo, objemy pod 1 ml na 2 desetinná místa. Výpočet probíhá s nezaokrouhlenými hodnotami.</p>
    </CollapsibleCard>
  )
}

export function VarovaniSeznam({ v, poznamka, poznamkaUpozorneni }: { v: Vysledek; poznamka?: string; poznamkaUpozorneni?: string }) {
  const maPoznamku = Boolean(poznamka && poznamka.trim())
  const pocet = v.varovani.length + (maPoznamku ? 1 : 0)
  if (!pocet) return null
  const maKriticke = v.varovani.some((w) => w.uroven === 'danger')
  return (
    <CollapsibleCard
      kicker="4 · Upozornění a poznámky"
      title="Bezpečnostní upozornění"
      summary={`${pocet} ${pocet === 1 ? 'položka' : pocet <= 4 ? 'položky' : 'položek'}`}
      defaultOpen={maKriticke}
      className={cx(maKriticke && 'border-danger/60')}
    >
      <div className="space-y-2.5" aria-label="Bezpečnostní upozornění">
        {v.varovani.map((w, i) => (
          <Callout key={i} uroven={w.uroven}>
            {w.text}
          </Callout>
        ))}
        {maPoznamku && (
          <div className="rounded-xl border-l-4 border-hivis bg-surface-2 px-3.5 py-3 text-sm leading-snug">
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted">Poznámka z podkladů</p>
            {poznamkaUpozorneni && <p className="mb-1 text-xs italic text-muted">{poznamkaUpozorneni}</p>}
            {ug(poznamka!)}
          </div>
        )}
      </div>
    </CollapsibleCard>
  )
}
