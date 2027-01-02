// Läuft bei Vercel als Funktion. Trägt niemanden selbst ein, sondern lässt Brevo eine E-Mail mit Bestätigungslink schicken.
// Erst der Klick darauf setzt die Adresse auf die Liste. Einrichten: docs/WARTELISTE.md. Diese Datei importiert absichtlich nichts.

const BREVO = 'https://api.brevo.com/v3/contacts/doubleOptinConfirmation'
const FENSTER = 10 * 60_000
const HOECHSTENS = 5

// Gilt nur je laufender Instanz und bremst einfache Wiederholungen. Die feste Grenze setzt die Firewall von Vercel.
const versuche = new Map<string, number[]>()
function zuOft(wer: string): boolean {
  const jetzt = Date.now()
  for (const [k, z] of versuche) if (jetzt - z[z.length - 1] > FENSTER) versuche.delete(k)
  const zeiten = [...(versuche.get(wer) ?? []).filter((z) => jetzt - z < FENSTER), jetzt]
  versuche.set(wer, zeiten.slice(-HOECHSTENS - 1))
  return zeiten.length > HOECHSTENS
}

export async function POST(anfrage: Request): Promise<Response> {
  const json = anfrage.headers.get('accept')?.includes('application/json') ?? false
  const antwort = (status: number) => json
    ? Response.json({ ok: status === 200 }, { status, headers: { 'Cache-Control': 'no-store' } })
    : new Response(null, { status: 303, headers: { Location: `/warteliste#${status === 200 ? 'post' : 'fehler'}`, 'Cache-Control': 'no-store' } })

  if (anfrage.headers.get('sec-fetch-site') === 'cross-site') return antwort(403)
  const roh = await anfrage.text()
  if (roh.length > 2000) return antwort(400)
  const felder = new URLSearchParams(roh)
  // Das Feld „website“ ist unsichtbar. Wer es ausfüllt, ist ein Programm und soll nicht merken, dass nichts passiert.
  if (felder.get('website')) return antwort(200)
  const mail = (felder.get('mail') ?? '').trim()
  if (mail.length > 254 || !/^[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[^\s@<>"(),;:.]{2,}$/.test(mail)) return antwort(400)

  const { BREVO_API_KEY: schluessel, BREVO_LISTE: liste, BREVO_VORLAGE: vorlage } = process.env
  if (!schluessel || !Number(liste) || !Number(vorlage)) return antwort(503)
  const ip = anfrage.headers.get('x-real-ip') ?? 'unbekannt'
  if (zuOft(`ip ${ip}`) || zuOft(`mail ${mail.toLowerCase()}`)) return antwort(429)

  try {
    const r = await fetch(BREVO, {
      method: 'POST',
      headers: { 'api-key': schluessel, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: mail, includeListIds: [Number(liste)], templateId: Number(vorlage), redirectionUrl: new URL('/warteliste', anfrage.url).href }),
      signal: AbortSignal.timeout(8000),
    })
    if (r.ok) return antwort(200)
    // Die Adresse kommt nie ins Protokoll.
    const { code } = await r.json().catch(() => ({})) as { code?: string }
    console.error('Brevo lehnt ab', r.status, code)
  } catch (e) {
    console.error('Brevo nicht erreichbar', e instanceof Error ? e.name : '')
  }
  return antwort(502)
}
