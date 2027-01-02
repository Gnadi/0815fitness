/** Was eine Nacht einbringt und kostet. Realistische Schätzung aus der Recherche, alles netto. */
export interface Nacht {
  gaeste: number
  /** Eintritt samt Umsatzsteuer. */
  eintritt: number
  /** Plätze für den Creator und die Gästeliste. */
  liste: number
  /** Die ersten Buchungen, ebenfalls gratis. */
  frei: number
  /** Je Gast: freiwillige Extras und die Prämie vom Club. */
  extra: number
  bar: number
  sponsor: number
  handyfrei: boolean
}
type Posten = [name: string, euro: number]
const summe = (p: Posten[]) => p.reduce((s, [, e]) => s + e, 0)

export function rechne({ gaeste, eintritt, liste, frei, extra, bar, sponsor, handyfrei }: Nacht) {
  const l = Math.min(gaeste, liste)
  const f = Math.min(gaeste - l, frei)
  const zahlend = gaeste - l - f
  const brutto = zahlend * eintritt
  // Über 200 Gäste wachsen die Kosten je weitere 100.
  const mehr = Math.max(0, gaeste - 200) / 100
  const einnahmen: Posten[] = [['Eintritt ohne Steuer', brutto / 1.2], ['Freiwillige Extras', gaeste * extra], ['Prämie vom Club', gaeste * bar], ['Sponsor', sponsor]]
  const kosten: Posten[] = [
    ['DJ', 400 + 100 * Math.min(mehr, 1) + 50 * Math.max(0, mehr - 1)],
    handyfrei ? ['Handyteam', 313 + 105 * mehr] : ['Ticketkontrolle', 104 + 105 * Math.min(mehr, 1)],
    // 12 % für Einzelabende, Zuschläge von 54 % und 5 % Nebenkosten.
    ['Musikrechte', brutto * 0.12 * 1.54 * 1.05],
    ['Werbung', 250 + 150 * mehr],
    ['Ticketkosten', brutto * 0.0155 + zahlend * 0.25],
    handyfrei ? ['Taschen, Haftpflicht, Reserve', 190 + 55 * mehr] : ['Haftpflicht, Reserve', 110 + 35 * mehr],
  ]
  return { liste: l, frei: f, zahlend, einnahmen, kosten, ein: summe(einnahmen), bleibt: summe(einnahmen) - summe(kosten) }
}

/** Ab wie vielen Gästen sich eine Nacht trägt, oder null. */
export function schwelle(n: Nacht): number | null {
  for (let gaeste = 40; gaeste <= 800; gaeste++) if (rechne({ ...n, gaeste }).bleibt >= 0) return gaeste
  return null
}
