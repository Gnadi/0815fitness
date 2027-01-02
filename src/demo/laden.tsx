import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { mitArtist } from '../seiten/erstellen/regeln'
import { neueWelt, VERSION } from './daten'
import { handle, type Aktion, type Welt } from './welt'

const SCHLUESSEL = 'creators-showcase'

/** `wunsch` ist ein Name von der Landingpage. Er kommt als Erster auf den Entwurf. */
function lade(wunsch: string): Welt {
  const w = gespeichert()
  const entwurf = mitArtist(w.entwurf, wunsch)
  return entwurf === w.entwurf ? w : handle(w, { art: 'entwurf', inhalt: entwurf })
}

function gespeichert(): Welt {
  try {
    const w = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? 'null') as Welt | null
    if (w?.version === VERSION) return w
  } catch { /* gesperrter Speicher oder kaputter Stand: neu anfangen */ }
  return neueWelt(Date.now())
}

const Kontext = createContext<{ w: Welt; tu: (a: Aktion) => void; vonVorne: () => void } | null>(null)

export function Laden({ children, wunsch = '' }: { children: ReactNode; wunsch?: string }) {
  const [w, setze] = useState(() => lade(wunsch))
  useEffect(() => {
    try { localStorage.setItem(SCHLUESSEL, JSON.stringify(w)) } catch { /* ohne Speicher gilt der Stand bis zum Neuladen */ }
  }, [w])
  const tu = useCallback((a: Aktion) => setze((alt) => handle(alt, a)), [])
  const vonVorne = useCallback(() => setze(neueWelt(Date.now())), [])
  const wert = useMemo(() => ({ w, tu, vonVorne }), [w, tu, vonVorne])
  return <Kontext value={wert}>{children}</Kontext>
}
export const useWelt = () => useContext(Kontext)!
