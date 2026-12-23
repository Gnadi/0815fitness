/** Das Taxischild am Dach. Es leuchtet, wenn jemand frei ist – das ist die eine Regel dieser Oberfläche. */
export function Dachschild({ an, text = 'taksi', gross = false }: { an: boolean; text?: string; gross?: boolean }) {
  return (
    <span className={`dachschild${an ? ' an' : ''}${gross ? ' gross' : ''}`} aria-hidden="true">
      <span className="glas">{text}</span>
      <span className="fuss" />
    </span>
  )
}
