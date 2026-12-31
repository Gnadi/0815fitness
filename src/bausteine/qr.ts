import qrcode from 'qrcode-generator'

/** Ein SVG-Pfad (ein Quadrat pro dunklem Modul) und die Kantenlänge in Modulen, ohne Rand. Aus Semmelpost übernommen. */
export function qrPfad(text: string): { d: string; groesse: number } {
  const qr = qrcode(0, 'M')
  qr.addData(text, 'Byte')
  qr.make()
  const n = qr.getModuleCount()
  let d = ''
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`
  return { d, groesse: n }
}
