# AGENTS

- Statická SPA (Vite + React + Tailwind 4), žádný backend. Vstup `src/main.tsx` (shell, přepínání režimů přes hash `#/kalkulacka`, `#/trenazer`).
- `src/data/leky.json` – jediný zdroj dat. Textová pole doslovně z `podklady/`; objekt `vypocet` = strukturované parametry ručně přepsané z téhož řádku. Nikdy nedoplňovat dávky z paměti; chybějící = `null` → UI „neuvedeno v podkladech“.
- `src/lib/vypocet.ts` – výpočetní jádro (`spocitej`), vrací přípravu, podání, kroky výpočtu a varování. `jednotky.ts` převody (g/mg/ug), `format.ts` české formátování a zaokrouhlení (<1 ml na 2 des. místa, jinak 1), `trenazer.ts` generování příkladů a tolerance.
- `src/components/` – UI; identifikátory česky. Barvy přes CSS proměnné v `src/index.css` (třída `.dark` pro tmavý režim).
- Podklady používají „ug“; pro zobrazení vždy `ug()` → „µg“.
- Další práce: viz `PLAN.md`.
