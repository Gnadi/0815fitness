import { useState } from 'react'
import { Link } from 'react-router'
import { Karte } from '../bausteine/Karte'
import { useWelt } from '../demo/laden'
import { t } from '../locales'
import { GENRES, type Genre } from '../shared/lineup'

type Folge = 'beliebt' | 'neu' | 'bald'

export function Plakatwand() {
  const { w } = useWelt()
  const [folge, setFolge] = useState<Folge>('beliebt')
  const [genre, setGenre] = useState<Genre | ''>('')
  const ende = (id: string | null) => w.termine.find((x) => x.id === id)?.endetAm ?? Infinity
  const offen = w.lineups.filter((l) => l.status === 'offen')
  const da = GENRES.filter((g) => offen.some((l) => l.genres.includes(g)))
  const liste = offen.filter((l) => !genre || l.genres.includes(genre)).sort((a, b) => (
    folge === 'neu' ? b.eingereichtAm - a.eingereichtAm : (folge === 'bald' ? ende(a.terminId) - ende(b.terminId) : 0) || b.stimmen.length - a.stimmen.length))
  const fix = w.lineups.filter((l) => l.status === 'erreicht' || l.status === 'geplant')
  return (
    <div className="block seite">
      <h1>{t('wand.titel')}</h1>
      <p className="vorspann">{t('wand.text')}</p>
      <div className="filter">
        <div className="wahl" role="group" aria-label={t('wand.sortieren')}>{(['beliebt', 'neu', 'bald'] as const).map((x) => <button key={x} type="button" aria-pressed={folge === x} onClick={() => setFolge(x)}>{t(`wand.${x}`)}</button>)}</div>
        <label className="auswahl"><span className="unsichtbar">{t('wand.genre')}</span>
          <select value={genre} onChange={(e) => setGenre(e.target.value as Genre | '')}><option value="">{t('wand.genre')}: {t('wand.alle')}</option>{da.map((g) => <option key={g}>{g}</option>)}</select>
        </label>
      </div>
      {liste.length ? <div className="wand">{liste.map((l) => <Karte key={l.id} l={l} />)}</div> : <p>{t('wand.leer')} <Link to="/erstellen">{t('wand.leer_knopf')}</Link></p>}
      {fix.length > 0 && <><h2>{t('wand.fix')}</h2><div className="wand">{fix.map((l) => <Karte key={l.id} l={l} />)}</div></>}
    </div>
  )
}
