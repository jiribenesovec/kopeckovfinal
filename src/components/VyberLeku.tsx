import { useMemo, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { skupinyLeku, TYP_POPIS } from '../lib/data'
import type { Lek } from '../lib/types'
import { ug } from '../lib/format'
import { cx } from './ui'

export const normalizuj = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

export function hledej(lek: Lek, q: string) {
  const t = normalizuj(q.trim())
  if (!t) return true
  return normalizuj(`${lek.lek} ${lek.indikace} ${lek.cesta_podani} ${lek.typ_podani} ${lek.id}`).includes(t)
}

export function TypBadge({ typ, className }: { typ: string; className?: string }) {
  const barvy: Record<string, string> = {
    bolus: 'bg-brand/12 text-brand border-brand/40',
    perfuzor: 'bg-info-bg text-info border-info/40',
    infuze: 'bg-warn-bg text-warn border-warn/40',
    nebulizace: 'bg-surface-2 text-muted border-line',
  }
  return <span className={cx('inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider', barvy[typ], className)}>{TYP_POPIS[typ] ?? typ}</span>
}

export function VyberLeku({ lek, onChange }: { lek: Lek | undefined; onChange: (id: string) => void }) {
  const [otevreno, setOtevreno] = useState(!lek)
  const [q, setQ] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const vysledky = useMemo(
    () =>
      skupinyLeku
        .map((s) => ({ ...s, shoda: s.indikace.filter((l) => hledej(l, q)) }))
        .filter((s) => s.shoda.length > 0),
    [q],
  )

  if (!otevreno && lek) {
    return (
      <button
        type="button"
        onClick={() => {
          setOtevreno(true)
          setTimeout(() => inputRef.current?.focus(), 0)
        }}
        className="group flex w-full items-center justify-between gap-3 rounded-xl border-2 border-brand bg-surface px-4 py-3 text-left"
      >
        <span className="min-w-0">
          <span className="block font-wide text-lg font-bold leading-tight">{lek.skupina}</span>
          <span className="block truncate text-sm text-muted">{ug(lek.baleni_ampule)} · {ug(lek.koncentrace_ampule.hodnota + ' ' + lek.koncentrace_ampule.jednotka)}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 rounded-lg bg-surface-2 px-3 py-2 text-sm font-semibold group-hover:bg-line">
          <Search size={16} /> Změnit
        </span>
      </button>
    )
  }

  return (
    <div className="rounded-xl border-2 border-brand bg-surface">
      <div className="flex items-center gap-2 border-b border-line px-3">
        <Search size={20} className="shrink-0 text-muted" />
        <input
          ref={inputRef}
          autoFocus={!lek ? false : true}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Hledat lék nebo indikaci… (např. ketamin, KPR, křeče)"
          className="min-h-14 w-full bg-transparent text-base outline-none placeholder:text-muted"
          aria-label="Hledat lék"
        />
        {lek && (
          <button type="button" aria-label="Zavřít" onClick={() => setOtevreno(false)} className="grid size-10 shrink-0 place-items-center rounded-lg hover:bg-surface-2">
            <X size={20} />
          </button>
        )}
      </div>
      <ul className="max-h-[52vh] overflow-y-auto overscroll-contain p-1.5">
        {vysledky.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">Nic nenalezeno. Zkuste jiný název nebo indikaci.</li>}
        {vysledky.map((s) => (
          <li key={s.nazev}>
            <button
              type="button"
              onClick={() => {
                onChange(s.shoda[0].id)
                setOtevreno(false)
                setQ('')
              }}
              className={cx('flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-surface-2', lek?.skupina === s.nazev && 'bg-surface-2')}
            >
              <span className="min-w-0">
                <span className="block font-semibold leading-tight">{s.nazev}</span>
                <span className="block truncate text-xs text-muted">{s.shoda.map((l) => l.indikace).join(' · ')}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                {[...new Set(s.indikace.map((l) => l.typ_podani))].map((t) => (
                  <TypBadge key={t} typ={t} />
                ))}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
