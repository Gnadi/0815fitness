import { describe, expect, it } from 'vitest'
import { falte, hausnummern, lies, liesGemeinden, luftlinie, naechsteAdresse, sucheAdresse, sucheGemeinde } from './adressen'
import gemeindenText from '../adressen/gemeinden.txt?raw'
import linzText from '../adressen/linz.txt?raw'
import umlandText from '../adressen/umland.txt?raw'

const linz = lies(linzText)
const umland = lies(umlandText)
const strassen = [...linz.strassen, ...umland.strassen]
const suche = (text: string) => sucheAdresse(strassen, text).map(({ strasse: s, stelle }) => `${s.name} ${stelle === undefined ? '?' : s.nummern[stelle]}, ${s.gemeinde}`)

describe('Adressverzeichnis', () => {
  it('enthält Linz und beide Nachbarbezirke mit Stichtag', () => {
    expect(linz.stichtag).toMatch(/^\d\d\.\d\d\.\d{4}$/)
    expect(new Set(linz.strassen.map((s) => s.gemeinde))).toEqual(new Set(['Linz']))
    expect(strassen.reduce((n, s) => n + s.nummern.length, 0)).toBeGreaterThan(95_000)
    for (const s of strassen) for (let i = 0; i < s.nummern.length; i++) {
      if (!(s.lng[i] > 13.7 && s.lng[i] < 14.8 && s.lat[i] > 47.9 && s.lat[i] < 48.7)) throw new Error(`${s.name} ${s.nummern[i]} liegt falsch`)
    }
  })

  it('gleicht Schreibweisen an', () => {
    expect(falte('Göthestr.')).toEqual(falte('GOETHESTRASSE'))
    expect(falte('Dr.-Karl-Renner-Straße')).toEqual(['dr', 'karl', 'renner', 'str'])
  })

  it.each(['Landstraße 12', 'landstr 12', '12 Landstraße Linz', 'LANDSTRASSE 12 4020', 'Landstr. 12, Linz'])('findet %s', (text) => {
    expect(suche(text)[0]).toBe('Landstraße 12, Linz')
  })

  it('findet Straßen im Umland über den Ort und mitten im Wort', () => {
    expect(suche('ruflinger leond')[0]).toBe('Ruflinger Straße ?, Leonding')
    expect(suche('karl renner traun').some((x) => x.startsWith('Dr. Karl Renner-Straße') && x.endsWith('Traun'))).toBe(true)
  })

  it('nennt gleichnamige Straßen in allen Orten, die genaue Nummer zuerst', () => {
    expect(suche('ruflinger 1').slice(0, 2).sort()).toEqual(['Ruflinger Straße 1, Leonding', 'Ruflinger Straße 1, Pasching'])
  })

  it('zeigt die Straße, wenn es die Hausnummer nicht gibt, und nichts bei Unsinn', () => {
    expect(suche('Landstraße 999')[0]).toBe('Landstraße ?, Linz')
    expect(suche('xyzxyz')).toEqual([])
    expect(suche('a')).toEqual([])
    expect(suche('Linz')).not.toContain('Landstraße ?, Linz')
  })

  it('stellt die genaue Hausnummer vor längere', () => {
    const landstr = linz.strassen.find((s) => s.name === 'Landstraße')!
    expect(landstr.nummern[hausnummern(landstr, '1')[0].stelle]).toBe('1')
  })

  it('nennt zu einem Punkt die nächste Adresse', () => {
    const treffer = naechsteAdresse(strassen, { lng: 14.28685, lat: 48.30602 })!
    expect(`${treffer.strasse.name} ${treffer.strasse.nummern[treffer.stelle]}`).toBe('Hauptplatz 1')
    expect(treffer.meter).toBeLessThan(5)
    expect(naechsteAdresse(strassen, { lng: 16.37, lat: 48.21 })!.meter).toBeGreaterThan(100_000)
  })

  it('kennt alle Gemeinden für weite Fahrten', () => {
    const gemeinden = liesGemeinden(gemeindenText)
    expect(gemeinden.length).toBeGreaterThan(2000)
    expect(sucheGemeinde(gemeinden, 'wels')[0]).toMatchObject({ name: 'Wels', land: 'Oberösterreich' })
    const [linzMitte, salzburg] = ['Linz', 'Salzburg'].map((n) => gemeinden.find((g) => g.name === n)!)
    expect(Math.round(luftlinie(linzMitte, salzburg) / 1000)).toBeGreaterThan(100)
    expect(Math.round(luftlinie(linzMitte, salzburg) / 1000)).toBeLessThan(118)
  })
})
