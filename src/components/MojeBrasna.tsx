import { useCallback, useRef, useState, type ReactNode } from 'react'
import { Briefcase, Check, ChevronRight, Download, Pencil, Trash2, Upload, X } from 'lucide-react'
import { najdiLek } from '../lib/data'
import { fmtCislo, ug } from '../lib/format'
import {
  importujPolozky,
  jeVlastniAmpule,
  popisAmpule,
  prejmenujPolozku,
  rozeberSoubor,
  smazPolozku,
  stahniBrasnu,
  useBrasna,
  type NactenySoubor,
  type PolozkaBrasny,
} from '../lib/brasna'
import { Callout, Card, Dialog, RedidloBadge, VlastniAmpuleStitek, cx } from './ui'
import { TypBadge } from './VyberLeku'

export function MojeBrasna({ onOtevri }: { onOtevri: (p: PolozkaBrasny) => void }) {
  const polozky = useBrasna()
  const souborRef = useRef<HTMLInputElement>(null)
  const [nacteno, setNacteno] = useState<(NactenySoubor & { nazev: string }) | null>(null)
  const [chyba, setChyba] = useState<string | null>(null)
  const [zprava, setZprava] = useState<string | null>(null)

  async function vyberSoubor(f: File | undefined) {
    if (!f) return
    setChyba(null)
    setZprava(null)
    try {
      const r = rozeberSoubor(await f.text())
      if (!r.polozky.length) throw new Error('V souboru nebyla nalezena žádná platná položka brašny.')
      setNacteno({ ...r, nazev: f.name })
    } catch (e) {
      setChyba(e instanceof Error ? e.message : 'Soubor se nepodařilo načíst.')
    }
    if (souborRef.current) souborRef.current.value = ''
  }

  function importuj(rezim: 'sloucit' | 'nahradit') {
    if (!nacteno) return
    const pocet = importujPolozky(nacteno.polozky, rezim)
    setZprava(
      rezim === 'nahradit'
        ? `Brašna nahrazena – načteno ${pocet} ${slovo(pocet)}.`
        : `Sloučeno – přidáno ${pocet} ${slovo(pocet)}${pocet < nacteno.polozky.length ? ` (${nacteno.polozky.length - pocet} duplicitních přeskočeno)` : ''}.`,
    )
    setNacteno(null)
  }

  const zavriImport = useCallback(() => setNacteno(null), [])

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Card
        kicker="Moje brašna"
        title="Uložené vybavení"
        right={<span className="tabular rounded-full bg-hivis px-2.5 py-0.5 font-mono text-sm font-semibold text-[#13201a]">{polozky.length}</span>}
      >
        <p className="text-sm text-muted">
          Předvolby léků s ampulemi, stříkačkou a nosným roztokem, které máte k dispozici na praxi nebo u zkoušky. Ukládají se jen v tomto prohlížeči – pro zálohu nebo sdílení použijte soubor brašny.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={stahniBrasnu}
            disabled={!polozky.length}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-line px-3 font-semibold hover:border-brand disabled:opacity-40"
          >
            <Download size={18} /> Stáhnout soubor brašny (.json)
          </button>
          <button
            type="button"
            onClick={() => souborRef.current?.click()}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-line px-3 font-semibold hover:border-brand"
          >
            <Upload size={18} /> Nahrát soubor brašny (.json)
          </button>
          <input ref={souborRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => vyberSoubor(e.target.files?.[0])} />
        </div>
        {chyba && <Callout uroven="danger" className="mt-3">{chyba}</Callout>}
        {zprava && (
          <p role="status" className="pop mt-3 flex items-center gap-1.5 text-sm font-semibold text-ok">
            <Check size={16} /> {zprava}
          </p>
        )}
      </Card>

      {polozky.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-line p-8 text-center">
          <Briefcase className="mx-auto mb-3 text-muted" size={32} />
          <p className="font-wide text-lg font-bold">Brašna je zatím prázdná</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
            V Kalkulačce vyberte lék, nastavte dostupnou ampuli a stříkačku a klikněte na <strong>„Uložit do Moje brašna“</strong>.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {polozky.map((p) => (
            <Polozka key={p.id} p={p} onOtevri={() => onOtevri(p)} />
          ))}
        </ul>
      )}

      <Dialog open={!!nacteno} onClose={zavriImport} title="Nahrát soubor brašny">
        {nacteno && (
          <>
            <p className="text-sm">
              Soubor <strong className="break-all">{nacteno.nazev}</strong> obsahuje <strong>{nacteno.polozky.length}</strong> {slovo(nacteno.polozky.length)}.
            </p>
            {nacteno.preskoceno > 0 && (
              <Callout uroven="warning" className="mt-3">
                {nacteno.preskoceno} {slovo(nacteno.preskoceno)} nelze načíst (neznámý lék nebo neplatné hodnoty) a {nacteno.preskoceno === 1 ? 'bude přeskočena' : 'budou přeskočeny'}.
              </Callout>
            )}
            <p className="mt-3 text-sm text-muted">Ve vaší brašně je nyní {polozky.length} {slovo(polozky.length)}.</p>
            <div className="mt-4 grid gap-2">
              <button type="button" onClick={() => importuj('sloucit')} className="min-h-12 rounded-xl bg-brand px-3 font-bold text-on-brand">
                Sloučit se stávajícími
              </button>
              <button type="button" onClick={() => importuj('nahradit')} className="min-h-12 rounded-xl border-2 border-danger px-3 font-bold text-danger">
                Nahradit celou brašnu
              </button>
              <button type="button" onClick={zavriImport} className="min-h-11 rounded-xl px-3 text-sm font-semibold text-muted hover:text-ink">
                Zrušit
              </button>
            </div>
          </>
        )}
      </Dialog>
    </div>
  )
}

const slovo = (n: number) => (n === 1 ? 'položka' : n >= 2 && n <= 4 ? 'položky' : 'položek')

function Polozka({ p, onOtevri }: { p: PolozkaBrasny; onOtevri: () => void }) {
  const lek = najdiLek(p.lekId)
  const [uprava, setUprava] = useState(false)
  const [nazev, setNazev] = useState(p.stitek)
  const [mazani, setMazani] = useState(false)
  if (!lek) return null
  const v = p.vypocet
  const vlastni = jeVlastniAmpule(lek, v)
  const sAmpulemi = lek.typ_podani === 'bolus' || lek.typ_podani === 'perfuzor'

  return (
    <li className="overflow-hidden rounded-2xl border border-line bg-surface">
      {uprava ? (
        <form
          className="flex items-center gap-2 p-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!nazev.trim()) return
            prejmenujPolozku(p.id, nazev)
            setUprava(false)
          }}
        >
          <input
            autoFocus
            aria-label="Nový štítek"
            maxLength={80}
            value={nazev}
            onChange={(e) => setNazev(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && (setNazev(p.stitek), setUprava(false))}
            className="min-h-11 min-w-0 flex-1 rounded-xl border-2 border-brand bg-surface px-3 font-semibold outline-none"
          />
          <button type="submit" aria-label="Uložit název" disabled={!nazev.trim()} className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand text-on-brand disabled:opacity-40">
            <Check size={20} />
          </button>
          <button type="button" aria-label="Zrušit" onClick={() => (setNazev(p.stitek), setUprava(false))} className="grid size-11 shrink-0 place-items-center rounded-xl border border-line">
            <X size={20} />
          </button>
        </form>
      ) : (
        <button type="button" onClick={onOtevri} className="flex w-full items-center gap-3 p-3.5 text-left hover:bg-surface-2">
          <span className="min-w-0 flex-1">
            <span className="block font-wide text-base font-bold leading-tight">{p.stitek}</span>
            <span className="mt-0.5 block truncate text-sm text-muted">
              {lek.lek} · {lek.indikace}
            </span>
            <span className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
              <TypBadge typ={lek.typ_podani} />
              <Tag>{ug(popisAmpule(v, lek.vypocet.jednotka_mnozstvi))}</Tag>
              <Tag>
                {lek.typ_podani === 'infuze' ? 'infuze' : lek.typ_podani === 'nebulizace' ? 'nebulizátor' : 'stříkačka'} {v.strikacka_ml} ml
              </Tag>
              {sAmpulemi && <Tag>{fmtCislo(v.pocet_ampuli)} amp.</Tag>}
              {v.redidlo && lek.vypocet.redidla.length > 0 && <RedidloBadge nazev={v.redidlo} />}
              {vlastni && <VlastniAmpuleStitek />}
            </span>
          </span>
          <ChevronRight size={20} className="shrink-0 text-muted" />
        </button>
      )}
      <div className={cx('flex items-center justify-end gap-1 border-t border-line px-2 py-1.5', mazani && 'bg-danger-bg')}>
        {mazani ? (
          <>
            <span className="mr-auto pl-1.5 text-sm font-semibold text-danger">Smazat „{p.stitek}“?</span>
            <button type="button" onClick={() => setMazani(false)} className="min-h-9 rounded-lg px-3 text-sm font-semibold">
              Ne
            </button>
            <button type="button" onClick={() => smazPolozku(p.id)} className="min-h-9 rounded-lg bg-danger px-3 text-sm font-bold text-on-brand dark:text-bg">
              Smazat
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => (setNazev(p.stitek), setUprava(true))} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-ink">
              <Pencil size={15} /> Přejmenovat
            </button>
            <button type="button" onClick={() => setMazani(true)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-muted hover:bg-danger-bg hover:text-danger">
              <Trash2 size={15} /> Smazat
            </button>
          </>
        )}
      </div>
    </li>
  )
}

function Tag({ children }: { children: ReactNode }) {
  return <span className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono font-semibold">{children}</span>
}
