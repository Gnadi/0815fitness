import { useState, type CSSProperties } from 'react'
import { AutoBild } from './bausteine/AutoBild'
import { lackStil, musterWagen, setzeAuftritt, useAuftritt, VORGABE, type Auftritt } from './bausteine/auftritt'
import { Gross } from './bausteine/Gross'
import { Marke } from './bausteine/Marke'
import { Kennzeichen, Zusage } from './bausteine/Zusage'
import { ort, route } from './demo/karte-daten'
import { AUTOFARBEN, FORMEN, type Autofarbe, type Form, type Wagen } from './shared/auto'
import { abholungFuer, aufViertel } from './shared/verteilung'
import { alsEingabe, ausEingabe, MINUTE, uhrzeit, wandzeit } from './shared/zeit'

const QUELLTEXT = 'https://github.com/Gnadi/0815fitness'
const LACKE: [string, string][] = [['#1f3b57', 'Nachtblau'], ['#17493a', 'Tannengrün'], ['#6b1f2a', 'Weinrot'], ['#4a2a55', 'Aubergine'], ['#33383d', 'Graphit']]
const TERMINE = [['klinikum', 'Kepler Uniklinikum'], ['pluscity', 'PlusCity'], ['flughafen', 'Flughafen Linz']] as const

/** Die Startseite ist selbst ein Dachschild: Wer den Schalter umlegt, sieht, was seine Fahrgäste sehen. */
export function Startseite() {
  const auftritt = useAuftritt()
  const [an, setAn] = useState(true)
  const wagen = musterWagen(auftritt)
  const [wieder] = useState(() => uhrzeit(aufViertel(Date.now() + 20 * MINUTE)))

  return (
    <main className="start" data-licht={an ? 'an' : 'aus'} style={lackStil(auftritt.lack)}>
      <section className="buehne" data-licht={an ? 'an' : 'aus'}>
        <div className="licht" style={{ transform: `translateY(${an ? 0 : 100}%)` }} />
        <header><a href={QUELLTEXT}>Quelltext</a></header>
        <div className="wort">
          <Gross text="taksi" />
          <AutoBild wagen={wagen} an={an} />
          <p aria-live="polite">{an ? <><b>Licht an:</b> Jemand ist frei.</> : <><b>Licht aus:</b> Alle unterwegs, wieder frei gegen {wieder}.</>} <span>Ein Beispiel, hier kommt kein echtes Taxi.</span></p>
        </div>
        <div className="unten">
          <div>
            <h1><span>Kein Auto suchen.</span> <span>Eine Zusage bekommen.</span></h1>
            <p>taksi ist die Bestellseite für Taxiunternehmen, bei der das Dachschild den ganzen Bildschirm füllt.</p>
          </div>
          <div className="tun">
            <button type="button" className="kippe" role="switch" aria-checked={an} onClick={() => setAn(!an)}><i aria-hidden="true" /><span><b>Du bist der Fahrer.</b>{an ? 'Schalte das Licht aus.' : 'Schalte das Licht wieder ein.'}</span></button>
            <a className="knopf haupt" href="/demo?ab=hauptplatz">Als Fahrgast bestellen</a>
          </div>
        </div>
      </section>

      <section className="ablauf" aria-labelledby="ablauf">
        <h2 id="ablauf">Vier Momente, und bei jedem ist klar, ob jemand kommt.</h2>
        <ol>
          <Moment licht={0} titel="Gesendet" satz="Noch hat niemand zugesagt. Der Rahmen bleibt leer."><Zusage fix={false}><p>Hier steht gleich ein Name.</p></Zusage></Moment>
          <Moment licht={0} titel="Fix" satz="Ein Mensch sagt zu. Erst jetzt siehst du, wer kommt und mit welchem Auto."><Zusage fix><h3>Ayla hat zugesagt.</h3><AutoBild wagen={wagen} /></Zusage></Moment>
          <Moment licht={0.55} titel="Unterwegs" satz="Das Licht steigt, je näher das Auto kommt."><Zusage fix><h3>Ayla kommt.</h3><p className="minuten"><b>4</b> min</p><AutoBild wagen={wagen} /></Zusage></Moment>
          <Moment licht={1} titel="Da" satz="Alles leuchtet, auch das Schild am Dach. Das Kennzeichen steht groß da."><Zusage fix><h3>Ayla ist da.</h3><AutoBild wagen={wagen} an /><Kennzeichen text="L DEMO 1" /></Zusage></Moment>
        </ol>
      </section>

      <Rechner />
      <Muster auftritt={auftritt} />

      <section className="fragen" aria-labelledby="fragen">
        <h2 id="fragen">Was Taxler zuerst fragen</h2>
        <dl>
          <div><dt>Was kostet es?</dt><dd>Nichts. Keine Provision, keine Gebühr je Fahrt. Bezahlt wird bei dir im Auto. Laufende Kosten sollen Spenden decken.</dd></div>
          <div><dt>Wie höre ich eine Bestellung?</dt><dd>Mit Gong und Ansage: woher, wohin. Solange das Auto rollt, gibt es am Bildschirm nichts zu drücken.</dd></div>
          <div><dt>Wer bekommt die Fahrt?</dt><dd>Alle freien Kollegen im Unternehmen sehen sie gleichzeitig. Wer zuerst zusagt, fährt. Weitergeben geht auch danach noch.</dd></div>
          <div><dt>Und die Leute, die anrufen?</dt><dd>Rufen weiter an. Du trägst Abholung und Ziel ein, und das Team weiß, dass du besetzt bist.</dd></div>
          <div><dt>Sehen Fahrgäste, wo ich stehe?</dt><dd>Erst, wenn du zu ihnen losfährst. Vorher gibt es nur grobe Wartezeiten.</dd></div>
          <div><dt>Kann ich morgen anfangen?</dt><dd>Noch nicht. Das hier ist ein Prototyp mit erfundenem Betrieb. Wir suchen ein Taxiunternehmen in Linz mit ein paar Fahrern und einer gemeinsamen Konzession, das mitbaut. <a href={`${QUELLTEXT}/issues`}>Schreib uns auf GitHub</a>.</dd></div>
        </dl>
      </section>
      <footer><Marke /><p>Freie Software unter der <a href="https://www.gnu.org/licenses/agpl-3.0.html">AGPL</a>, im Aufbau. Alle Namen, Zeiten und Preise auf dieser Seite sind Beispiele.</p><a href="/demo?ab=hauptplatz">Zur Klick-Demo</a></footer>
    </main>
  )
}

const Moment = ({ licht, titel, satz, children }: { licht: number; titel: string; satz: string; children: React.ReactNode }) => (
  <li style={{ '--stand': `${licht * 100}%` } as CSSProperties} data-licht={licht === 1 ? 'an' : 'aus'}>
    <div className="feldbild">{children}</div>
    <h3>{titel}</h3>
    <p>{satz}</p>
  </li>
)

/** „Ich muss um neun dort sein“: Aus dem Termin wird die Abholzeit, für jedes Ziel eine andere. */
function Rechner() {
  const [termin, setTermin] = useState(() => {
    const w = wandzeit(Date.now() + 24 * 60 * MINUTE)
    return ausEingabe(`${w.jahr}-${String(w.monat).padStart(2, '0')}-${String(w.tag).padStart(2, '0')}T09:00`)!
  })
  return (
    <section className="rechner" aria-labelledby="rechner">
      <div>
        <h2 id="rechner">Sag, wann du dort sein musst.</h2>
        <p>Taxi-Apps zeigen zuerst Autos auf einer Karte. Hier nennst du einfach den Termin. taksi rechnet Fahrzeit und zehn Minuten Reserve ab, und schon steht da, wann du abgeholt wirst.</p>
        <label className="feld"><span>Ich muss dort sein um</span>
          <input type="time" required value={alsEingabe(termin).slice(11)} onChange={(e) => { const t = ausEingabe(`${alsEingabe(termin).slice(0, 10)}T${e.target.value}`); if (t !== null) setTermin(t) }} />
        </label>
      </div>
      <ul aria-live="polite">
        {TERMINE.map(([id, name]) => <li key={id}><span>{name}<small>ab {ort('hauptplatz').name}, {Math.ceil(route('hauptplatz', id).dauer / MINUTE)} min Fahrt</small></span><b>{uhrzeit(abholungFuer(termin, route('hauptplatz', id).dauer))}</b></li>)}
      </ul>
    </section>
  )
}

function Muster({ auftritt }: { auftritt: Auftritt }) {
  const wagen = musterWagen(auftritt)
  const setzeWagen = (neu: Partial<Wagen>) => setzeAuftritt({ ...auftritt, wagen: { ...wagen, ...neu } })
  const [name, setName] = useState(auftritt.name === VORGABE.name ? '' : auftritt.name)
  return (
    <section className="muster" aria-labelledby="muster">
      <div>
        <h2 id="muster">Das Licht ist für alle gleich. Der Lack gehört dir.</h2>
        <p>Gib deinem Betrieb Namen, Farbe und Auto. Die ganze Seite und die Demo übernehmen alles sofort, dort fährt Ayla deinen Wagen. Es bleibt nur in deinem Browser.</p>
        <label className="feld"><span>Name deines Unternehmens</span>
          <input maxLength={32} value={name} placeholder={VORGABE.name} autoComplete="off" onChange={(e) => { setName(e.target.value); setzeAuftritt({ ...auftritt, name: e.target.value }) }} />
        </label>
        <h3>Farbe der Seite</h3>
        <div className="lacke" role="group" aria-label="Farbe der Seite">
          {LACKE.map(([hex, farbe]) => <button key={hex} type="button" aria-pressed={auftritt.lack === hex} aria-label={farbe} title={farbe} style={{ background: hex }} onClick={() => setzeAuftritt({ ...auftritt, lack: hex })} />)}
          <label>Eigene<input type="color" value={auftritt.lack} onChange={(e) => setzeAuftritt({ ...auftritt, lack: e.target.value })} /></label>
        </div>
        <h3>Dein Auto</h3>
        <div className="formen" role="group" aria-label="Autoform">
          {(Object.keys(FORMEN) as Form[]).map((form) => <button key={form} type="button" aria-pressed={wagen.form === form} onClick={() => setzeWagen({ form })}>{FORMEN[form]}</button>)}
        </div>
        <div className="lacke" role="group" aria-label="Autofarbe">
          {(Object.keys(AUTOFARBEN) as Autofarbe[]).map((farbe) => <button key={farbe} type="button" aria-pressed={wagen.farbe === farbe} aria-label={AUTOFARBEN[farbe].name} title={AUTOFARBEN[farbe].name} style={{ background: AUTOFARBEN[farbe].hex }} onClick={() => setzeWagen({ farbe })} />)}
        </div>
      </div>
      <a className="tuer" href="/demo?ab=hauptplatz"><small>Muster</small><AutoBild wagen={wagen} an /><b>{auftritt.name}</b><span>In der Demo öffnen</span></a>
    </section>
  )
}
