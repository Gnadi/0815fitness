import { useState, type CSSProperties } from 'react'
import { AutoBild } from './bausteine/AutoBild'
import { lackStil, musterWagen, setzeAuftritt, useAuftritt, VORGABE, type Auftritt } from './bausteine/auftritt'
import { Gross } from './bausteine/Gross'
import { Kennzeichen } from './bausteine/Kennzeichen'
import { Marke } from './bausteine/Marke'
import { Zusage } from './bausteine/Zusage'
import { ort, route } from './demo/karte-daten'
import { AUTOFARBEN, FORMEN, type Autofarbe, type Form, type Wagen } from './shared/auto'
import { abholungFuer, aufViertel } from './shared/verteilung'
import { alsEingabe, ausEingabe, MINUTE, uhrzeit, wandzeit } from './shared/zeit'

const QUELLTEXT = 'https://github.com/Gnadi/0815fitness'
const LACKE: [string, string][] = [['#1f3b57', 'Nachtblau'], ['#17493a', 'Tannengrün'], ['#6b1f2a', 'Weinrot'], ['#4a2a55', 'Aubergine'], ['#33383d', 'Graphit']]
/** 05:00 bis 23:45 in Viertelstunden. */
const UHRZEITEN = Array.from({ length: 76 }, (_, i) => `${String(5 + Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`)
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
          <p aria-live="polite">{an ? <><b>Licht an:</b> Jemand ist frei.</> : <><b>Licht aus:</b> Alle unterwegs, wieder frei gegen {wieder}.</>} <span>Das ist ein Beispiel, echte Taxis kannst du hier noch nicht bestellen.</span></p>
        </div>
        <div className="unten">
          <div>
            <h1>Die Bestellseite für dein Taxiunternehmen</h1>
            <p>Deine Fahrgäste sehen, ob gerade jemand frei ist, und bestellen zum Fixpreis. Für dich ist taksi gratis.</p>
          </div>
          <div className="tun">
            <button type="button" className="kippe" role="switch" aria-checked={an} onClick={() => setAn(!an)}><i aria-hidden="true" /><span><b>Du bist der Fahrer.</b>{an ? 'Schalte das Licht aus.' : 'Schalte das Licht wieder ein.'}</span></button>
            <a className="knopf haupt" href="/demo?ab=hauptplatz">Als Fahrgast bestellen</a>
          </div>
        </div>
      </section>

      <section className="ablauf" aria-labelledby="ablauf">
        <h2 id="ablauf">Was dein Fahrgast nach dem Bestellen sieht</h2>
        <ol>
          <Moment licht={0} titel="Gesendet" satz="Deine freien Fahrer haben die Bestellung am Handy und können zusagen."><Zusage fix={false}><p>Sobald jemand zusagt, steht hier der Name.</p></Zusage></Moment>
          <Moment licht={0} titel="Fix" satz="Ayla hat angenommen. Der Fahrgast sieht ihren Namen und ihr Auto."><Zusage fix><h3>Ayla hat zugesagt.</h3><AutoBild wagen={wagen} /></Zusage></Moment>
          <Moment licht={0.55} titel="Unterwegs" satz="Während das Auto näher kommt, füllt sich der Bildschirm mit Gelb."><Zusage fix><h3>Ayla kommt.</h3><p className="minuten"><b>4</b> min</p><AutoBild wagen={wagen} /></Zusage></Moment>
          <Moment licht={1} titel="Da" satz="Der Bildschirm ist ganz gelb und zeigt groß das Kennzeichen."><Zusage fix><h3>Ayla ist da.</h3><AutoBild wagen={wagen} an /><Kennzeichen text="L DEMO 1" riesig /></Zusage></Moment>
        </ol>
      </section>

      <Rechner />
      <Muster auftritt={auftritt} />

      <section className="fragen" aria-labelledby="fragen">
        <h2 id="fragen">Fragen und Antworten</h2>
        <dl>
          <div><dt>Was kostet es?</dt><dd>taksi ist gratis, auch Provision verlangen wir keine. Der Fahrgast zahlt bei dir im Auto. Unsere laufenden Kosten sollen Spenden decken.</dd></div>
          <div><dt>Wie höre ich eine Bestellung?</dt><dd>Dein Handy läutet und sagt Abholung und Ziel an. Annehmen kannst du, sobald das Auto steht.</dd></div>
          <div><dt>Wer bekommt die Fahrt?</dt><dd>Alle freien Kollegen im Unternehmen sehen sie gleichzeitig, und wer zuerst zusagt, fährt. Danach kannst du die Fahrt noch an Kollegen weitergeben.</dd></div>
          <div><dt>Was ist mit Leuten, die anrufen?</dt><dd>Die können weiter anrufen. Du trägst Abholung und Ziel ein, dann sehen deine Kollegen, dass du besetzt bist.</dd></div>
          <div><dt>Sehen Fahrgäste, wo ich stehe?</dt><dd>Ja, ab dem Zeitpunkt, zu dem du zu ihnen losfährst. Davor bekommen sie eine ungefähre Wartezeit angezeigt.</dd></div>
          <div><dt>Kann ich morgen anfangen?</dt><dd>Leider nein, taksi ist noch ein Prototyp mit einem erfundenen Betrieb. Zum Mitbauen suchen wir ein Taxiunternehmen in Linz mit ein paar Fahrern und einer gemeinsamen Konzession. <a href={`${QUELLTEXT}/issues`}>Schreib uns auf GitHub</a>.</dd></div>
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
        <h2 id="rechner">Wann muss das Taxi da sein?</h2>
        <p>Fahrgäste können angeben, wann sie am Ziel sein müssen. taksi rechnet Fahrzeit und zehn Minuten Reserve zurück und schlägt eine Abholzeit vor.</p>
        <label className="feld"><span>Ich muss dort sein um</span>
          {/* Das Zeitfeld des Browsers zeigt je nach Gerät „09:00 AM“. Hier steht die Uhrzeit überall gleich. */}
          <select value={alsEingabe(termin).slice(11)} onChange={(e) => { const t = ausEingabe(`${alsEingabe(termin).slice(0, 10)}T${e.target.value}`); if (t !== null) setTermin(t) }}>
            {UHRZEITEN.map((t) => <option key={t}>{t}</option>)}
          </select>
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
        <h2 id="muster">Probier es mit deinem Namen und deinem Auto</h2>
        <p>Die Startseite und die Demo übernehmen deine Angaben sofort, und in der Demo fährt Ayla deinen Wagen. Gespeichert wird alles in deinem Browser.</p>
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
