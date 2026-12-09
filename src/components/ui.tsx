import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertOctagon, AlertTriangle, ChevronDown, Info, Minus, Plus, Wrench, X } from 'lucide-react'
import type { Varovani } from '../lib/vypocet'

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

export function Card({ children, className, title, kicker, right }: { children: ReactNode; className?: string; title?: ReactNode; kicker?: string; right?: ReactNode }) {
  return (
    <section className={cx('rounded-2xl border border-line bg-surface shadow-[0_1px_0_var(--line)]', className)}>
      {(title || kicker) && (
        <header className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-5">
          <div>
            {kicker && <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{kicker}</p>}
            {title && <h2 className="font-wide text-lg font-bold leading-tight">{title}</h2>}
          </div>
          {right}
        </header>
      )}
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  )
}

export function CollapsibleCard({
  children,
  className,
  title,
  kicker,
  summary,
  defaultOpen = true,
}: {
  children: ReactNode
  className?: string
  title: ReactNode
  kicker?: string
  summary?: ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className={cx('overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_1px_0_var(--line)]', className)}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-2/60 sm:px-5"
      >
        <span className="min-w-0 flex-1">
          {kicker && <span className="block font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{kicker}</span>}
          <span className="block font-wide text-lg font-bold leading-tight">{title}</span>
        </span>
        {summary && (
          <span className="max-w-[46%] truncate rounded-lg bg-surface-2 px-2.5 py-1 font-mono text-xs font-semibold text-muted">
            {summary}
          </span>
        )}
        <ChevronDown size={20} className={cx('shrink-0 text-muted transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && <div className="border-t border-line/60 px-4 pb-4 pt-3.5 sm:px-5 sm:pb-5">{children}</div>}
    </section>
  )
}

export function Label({ children, htmlFor, hint }: { children: ReactNode; htmlFor?: string; hint?: ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-2">
      <label htmlFor={htmlFor} className="text-sm font-semibold">
        {children}
      </label>
      {hint && <span className="text-right text-xs text-muted">{hint}</span>}
    </div>
  )
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  size = 'md',
  ariaLabel,
}: {
  options: { value: T; label: ReactNode; sub?: ReactNode; disabled?: boolean }[]
  value: T
  onChange: (v: T) => void
  size?: 'md' | 'lg'
  ariaLabel?: string
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex flex-wrap gap-1.5 rounded-xl bg-surface-2 p-1.5">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cx(
              'min-w-[3.25rem] flex-1 rounded-lg px-3 font-semibold transition-all active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-35',
              size === 'lg' ? 'min-h-14 text-base' : 'min-h-11 text-sm',
              active ? 'bg-brand text-on-brand shadow-sm' : 'text-ink hover:bg-surface',
            )}
          >
            <span className="block leading-tight">{o.label}</span>
            {o.sub && <span className={cx('block text-[11px] font-medium leading-tight', active ? 'opacity-80' : 'text-muted')}>{o.sub}</span>}
          </button>
        )
      })}
    </div>
  )
}

export function Stepper({
  id,
  value,
  onChange,
  onStep,
  unit,
  inputMode = 'decimal',
}: {
  id?: string
  value: string
  onChange: (v: string) => void
  onStep: (dir: 1 | -1) => void
  unit?: ReactNode
  inputMode?: 'decimal' | 'numeric'
}) {
  return (
    <div className="flex items-stretch overflow-hidden rounded-xl border-2 border-line bg-surface focus-within:border-brand">
      <button type="button" aria-label="Snížit" onClick={() => onStep(-1)} className="grid w-14 shrink-0 place-items-center bg-surface-2 text-ink active:bg-line">
        <Minus size={20} strokeWidth={2.5} />
      </button>
      <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 px-2">
        <input
          id={id}
          inputMode={inputMode}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="tabular w-full min-w-0 bg-transparent py-3 text-center font-mono text-2xl font-semibold outline-none"
        />
        {unit && <span className="shrink-0 font-mono text-sm text-muted">{unit}</span>}
      </div>
      <button type="button" aria-label="Zvýšit" onClick={() => onStep(1)} className="grid w-14 shrink-0 place-items-center bg-surface-2 text-ink active:bg-line">
        <Plus size={20} strokeWidth={2.5} />
      </button>
    </div>
  )
}

export function Chip({ active, onClick, children, className }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'min-h-10 rounded-full border px-3.5 text-sm font-semibold transition-colors active:scale-[0.97]',
        active ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface text-ink hover:border-brand',
        className,
      )}
    >
      {children}
    </button>
  )
}

const CALLOUT = {
  danger: { cls: 'border-danger bg-danger-bg text-danger', Icon: AlertOctagon },
  warning: { cls: 'border-warn/60 bg-warn-bg text-warn', Icon: AlertTriangle },
  info: { cls: 'border-info/40 bg-info-bg text-info', Icon: Info },
}

export function Callout({ uroven, children, className }: { uroven: Varovani['uroven']; children: ReactNode; className?: string }) {
  const { cls, Icon } = CALLOUT[uroven]
  return (
    <div role={uroven === 'danger' ? 'alert' : undefined} className={cx('flex gap-3 rounded-xl border-l-4 px-3.5 py-3 text-sm font-medium leading-snug', cls, className)}>
      <Icon size={18} className="mt-0.5 shrink-0" strokeWidth={2.4} />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

/** Barevné odlišení nosných roztoků: FR 1/1 modře, G5 % oranžově */
export function redidloBarva(nazev: string | null | undefined) {
  if (!nazev) return 'var(--muted)'
  if (/G\s?5/i.test(nazev)) return 'var(--g5)'
  if (/FR/i.test(nazev)) return 'var(--fr)'
  return 'var(--info)'
}

export function RedidloBadge({ nazev, vyhradne }: { nazev: string; vyhradne?: boolean }) {
  const c = redidloBarva(nazev)
  return (
    <span
      className={cx('inline-flex items-center gap-1.5 rounded-md border-2 px-2 py-0.5 font-mono text-sm font-semibold', vyhradne && 'ring-2 ring-offset-2 ring-offset-surface')}
      style={{ borderColor: c, color: c, ['--tw-ring-color' as string]: c }}
    >
      <span className="size-2 rounded-full" style={{ background: c }} />
      {nazev}
      {vyhradne && <span className="text-[10px] uppercase tracking-wider">výhradně</span>}
    </span>
  )
}

export function Neuvedeno({ children = 'neuvedeno v podkladech' }: { children?: ReactNode }) {
  return <span className="rounded bg-surface-2 px-1.5 py-0.5 text-xs font-semibold italic text-muted">{children}</span>
}

/** Nenápadný štítek – výpočet běží s ampulí upravenou uživatelem, ne s výchozí z podkladů */
export function VlastniAmpuleStitek({ className }: { className?: string }) {
  return (
    <span
      title="Množství nebo objem ampule se liší od podkladů webu"
      className={cx('inline-flex items-center gap-1 rounded-md border border-dashed border-warn/60 bg-warn-bg px-1.5 py-0.5 text-[11px] font-semibold text-warn', className)}
    >
      <Wrench size={12} /> Vlastní konfigurace ampule
    </span>
  )
}

/** Jednoduchý modální dialog (zavření: Esc, klik mimo, křížek) */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const predchozi = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      predchozi?.focus?.()
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-3 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" tabIndex={-1} className="pop max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-line bg-surface p-4 shadow-2xl outline-none sm:p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="font-wide text-lg font-bold leading-tight">{title}</h2>
          <button type="button" aria-label="Zavřít" onClick={onClose} className="-m-1 grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
