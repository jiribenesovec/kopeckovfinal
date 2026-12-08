import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { Kalkulacka } from './components/Kalkulacka'
import { Trenazer } from './components/Trenazer'
import { MojeBrasna } from './components/MojeBrasna'
import { najdiPolozku, useBrasna, type PolozkaBrasny } from './lib/brasna'

type Rezim = 'k' | 'b' | 't'
const rezimZHashe = (): Rezim => (location.hash.startsWith('#/trenazer') ? 't' : location.hash.startsWith('#/brasna') ? 'b' : 'k')

const DISCLAIMER = 'Výuková pomůcka pro studenty záchranářství. Nejedná se o certifikovaný zdravotnický prostředek a neslouží pro rozhodování v klinické praxi.'

function App() {
  const [rezim, setRezim] = useState<Rezim>(rezimZHashe)
  const parametry = new URLSearchParams(location.hash.split('?')[1] ?? '')
  const [lek, setLek] = useState(() => parametry.get('lek'))
  const [polozka, setPolozka] = useState<PolozkaBrasny | null>(() => najdiPolozku(parametry.get('brasna')) ?? null)
  // čítač vynutí nové připojení kalkulačky při otevření položky z brašny
  const [otevreni, setOtevreni] = useState(0)
  const brasna = useBrasna()
  const otevriPolozku = (p: PolozkaBrasny) => {
    setPolozka(p)
    setLek(p.lekId)
    setOtevreni((x) => x + 1)
    setRezim('k')
    history.replaceState(null, '', `#/kalkulacka?lek=${p.lekId}&brasna=${encodeURIComponent(p.id)}`)
    window.scrollTo({ top: 0 })
  }
  const [dark, setDark] = useState(document.documentElement.classList.contains('dark'))
  const prepniTema = () => {
    const d = !dark
    setDark(d)
    document.documentElement.classList.toggle('dark', d)
    try { localStorage.setItem('theme', d ? 'dark' : 'light') } catch { /* ignore */ }
  }
  return (
    <div className="min-h-dvh pb-24">
      <div className="hivis-band h-1.5" />
      <header className="sticky top-0 z-20 border-b border-line bg-bg/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <h1 className="font-wide text-lg font-bold">Dávkovač PNP</h1>
          <button type="button" onClick={prepniTema} className="min-h-10 rounded-lg border border-line px-3 text-sm font-semibold">
            {dark ? 'Světlý režim' : 'Tmavý režim'}
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-4 px-3 py-4 sm:px-5">
        <p className="rounded-xl border-l-4 border-hivis bg-surface px-3.5 py-3 text-sm font-semibold">{DISCLAIMER}</p>
        {rezim === 'k' ? (
          <Kalkulacka key={otevreni} pocatecniLek={lek} polozka={polozka} />
        ) : rezim === 'b' ? (
          <MojeBrasna onOtevri={otevriPolozku} />
        ) : (
          <Trenazer />
        )}
      </main>
      <footer className="mx-auto max-w-6xl px-4 pb-6 text-xs text-muted">{DISCLAIMER}</footer>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 gap-2 border-t border-line bg-surface p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
        {([['k', 'Kalkulačka', '#/kalkulacka'], ['b', 'Moje brašna', '#/brasna'], ['t', 'Trenažér', '#/trenazer']] as const).map(([k, l, h]) => (
          <button key={k} type="button" aria-current={rezim === k ? 'page' : undefined}
            onClick={() => {
              if (rezim === k) return
              if (rezim === 'k') {
                // zapamatuj si naposledy otevřený lék / předvolbu pro návrat do kalkulačky
                const q = new URLSearchParams(location.hash.split('?')[1] ?? '')
                setLek(q.get('lek'))
                setPolozka(najdiPolozku(q.get('brasna')) ?? null)
              }
              setRezim(k)
              history.replaceState(null, '', k === 'k' && lek ? `${h}?lek=${lek}${polozka ? `&brasna=${encodeURIComponent(polozka.id)}` : ''}` : h)
            }}
            className={`inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl px-1 text-sm font-bold sm:text-base ${rezim === k ? 'bg-brand text-on-brand' : 'bg-surface-2'}`}>
            {l}
            {k === 'b' && brasna.length > 0 && (
              <span className="tabular rounded-full bg-hivis px-1.5 font-mono text-xs leading-5 text-[#13201a]">{brasna.length}</span>
            )}
          </button>
        ))}
      </nav>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
