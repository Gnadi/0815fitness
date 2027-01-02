import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from '../../api/warteliste'

const schicke = (felder: Record<string, string>, kopf: Record<string, string> = {}) =>
  POST(new Request('https://creators.test/api/warteliste', { method: 'POST', headers: { accept: 'application/json', ...kopf }, body: new URLSearchParams(felder) }))

describe('Warteliste', () => {
  const brevo = vi.fn<typeof fetch>()
  let ip = 0
  const von = () => ({ 'x-real-ip': `10.0.0.${++ip}` })
  beforeEach(() => {
    brevo.mockReset().mockResolvedValue(new Response('{}', { status: 201 }))
    vi.stubGlobal('fetch', brevo)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv('BREVO_API_KEY', 'probe').stubEnv('BREVO_LISTE', '3').stubEnv('BREVO_VORLAGE', '7')
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

  it('lässt Brevo eine Bestätigung schicken', async () => {
    expect((await schicke({ mail: ' anna@beispiel.at ' }, von())).status).toBe(200)
    const [adresse, mit] = brevo.mock.calls[0]
    expect(adresse).toBe('https://api.brevo.com/v3/contacts/doubleOptinConfirmation')
    expect(JSON.parse(String(mit?.body))).toEqual({ email: 'anna@beispiel.at', includeListIds: [3], templateId: 7, redirectionUrl: 'https://creators.test/warteliste' })
  })
  it('weist falsche Adressen ab', async () => {
    for (const mail of ['', 'anna', 'anna@beispiel', 'a b@beispiel.at', 'a@b.at,c@d.at', `${'a'.repeat(250)}@b.at`]) expect((await schicke({ mail }, von())).status).toBe(400)
    expect(brevo).not.toHaveBeenCalled()
  })
  it('täuscht Programmen Erfolg vor und lässt fremde Seiten nicht herein', async () => {
    expect((await schicke({ mail: 'bot@beispiel.at', website: 'x' }, von())).status).toBe(200)
    expect((await schicke({ mail: 'a@beispiel.at' }, { ...von(), 'sec-fetch-site': 'cross-site' })).status).toBe(403)
    expect(brevo).not.toHaveBeenCalled()
  })
  it('ist ohne Schlüssel geschlossen', async () => {
    vi.stubEnv('BREVO_API_KEY', '')
    expect((await schicke({ mail: 'a@beispiel.at' }, von())).status).toBe(503)
  })
  it('schickt an eine Adresse höchstens fünf Mal in zehn Minuten', async () => {
    const stand = []
    for (let k = 0; k < 6; k++) stand.push((await schicke({ mail: k % 2 ? 'Oft@beispiel.at' : 'oft@beispiel.at' }, von())).status)
    expect(stand).toEqual([200, 200, 200, 200, 200, 429])
  })
  it('meldet Fehler von Brevo, ohne die Adresse ins Protokoll zu schreiben', async () => {
    brevo.mockResolvedValueOnce(new Response('{"code":"unauthorized","message":"geheim@beispiel.at"}', { status: 401 }))
    expect((await schicke({ mail: 'geheim@beispiel.at' }, von())).status).toBe(502)
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('geheim@')
  })
  it('leitet ohne JavaScript auf eine Seite weiter', async () => {
    const gut = await schicke({ mail: 'ohne@beispiel.at' }, { ...von(), accept: 'text/html' })
    expect([gut.status, gut.headers.get('location')]).toEqual([303, '/warteliste#post'])
    expect((await schicke({ mail: 'x' }, { ...von(), accept: 'text/html' })).headers.get('location')).toBe('/warteliste#fehler')
  })
})
