import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { neueWelt, VERSION } from './daten'
import { handle, type Aktion, type Welt } from './welt'

const SCHLUESSEL = 'creators-showcase'

function lade(): Welt {
  try {
    const w = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? 'null') as Welt | null
    if (w?.version === VERSION) return w
  } catch { /* gesperrter Speicher oder kaputter Stand: neu anfangen */ }
  return neueWelt(Date.now())
}

const Kontext = createContext<{ w: Welt; tu: (a: Aktion) => void; vonVorne: () => void } | null>(null)

export function Laden({ children }: { children: ReactNode }) {
  const [w, setze] = useState(lade)
  useEffect(() => {
    try { localStorage.setItem(SCHLUESSEL, JSON.stringify(w)) } catch { /* ohne Speicher gilt der Stand bis zum Neuladen */ }
  }, [w])
  const tu = useCallback((a: Aktion) => setze((alt) => handle(alt, a)), [])
  const vonVorne = useCallback(() => setze(neueWelt(Date.now())), [])
  const wert = useMemo(() => ({ w, tu, vonVorne }), [w, tu, vonVorne])
  return <Kontext value={wert}>{children}</Kontext>
}
export const useWelt = () => useContext(Kontext)!
