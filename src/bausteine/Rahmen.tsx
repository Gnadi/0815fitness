import { useEffect, useRef, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { SEITEN, VORSCHAU } from '../config/betreiber'
import { naechsterSchritt } from '../demo/anleitung'
import { useWelt } from '../demo/laden'
import { holeLineup, type Rolle } from '../demo/welt'
import { t } from '../locales'
import { Marke } from '../marke/Marke'
import { jetztText } from './zeitText'

function Kopf() {
  const { w } = useWelt()
  const neu = w.post.filter((p) => !p.gelesen).length
  const { pathname } = useLocation()
  // Das Logo zeigt das Line-up, um das es gerade geht.
  const nacht = pathname.startsWith('/nacht/') ? holeLineup(w, pathname.slice(7)) : undefined
  const namen = (nacht ?? (pathname === '/' || pathname === '/erstellen' ? w.entwurf : undefined))?.artists.map((a) => a.name)
  return (
    <header className="kopf">
      <Link to="/" className="marke"><Marke namen={namen} /></Link>
      <nav aria-label={t('kopf.navigation')}>
        <NavLink to="/plakatwand">{t('kopf.wand')}</NavLink>
        <NavLink to="/ich">{t('kopf.ich')}{neu > 0 && <span className="zahl" aria-label={t('kopf.neu', { count: neu })}>{neu}</span>}</NavLink>
        <Link to="/erstellen" className="knopf knopf-klein"><span className="nur-breit">{t('kopf.bauen')}</span><span className="nur-schmal">{t('kopf.bauen_kurz')}</span></Link>
      </nav>
    </header>
  )
}

const ZIEL: Record<Rolle, string> = { gast: '/', einlass: '/einlass', club: '/club' }

/** Steuerung des Showcase am unteren Rand. Sie gehört nicht zur App und fällt in der echten Version weg. */
function Demoleiste() {
  const { w, tu, vonVorne } = useWelt()
  const weiter = useNavigate()
  const { pathname } = useLocation()
  const s = naechsterSchritt(w)
  const ansicht: Rolle = pathname === '/einlass' ? 'einlass' : pathname === '/club' ? 'club' : 'gast'
  const da = !!s.nach && s.nach.split('?')[0] === pathname && !s.aktion
  const los = () => {
    if (s.rolle && s.rolle !== w.rolle) tu({ art: 'rolle', rolle: s.rolle })
    if (s.aktion) tu(s.aktion)
    if (s.nach) weiter(s.nach)
  }
  return (
    <aside className="demo" aria-label={t('demo.leiste')}>
      <div className="demo-innen">
        <p className="demo-satz" aria-live="polite">{t(`demo.schritt.${s.id}` as 'demo.schritt.neu', s.werte)}</p>
        {!da && <button type="button" className="demo-weiter" onClick={los}>{t(`demo.knopf.${s.id}`)}</button>}
        <div className="demo-rollen" role="group" aria-label={t('demo.rolle')}>
          {(['gast', 'einlass', 'club'] as const).map((r) => (
            <button key={r} type="button" aria-pressed={ansicht === r} onClick={() => { tu({ art: 'rolle', rolle: r }); weiter(ZIEL[r]) }}>{t(`demo.${r}`)}</button>
          ))}
        </div>
        <div className="demo-uhr">
          <span>{jetztText(w.jetzt)}</span>
          <button type="button" onClick={() => tu({ art: 'tag' })}>{t('demo.tag')}</button>
          <button type="button" onClick={() => { if (VORSCHAU || confirm(t('demo.wirklich'))) { vonVorne(); weiter('/') } }}>{t('demo.von_vorne')}</button>
        </div>
        <p className="demo-name"><a href={SEITEN.start}>{t('demo.website')}</a> {t('demo.name')}</p>
      </div>
    </aside>
  )
}

function Fuss() {
  const { vonVorne } = useWelt()
  const weiter = useNavigate()
  return (
    <footer className="fuss">
      <p>{t('fuss.hinweis')}</p>
      <p><button type="button" className="textknopf" onClick={() => { if (VORSCHAU || confirm(t('demo.wirklich'))) { vonVorne(); weiter('/') } }}>{t('demo.neu')}</button></p>
      <p><a href={SEITEN.start}>{t('demo.website')}</a><Link to="/plakatwand">{t('fuss.wand')}</Link><Link to="/so-gehts">{t('fuss.sogehts')}</Link></p>
    </footer>
  )
}

export function Rahmen({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const haupt = useRef<HTMLElement>(null)
  const erste = useRef(true)
  useEffect(() => {
    if (erste.current) { erste.current = false; return }
    window.scrollTo(0, 0)
    haupt.current?.focus({ preventScroll: true })
  }, [pathname])
  const personal = pathname === '/einlass' || pathname === '/club'
  return (
    <>
      <a className="sprung" href="#inhalt">{t('kopf.sprung')}</a>
      {!personal && <Kopf />}
      <main id="inhalt" ref={haupt} tabIndex={-1}>{children}</main>
      {!personal && <Fuss />}
      <Demoleiste />
    </>
  )
}
