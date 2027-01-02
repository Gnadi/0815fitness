import type { CSSProperties } from 'react'
import { uhr } from '../bausteine/zeitText'
import { BETREIBER, SEITEN, VORSCHAU, WARTELISTE } from '../config/betreiber'
import { NACHTSCHICHT } from '../demo/beispiele'
import { t } from '../locales'
import { Marke } from '../marke/Marke'
import { aufFarbe, kontrast, palette, TINTE } from '../plakat/farben'
import { Plakat } from '../plakat/Plakat'
import { GRENZEN, type Inhalt } from '../shared/lineup'
import { timetable } from '../shared/nacht'
import { STIL_IDS, type StilId } from '../shared/stile'

// Ein Plakat begleitet die ganze Seite. Die Seite entsteht beim Bauen als fertiges HTML (scripts/landing/vorbau.ts), im
// Browser läuft davon kein React. Erst wenn jemand einen Namen eintippt oder bei den Stilen ankommt, zeichnet lebendig.tsx die Inseln neu.

const DATUM = '2027-04-17'
const ZIEL = 150
/** So sieht das Plakat aus, bis der Stil dran ist. */
const ANFANG: StilId = 'haende'

/** Das Line-up der Seite, mit dem eingetippten Namen als Headliner. */
function lineup(name: string): Inhalt {
  const neu = name.trim().replace(/\s+/g, ' ')
  const rest = NACHTSCHICHT.artists.slice(1).filter((a) => a.name.toLocaleLowerCase('de-AT') !== neu.toLocaleLowerCase('de-AT'))
  return { ...NACHTSCHICHT, crew: [''], artists: [{ name: neu || NACHTSCHICHT.artists[0].name, headliner: true }, ...rest] }
}

/**
 * Das Plakat in jedem Zustand. Das fertige liegt unten, die früheren darüber und verschwinden beim Scrollen der Reihe nach.
 * Von selbst wechselt der Stil nur einmal. Hat jemand einen ausgesucht, gilt er von Anfang an.
 */
export function Stapel({ name = '', stil }: { name?: string; stil?: StilId }) {
  const fertig: Inhalt = { ...lineup(name), ...(stil && { stil, farbe: 0 }) }
  const anfang: Inhalt = { ...fertig, stil: stil ?? ANFANG, farbe: 0 }
  const frueher: Inhalt[] = [
    { ...anfang, titel: '', artists: fertig.artists.slice(0, 1) },
    { ...anfang, titel: '', artists: fertig.artists.slice(0, 3) },
    anfang,
    fertig,
  ]
  return (
    <>
      <Plakat inhalt={fertig} datum={DATUM} findetStatt className="l-fertig" />
      {frueher.map((x, k) => <div key={k} className={`l-ebene l-ebene-${k + 1}`} aria-hidden="true"><Plakat inhalt={x} /></div>).reverse()}
    </>
  )
}

/** Die fünf Stile zum Antippen. Kommt erst beim Hinscrollen dazu, damit die Bilder der Stile nicht jeder laden muss. */
export function Stile({ name = '', stil = NACHTSCHICHT.stil, waehle }: { name?: string; stil?: StilId; waehle: (s: StilId) => void }) {
  const i = lineup(name)
  return (
    <>
      <p id="stile">{t('landing.stile')}</p>
      <div role="group" aria-labelledby="stile">
        {STIL_IDS.map((s) => <button key={s} type="button" aria-pressed={s === stil} onClick={() => waehle(s)}><Plakat inhalt={{ ...i, stil: s, farbe: 0 }} /><span>{t(`stil.${s}`)}</span></button>)}
      </div>
    </>
  )
}

export function Logo({ name = '' }: { name?: string }) {
  return <Marke zeile namen={name.trim() ? lineup(name).artists.map((a) => a.name) : undefined} />
}

export function Abend({ name = '' }: { name?: string }) {
  return <>{timetable(lineup(name).artists, DATUM, '21:00', '03:00').map((b) => <li key={b.artist.name} className={b.artist.headliner ? 'l-haupt' : ''}><time>{uhr(b.von)}</time><span>{b.artist.name}</span></li>)}</>
}

/** Die Farben der Seite. Alle kommen von Plakaten, in der Mitte und am Schluss vom ausgesuchten Stil. */
export function farben(stil?: StilId) {
  const f = palette(stil ?? NACHTSCHICHT.stil, 0)
  return {
    '--anfang': palette(stil ?? ANFANG, 0).grund, '--auf-anfang': aufFarbe(palette(stil ?? ANFANG, 0).grund),
    '--grund': f.grund, '--auf-grund': aufFarbe(f.grund), '--laut': f.laut, '--auf-laut': aufFarbe(f.laut),
    // Auf dem Band steht dunkle Schrift, im Abend steht diese Farbe auf fast Schwarz.
    '--hell': kontrast(TINTE, f.laut) >= 4.5 ? f.laut : kontrast(TINTE, f.grund) >= 4.5 ? f.grund : f.tinte,
  }
}
const FEST = { '--rot': palette('haende', 0).grund, '--rosa': palette('chrom', 0).grund, '--gelb': palette('echo', 0).laut, '--dunkel': palette('echo', 0).tinte }
export const seitenfarben = { ...FEST, ...farben() } as CSSProperties

export function Landing() {
  return (
    <div className="landing" style={seitenfarben}>
      <a className="sprung" href="#inhalt">{t('kopf.sprung')}</a>
      <main id="inhalt" tabIndex={-1}>
        <div className="l-geschichte">
          <div className="l-raster">
            <div className="l-logo" data-insel="logo"><Logo /></div>
            <section className="l-held">
              <h1>{t('start.titel')}</h1>
              <p>{t('landing.text', { ort: BETREIBER.ort, ziel: ZIEL })}</p>
              <form action={SEITEN.demo} method="get" className="l-form">
                <label htmlFor="artist">{t('start.feld')}</label>
                <div>
                  <input id="artist" name="artist" maxLength={GRENZEN.artist} autoComplete="off" autoCapitalize="words" enterKeyHint="go" placeholder={t('start.beispiel')} />
                  <button type="submit" className="knopf">{t('landing.demo')}</button>
                </div>
              </form>
              <p className="klein">{t('landing.stand')}{WARTELISTE && <> <a href="#warteliste">{t('landing.zur_liste')}</a></>}</p>
            </section>
            <div className="l-plakat"><div className="l-stapel" data-insel="plakat"><Stapel /></div></div>
            <ol className="l-schritte">
              {([2, 3, 4, 5] as const).map((k) => <li key={k} className={`l-schritt-${k}`}><div><h2>{t(`landing.s${k}`, { ziel: ZIEL })}</h2><p>{t(`landing.s${k}t`, { ziel: ZIEL })}</p>{k === 3 && <div className="l-stile" data-insel="stile" />}</div></li>)}
            </ol>
          </div>
          <div className="l-band" aria-hidden="true"><p><span className="l-zahl" />{t('landing.band', { ziel: ZIEL })}</p><Marke zeile /></div>
        </div>

        <section className="l-nacht">
          <h2>{t('landing.abend')}</h2>
          <p>{t('landing.abend_text')}</p>
          <p className="l-hinweis">{t('plakat.musik_von')}</p>
          <ol className="l-zeiten" data-insel="abend"><Abend /></ol>
          <p className="l-hinweis">{t('nacht.ab_ende', { uhr: '03:00' })}. {t('plakat.hinweis')}.</p>
        </section>

        <section className="l-preis">
          <h2>{t('landing.preis')} <span>{t('landing.zehn')}</span></h2>
          <ul>{([1, 2, 3] as const).map((k) => <li key={k}><h3>{t(`landing.p${k}`)}</h3><p>{t(`landing.p${k}t`)}</p>{k === 3 && WARTELISTE && <p><a href="#warteliste">{t('landing.zur_liste')}</a></p>}</li>)}</ul>
        </section>

        {WARTELISTE && <section className="l-liste" id="warteliste">
          <h2>{t('liste.titel')}</h2>
          <p>{t('liste.text', { ort: BETREIBER.ort })}</p>
          <form action="/api/warteliste" method="post" className="l-form" data-warteliste>
            <label htmlFor="mail">{t('liste.feld')}</label>
            <div>
              <input id="mail" name="mail" type="email" required maxLength={254} autoComplete="email" enterKeyHint="send" placeholder={t('liste.beispiel')} />
              <button type="submit" className="knopf">{t('liste.knopf')}</button>
            </div>
            {/* Für Menschen unsichtbar. Programme füllen es aus und verraten sich damit. */}
            <label className="l-falle" aria-hidden="true">{t('liste.falle')}<input name="website" tabIndex={-1} autoComplete="off" /></label>
          </form>
          <p className="l-meldung" role="status" tabIndex={-1} hidden />
          <p className="klein">{t('liste.info')} {!VORSCHAU && <a href="/datenschutz">{t('liste.recht')}</a>}</p>
        </section>}

        <section className="l-fragen">
          <h2>{t('landing.fragen')}</h2>
          <div>{([1, 2, 3, 4, 5, 6] as const).map((k) => <details key={k} open={k === 1}><summary>{t(`landing.f${k}`, { ziel: ZIEL })}</summary><p>{t(k === 6 && WARTELISTE ? 'landing.a6_liste' : `landing.a${k}`, { ort: BETREIBER.ort })}</p></details>)}</div>
        </section>

        <section className="l-schluss">
          <h2>{t('landing.schluss')}</h2>
          <p>{t('landing.schluss_text')}</p>
          <a className="knopf knopf-gross" href={SEITEN.demo} data-demo>{t('landing.demo')}</a>
        </section>
      </main>
      <footer className="l-fuss"><p>{t('landing.fuss')}{WARTELISTE && !VORSCHAU && <> <a href="/datenschutz">{t('liste.recht')}</a></>}</p></footer>
    </div>
  )
}
