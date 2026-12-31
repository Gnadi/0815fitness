import anybody from '@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2?url'
import gothic from '@fontsource-variable/special-gothic/files/special-gothic-latin-standard-normal.woff2?url'
import gothicExt from '@fontsource-variable/special-gothic/files/special-gothic-latin-ext-standard-normal.woff2?url'
import boldonse from '@fontsource/boldonse/files/boldonse-latin-400-normal.woff2?url'
import serif from '@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2?url'

// Macht aus dem SVG am Bildschirm ein PNG. Ein SVG, das als Bild geladen wird, darf nichts nachladen, deshalb kommen
// Schriften und Motive als Daten hinein. Alles passiert im Browser, nichts verlässt das Gerät.

const speicher = new Map<string, Promise<string>>()
const alsDaten = (url: string) => {
  let p = speicher.get(url)
  if (!p) {
    p = fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.blob() }).then((b) => new Promise<string>((ok, nein) => {
      const l = new FileReader()
      l.onload = () => ok(l.result as string)
      l.onerror = () => nein(l.error)
      l.readAsDataURL(b)
    }))
    speicher.set(url, p)
  }
  return p
}

const SCHRIFTEN = [
  ['Special Gothic', gothic, 'font-weight:400 700;font-stretch:75% 125%'],
  ['Special Gothic', gothicExt, 'font-weight:400 700;font-stretch:75% 125%;unicode-range:U+0100-02BA,U+1E00-1EFF'],
  ['Anybody', anybody, 'font-weight:100 900;font-stretch:50% 150%'],
  ['Boldonse', boldonse, 'font-weight:400'],
  ['Instrument Serif', serif, 'font-weight:400'],
] as const

export async function alsPng(svg: SVGSVGElement, b: number, h: number): Promise<Blob> {
  const kopie = svg.cloneNode(true) as SVGSVGElement
  kopie.setAttribute('width', String(b))
  kopie.setAttribute('height', String(h))
  await Promise.all([...kopie.querySelectorAll('image')].map(async (i) => i.setAttribute('href', await alsDaten(i.getAttribute('href')!))))
  const genutzt = kopie.outerHTML
  const css = await Promise.all(SCHRIFTEN.filter(([n]) => genutzt.includes(n)).map(async ([n, url, rest]) => `@font-face{font-family:'${n}';${rest};src:url(${await alsDaten(url)}) format('woff2')}`))
  const stil = document.createElementNS('http://www.w3.org/2000/svg', 'style')
  stil.textContent = css.join('')
  kopie.prepend(stil)
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(kopie)], { type: 'image/svg+xml' }))
  try {
    const bild = new Image()
    bild.src = url
    await bild.decode()
    // Safari zeichnet eingebettete Schriften und Bilder erst beim zweiten Mal sicher.
    await new Promise((r) => setTimeout(r, 120))
    const c = document.createElement('canvas')
    c.width = b
    c.height = h
    c.getContext('2d')!.drawImage(bild, 0, 0, b, h)
    return await new Promise((ok, nein) => c.toBlob((x) => (x ? ok(x) : nein(new Error('leer'))), 'image/png'))
  } finally {
    URL.revokeObjectURL(url)
  }
}
