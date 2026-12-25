import { describe, expect, it } from 'vitest'
import lage from '../autos/lage.json'
import { alsWagen, AUTOFARBEN, AUTOLICHTER, beschreibe, KLASSEN, MODELLE, modelleVon, type Klasse } from './auto'

describe('Automodelle', () => {
  it('hat zu jedem Modell und jeder Farbe ein Bild je Licht', () => {
    const da = Object.keys(import.meta.glob('../autos/*.avif')).map((p) => p.replace('../autos/', '')).sort()
    const soll = Object.keys(MODELLE).flatMap((modell) => Object.keys(AUTOFARBEN).flatMap((farbe) => AUTOLICHTER.map((licht) => `${modell}-${farbe}-${licht}.avif`))).sort()
    expect(da).toEqual(soll)
  })

  it('kennt zu jedem Modell, wo Kennzeichen und Dachschild im Bild sitzen', () => {
    expect(Object.keys(lage).sort()).toEqual(Object.keys(MODELLE).sort())
    for (const { tafel, schild } of Object.values(lage)) for (const wert of [...tafel.flat(), ...schild]) { expect(wert).toBeGreaterThan(0); expect(wert).toBeLessThan(1) }
  })

  it('hat in jeder Klasse mindestens ein Modell', () => {
    for (const klasse of Object.keys(KLASSEN) as Klasse[]) expect(modelleVon(klasse).length).toBeGreaterThan(0)
  })

  it('beschreibt Farbe und Klasse in einem Satzteil', () => {
    expect(beschreibe({ modell: 'kleinkombi', farbe: 'silber' })).toBe('Silberner Kombi')
    expect(beschreibe({ modell: 'elektro', farbe: 'weiss' })).toBe('Weiße Limousine')
    expect(beschreibe({ modell: 'suv', farbe: 'beige' })).toBe('Beiger SUV')
    expect(beschreibe({ modell: 'oberklasse', farbe: 'beige' })).toBe('Beige Limousine')
  })

  it('nimmt aus dem Speicher nur bekannte Autos, auch in der alten Schreibweise', () => {
    expect(alsWagen({ modell: 'kleinvan', farbe: 'rot' })).toEqual({ modell: 'kleinvan', farbe: 'rot' })
    for (const form of ['limousine', 'kombi', 'van', 'suv']) expect(alsWagen({ form, farbe: 'rot' })).toEqual({ modell: form, farbe: 'rot' })
    for (const roh of [null, undefined, 'van', {}, { modell: 'van' }, { modell: 'toString', farbe: 'rot' }, { modell: 'van', farbe: 'lila' }]) expect(alsWagen(roh)).toBeUndefined()
  })
})
