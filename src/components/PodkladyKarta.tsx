import type { ReactNode } from 'react'
import { FileSpreadsheet } from 'lucide-react'
import type { Lek } from '../lib/types'
import { ug } from '../lib/format'
import { Neuvedeno } from './ui'

function Hodnota({ v }: { v: string | null | undefined }) {
  if (!v || v.trim() === '' || v.trim() === 'neuvedeno') return <Neuvedeno />
  return <>{ug(v)}</>
}

export function PodkladyTabulka({ lek }: { lek: Lek }) {
  const radky: [string, ReactNode][] = [
    ['Balení / ampule', <Hodnota v={lek.baleni_ampule} />],
    ['Koncentrace ampule', <Hodnota v={`${String(lek.koncentrace_ampule.hodnota).replace('.', ',')} ${lek.koncentrace_ampule.jednotka}`} />],
    ['Typ a cesta podání', <Hodnota v={`${lek.typ_podani} · ${lek.cesta_podani}`} />],
    ['Indikace', <Hodnota v={lek.indikace} />],
    ['Dávka – dospělý', <Hodnota v={lek.davka_dospely.text} />],
    ['Dávka – dítě', lek.davka_dite.min == null ? (
      <span>
        <Neuvedeno /> {lek.davka_dite.text && lek.davka_dite.text !== 'neuvedeno' && <span className="text-muted">– text podkladů: {ug(lek.davka_dite.text)}</span>}
      </span>
    ) : (
      <Hodnota v={lek.davka_dite.text} />
    )],
    ['Max. jednotlivá dávka', <Hodnota v={lek.max_jednotliva_davka} />],
    ['Výchozí stříkačka / objem', <Hodnota v={`${lek.vychozi_strikacka_ml} ml · ${String(lek.pocet_ampuli_do_strikacky).replace('.', ',')} amp.`} />],
    ['Nosný roztok', <Hodnota v={lek.nosny_roztok} />],
    ['Výsledná koncentrace', <Hodnota v={lek.vysledna_koncentrace_ve_strikacce} />],
  ]
  return (
    <>
      <dl className="divide-y divide-line text-sm">
        {radky.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-3 py-2 sm:grid-cols-[10rem_1fr]">
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{k}</dt>
            <dd className="leading-snug">{v}</dd>
          </div>
        ))}
      </dl>
      {lek.poznamka && (
        <div className="mt-3 rounded-xl border-l-4 border-hivis bg-surface-2 px-3.5 py-3 text-sm leading-snug">
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted">Poznámka pro přípravu</p>
          {ug(lek.poznamka)}
        </div>
      )}
    </>
  )
}

export function PodkladyKarta({ lek }: { lek: Lek }) {
  return (
    <details className="group rounded-2xl border border-line bg-surface">
      <summary className="flex min-h-14 cursor-pointer items-center gap-3 px-4 sm:px-5">
        <FileSpreadsheet size={20} className="text-muted" />
        <span className="flex-1">
          <span className="block font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Zdroj dat</span>
          <span className="font-semibold">Údaje z podkladů – {lek.lek}</span>
        </span>
        <span className="text-sm font-semibold text-brand group-open:hidden">Zobrazit</span>
      </summary>
      <div className="px-4 pb-4 sm:px-5">
        <PodkladyTabulka lek={lek} />
      </div>
    </details>
  )
}
