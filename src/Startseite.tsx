import { useEffect, useState, type CSSProperties } from 'react'
import { AutoBild, schildLage, Strasse } from './bausteine/AutoBild'
import { lackStil, musterWagen, setzeAuftritt, useAuftritt, VORGABE, type Auftritt } from './bausteine/auftritt'
import { Gross } from './bausteine/Gross'
import { Kennzeichen, KennzeichenInhalt } from './bausteine/Kennzeichen'
import { Marke } from './bausteine/Marke'
import { Zusage } from './bausteine/Zusage'
import { useDrehauto } from './start/Drehauto'
import { AUTOFARBEN, KLASSEN, MODELLE, modelleVon, type Autofarbe, type Klasse, type Wagen } from './shared/auto'

const QUELLTEXT = 'https://github.com/Gnadi/0815fitness'
const LACKE: [string, string][] = [['#1f3b57', 'Nachtblau'], ['#17493a', 'Tannengrün'], ['#6b1f2a', 'Weinrot'], ['#4a2a55', 'Aubergine'], ['#33383d', 'Graphit']]
/** Beim Öffnen steht das Auto kurz im Dunkeln, dann geht das Dachschild an (1), und von dort breitet sich das Gelb aus (2). */
function useAufgehen() {
  const [stufe, setStufe] = useState<0 | 1 | 2>(0)
  useEffect(() => {
    const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const uhren = [setTimeout(() => setStufe(1), ruhig ? 0 : 450), setTimeout(() => setStufe(2), ruhig ? 0 : 1500)]
    return () => uhren.forEach(clearTimeout)
  }, [])
  return stufe
}

const ZurDemo = () => (
  <div className="tun">
    <a className="knopf haupt" href="/demo?als=fahrer">Demo als Fahrer starten</a>
    <a className="knopf haupt" href="/demo?als=fahrgast">Demo als Fahrgast starten</a>
  </div>
)

/** Erklärt Taxiunternehmen, was taksi ist. Bedienen kann man die App nur in der Demo, hier sind Bilder davon. */
export function Startseite() {
  const auftritt = useAuftritt()
  const stufe = useAufgehen()
  const wagen = musterWagen(auftritt)
  const [schildX, schildY] = schildLage(wagen.modell)
  const dreh = useDrehauto(wagen)
  const weg = dreh.phase !== 'oben'
  const auto = (licht: 'front' | 'an') => <AutoBild wagen={wagen} licht={licht} kennzeichen="L DEMO 1" />

  return (
    <main className="start" ref={dreh.seite} style={lackStil(auftritt.lack)}>
      <section className="buehne" data-licht={stufe === 2 ? 'an' : 'aus'}>
        <div className="wort"><Gross text="taksi" /></div>
        <div className="parkplatz" style={{ '--x': `${schildX * 100}%`, '--y': `${schildY * 100}%`, '--hoch': schildY } as CSSProperties}>
          <div className="strahl" />
          <div className="autostand" ref={dreh.kopf} data-bild={dreh.dreht ? 'aus' : 'an'}>
            <AutoBild wagen={wagen} licht={stufe === 2 ? 'tag' : stufe ? 'an' : 'front'} stufen={['front', 'an', 'tag']} kennzeichen="L DEMO 1" />
          </div>
          {dreh.geht && stufe === 2 && !weg && <div className="griff" {...dreh.griff} />}
          {dreh.geht && stufe === 2 && !weg && <p className="ziehen" data-weg={dreh.gedreht || undefined}>{dreh.laedt ? '3D-Modell lädt …' : <><Pfeile />Zum Drehen am Auto ziehen</>}</p>}
          {dreh.phase === 'unten' && <div className="fort"><p>Dein Taxi parkt ganz unten.</p><button type="button" className="knopf" onClick={() => void dreh.fahre('oben', true)}>Zurückholen</button></div>}
        </div>
        <div className="unten">
          <h1>Die Bestellseite für dein Taxiunternehmen</h1>
          <p>Deine Fahrgäste bestellen am Handy, und bei dir und deinen Fahrern läutet es. Wer zuerst annimmt, fährt. taksi ist gratis.</p>
          <ZurDemo />
          <p className="dazu">Die Demo dauert zwei Minuten und braucht keine Anmeldung. Es kommt kein echtes Taxi.</p>
        </div>
      </section>

      <section className="ablauf" aria-labelledby="ablauf">
        <h2 id="ablauf">So läuft eine Bestellung ab</h2>
        <ol>
          <Moment nr={1} licht={1} handy="Handy vom Fahrgast" titel="Dein Fahrgast bestellt" satz="Er sieht, dass jemand frei ist, wählt sein Ziel und kennt den Preis schon vor der Fahrt.">
            <Gross text="Frei" /><p className="ziel">Hauptplatz nach Hauptbahnhof</p><p className="preis">€ 12,60</p><p className="taste">Bestellen</p>
          </Moment>
          <Moment nr={2} licht={1} handy="Dein Handy" titel="Dein Handy läutet" satz="Es sagt Abholung und Ziel an. Du drückst auf „Annehmen“, dann gehört die Fahrt dir.">
            <p>Neue Fahrt</p><p className="ziel">Hauptplatz nach Hauptbahnhof</p><p className="preis">€ 12,60</p><p className="taste">Annehmen</p>
          </Moment>
          <Moment nr={3} licht={0.55} handy="Handy vom Fahrgast" titel="Dein Fahrgast wartet" satz="Er sieht deinen Namen, dein Auto und wie viele Minuten es noch dauert."><Zusage fix><p className="wer">Ayla kommt.</p><p className="minuten"><b>4</b> min</p><Strasse nah={0.8}>{auto('front')}</Strasse></Zusage></Moment>
          <Moment nr={4} licht={1} handy="Handy vom Fahrgast" titel="Du bist da" satz="Am Kennzeichen erkennt er dein Taxi. Bezahlt wird bei dir im Auto."><Zusage fix><p className="wer">Ayla ist da.</p><Strasse>{auto('an')}</Strasse><Kennzeichen text="L DEMO 1" riesig /></Zusage></Moment>
        </ol>
      </section>

      <Muster auftritt={auftritt} />

      <section className="fragen" aria-labelledby="fragen">
        <h2 id="fragen">Fragen und Antworten</h2>
        <dl>
          <div><dt>Kann ich mein Unternehmen schon anmelden?</dt><dd>Noch nicht, taksi ist im Aufbau. Ausprobieren kannst du es in der Demo mit einem erfundenen Unternehmen. Zum Mitbauen suchen wir ein Taxiunternehmen in Linz mit ein paar Fahrern und einer gemeinsamen Konzession. <a href={`${QUELLTEXT}/issues`}>Schreib uns auf GitHub</a>.</dd></div>
          <div><dt>Was kostet es?</dt><dd>taksi ist gratis, auch Provision verlangen wir keine. Der Fahrgast zahlt bei dir im Auto. Unsere laufenden Kosten sollen Spenden decken.</dd></div>
          <div><dt>Was brauchen meine Fahrgäste?</dt><dd>Ein Handy mit Internet. Sie öffnen deine Seite über einen Link oder einen QR-Code und müssen nichts installieren.</dd></div>
          <div><dt>Können Fahrgäste vorbestellen?</dt><dd>Ja. Sie geben an, wann sie abgeholt werden oder am Ziel sein wollen. Die passende Abholzeit rechnet taksi aus.</dd></div>
          <div><dt>Wie höre ich eine Bestellung?</dt><dd>Dein Handy läutet und sagt Abholung und Ziel an. Annehmen kannst du, sobald du geparkt hast.</dd></div>
          <div><dt>Wer bekommt die Fahrt?</dt><dd>Alle freien Kollegen im Unternehmen sehen sie gleichzeitig, und wer zuerst zusagt, fährt. Danach kannst du die Fahrt noch an Kollegen weitergeben.</dd></div>
          <div><dt>Was ist mit Leuten, die anrufen?</dt><dd>Die können weiter anrufen. Du trägst Abholung und Ziel ein, dann sehen deine Kollegen, dass du besetzt bist.</dd></div>
          <div><dt>Sehen Fahrgäste, wo ich stehe?</dt><dd>Ja, ab dem Zeitpunkt, zu dem du zu ihnen losfährst. Davor bekommen sie eine ungefähre Wartezeit angezeigt.</dd></div>
        </dl>
      </section>
      {weg && (
        <section className="bucht" aria-label="Parkplatz">
          <div><p>Hier parkt dein Taxi.</p><button type="button" className="knopf" disabled={dreh.phase !== 'unten'} onClick={() => void dreh.fahre('oben')}>Wieder nach oben fahren</button></div>
          <div className="luecke"><div className="linien" /><div className="autostand" ref={dreh.bucht} />{dreh.phase === 'unten' && <div className="griff" {...dreh.griff} />}</div>
        </section>
      )}
      <footer><Marke /><p>Freie Software unter der <a href="https://www.gnu.org/licenses/agpl-3.0.html">AGPL</a>, im Aufbau. Alle Namen, Zeiten und Preise auf dieser Seite sind Beispiele. <a href={`${QUELLTEXT}/blob/main/docs/QUELLEN.md`}>Wer die Automodelle und Figuren gebaut hat</a></p><a href={QUELLTEXT}>Quelltext</a><a href="/demo">Zur Demo</a></footer>
      <div className="fahrbahn" ref={dreh.bahn} aria-hidden="true"><svg ref={dreh.tafel} viewBox="0 0 520 120" width="0" height="0"><KennzeichenInhalt text="L DEMO 1" /></svg></div>
    </main>
  )
}

const Pfeile = () => <svg viewBox="0 0 30 14" width="30" height="14" aria-hidden="true"><path d="M8 1 2 7l6 6M22 1l6 6-6 6M2 7h26" fill="none" stroke="currentColor" strokeWidth="2.2" /></svg>

/** Ein Bild vom Handy, zum Anschauen. Vorgelesen werden Titel und Satz. */
const Moment = ({ nr, licht, handy, titel, satz, children }: { nr: number; licht: number; handy: string; titel: string; satz: string; children: React.ReactNode }) => (
  <li>
    <div className="bild" aria-hidden="true"><div style={{ '--stand': `${licht * 100}%` } as CSSProperties} data-licht={licht === 1 ? 'an' : 'aus'}>{children}</div><span>{handy}</span></div>
    <h3><i>{nr}</i>{titel}</h3>
    <p>{satz}</p>
  </li>
)

function Muster({ auftritt }: { auftritt: Auftritt }) {
  const wagen = musterWagen(auftritt)
  const setzeWagen = (neu: Partial<Wagen>) => setzeAuftritt({ ...auftritt, wagen: { ...wagen, ...neu } })
  const klasse = MODELLE[wagen.modell].klasse
  const modelle = modelleVon(klasse)
  const [name, setName] = useState(auftritt.name === VORGABE.name ? '' : auftritt.name)
  return (
    <section className="muster" aria-labelledby="muster">
      <div>
        <h2 id="muster">So sieht es mit deinem Namen und deinem Auto aus</h2>
        <p>Trag hier den Namen ein und wähl Farbe und Auto. Die Demo übernimmt deine Angaben. Gespeichert werden sie nur in deinem Browser.</p>
        <label className="feld"><span>Name deines Unternehmens</span>
          <input maxLength={32} value={name} placeholder={VORGABE.name} autoComplete="off" onChange={(e) => { setName(e.target.value); setzeAuftritt({ ...auftritt, name: e.target.value }) }} />
        </label>
        <h3>Farbe der Seite</h3>
        <div className="lacke" role="group" aria-label="Farbe der Seite">
          {LACKE.map(([hex, farbe]) => <button key={hex} type="button" aria-pressed={auftritt.lack === hex} aria-label={farbe} title={farbe} style={{ background: hex }} onClick={() => setzeAuftritt({ ...auftritt, lack: hex })} />)}
          <label>Eigene<input type="color" value={auftritt.lack} onChange={(e) => setzeAuftritt({ ...auftritt, lack: e.target.value })} /></label>
        </div>
        <h3>Dein Auto</h3>
        <div className="formen" role="group" aria-label="Fahrzeugklasse">
          {(Object.keys(KLASSEN) as Klasse[]).map((k) => <button key={k} type="button" aria-pressed={klasse === k} onClick={() => { if (k !== klasse) setzeWagen({ modell: modelleVon(k)[0] }) }}>{KLASSEN[k].name}</button>)}
        </div>
        {modelle.length > 1 && (
          <div className="modelle" role="group" aria-label="Modell">
            {modelle.map((modell) => <button key={modell} type="button" aria-pressed={wagen.modell === modell} onClick={() => setzeWagen({ modell })}><Strasse><AutoBild wagen={{ modell, farbe: wagen.farbe }} licht="front" /></Strasse>{MODELLE[modell].name}</button>)}
          </div>
        )}
        <div className="lacke" role="group" aria-label="Autofarbe">
          {(Object.keys(AUTOFARBEN) as Autofarbe[]).map((farbe) => <button key={farbe} type="button" aria-pressed={wagen.farbe === farbe} aria-label={AUTOFARBEN[farbe].name} title={AUTOFARBEN[farbe].name} style={{ background: AUTOFARBEN[farbe].hex }} onClick={() => setzeWagen({ farbe })} />)}
        </div>
      </div>
      <a className="tuer" href="/demo?als=fahrgast"><small>Beispiel</small><AutoBild wagen={wagen} licht="tag" kennzeichen="L DEMO 1" /><b>{auftritt.name}</b><span>Demo mit deinen Angaben starten</span></a>
    </section>
  )
}
