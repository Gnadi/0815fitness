import { describe, expect, it } from 'vitest'
import { alsWagen, AUTOFARBEN, FORMEN } from './auto'

describe('Automodelle', () => {
  it('hat zu jeder Form und Farbe ein Bild mit und ohne Licht', () => {
    const da = Object.keys(import.meta.glob('../autos/*.webp')).map((p) => p.replace('../autos/', '')).sort()
    const soll = Object.keys(FORMEN).flatMap((form) => Object.keys(AUTOFARBEN).flatMap((farbe) => ['an', 'aus'].map((licht) => `${form}-${farbe}-${licht}.webp`))).sort()
    expect(da).toEqual(soll)
  })

  it('nimmt aus dem Speicher nur bekannte Autos', () => {
    expect(alsWagen({ form: 'van', farbe: 'rot' })).toEqual({ form: 'van', farbe: 'rot' })
    for (const roh of [null, undefined, 'van', {}, { form: 'van' }, { form: 'toString', farbe: 'rot' }, { form: 'van', farbe: 'lila' }]) expect(alsWagen(roh)).toBeUndefined()
  })
})
