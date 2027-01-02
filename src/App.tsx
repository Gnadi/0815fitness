import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { Rahmen } from './bausteine/Rahmen'
import { Laden } from './demo/laden'
import { Nichts } from './seiten/Nichts'
import { Start } from './seiten/Start'

const Erstellen = lazy(() => import('./seiten/Erstellen').then((m) => ({ default: m.Erstellen })))
const Plakatwand = lazy(() => import('./seiten/Plakatwand').then((m) => ({ default: m.Plakatwand })))
const Nacht = lazy(() => import('./seiten/Nacht').then((m) => ({ default: m.Nacht })))
const Ich = lazy(() => import('./seiten/Ich').then((m) => ({ default: m.Ich })))
const Einlass = lazy(() => import('./seiten/Einlass').then((m) => ({ default: m.Einlass })))
const Club = lazy(() => import('./seiten/Club').then((m) => ({ default: m.Club })))
const SoGehts = lazy(() => import('./seiten/SoGehts').then((m) => ({ default: m.SoGehts })))

export function App({ wunsch = '' }: { wunsch?: string }) {
  return (
    <Laden wunsch={wunsch}>
      <Rahmen>
        <Suspense fallback={<div className="warten" />}>
          <Routes>
            <Route path="/" element={<Start />} />
            <Route path="/erstellen" element={<Erstellen />} />
            <Route path="/plakatwand" element={<Plakatwand />} />
            <Route path="/nacht/:id" element={<Nacht />} />
            <Route path="/ich" element={<Ich />} />
            <Route path="/einlass" element={<Einlass />} />
            <Route path="/club" element={<Club />} />
            <Route path="/so-gehts" element={<SoGehts />} />
            <Route path="*" element={<Nichts />} />
          </Routes>
        </Suspense>
      </Rahmen>
    </Laden>
  )
}
