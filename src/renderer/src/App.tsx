import { useEffect, useRef, useState } from 'react'
import type { AuthState, UpdaterStatus, WaOverview } from '@shared/types'
import Scene3D, { type Fx } from './three/Scene3D'
import { lerFx, salvarFx } from './fx'
import logo from './assets/logo.png'
import { resumoWa, ToastProvider, useAction } from './lib'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Conexao from './pages/Conexao'
import Contatos from './pages/Contatos'
import Campanhas from './pages/Campanhas'
import Separacao from './pages/Separacao'
import Configuracoes from './pages/Configuracoes'

export type Page = 'dashboard' | 'conexao' | 'contatos' | 'separacao' | 'campanhas' | 'config'

const NAV: { id: Page; label: string }[] = [
  { id: 'dashboard', label: 'Visão Geral' },
  { id: 'campanhas', label: 'Campanhas' },
  { id: 'conexao', label: 'Conexão' },
  { id: 'contatos', label: 'Contatos' },
  { id: 'separacao', label: 'Separação' },
  { id: 'config', label: 'Configurações' }
]

export default function App() {
  const [auth, setAuth] = useState<AuthState>({ state: 'checking' })
  const [wa, setWa] = useState<WaOverview>({ provider: 'baileys', connections: [], online: 0 })
  const [signal, setSignal] = useState(0)
  const [version, setVersion] = useState('')
  const [upd, setUpd] = useState<UpdaterStatus>({ state: 'idle' })
  const [fx, setFxState] = useState<Fx>(lerFx)
  const setFx = (v: Fx) => {
    salvarFx(v)
    setFxState(v)
  }
  const signedIn = auth.state === 'signedIn'

  useEffect(() => {
    window.api.appVersion().then(setVersion)
    window.api.updater.status().then(setUpd)
    window.api.auth.state().then(setAuth)
    const offs = [
      window.api.auth.onChange(setAuth),
      window.api.wa.onStatus(setWa),
      window.api.campaigns.onSent(() => setSignal((s) => s + 1)),
      window.api.updater.onStatus(setUpd)
    ]
    return () => offs.forEach((f) => f())
  }, [])

  useEffect(() => {
    document.body.className = `fx-${fx}`
  }, [fx])

  useEffect(() => {
    if (signedIn) window.api.wa.status().then(setWa).catch(() => {})
  }, [signedIn])

  return (
    <ToastProvider>
      <Scene3D connected={signedIn && wa.online > 0} signal={signal} fx={fx} />
      {signedIn ? (
        <Shell auth={auth} wa={wa} signal={signal} version={version} upd={upd} fx={fx} setFx={setFx} />
      ) : (
        <Login auth={auth} version={version} upd={upd} />
      )}
    </ToastProvider>
  )
}

function Shell(props: {
  auth: AuthState
  wa: WaOverview
  signal: number
  version: string
  upd: UpdaterStatus
  fx: Fx
  setFx: (v: Fx) => void
}) {
  const { auth, wa, signal, version, upd, fx, setFx } = props
  const [page, setPage] = useState<Page>('dashboard')
  const [scrolled, setScrolled] = useState(false)
  const [sentPulse, setSentPulse] = useState(false)
  const contentRef = useRef<HTMLElement>(null)
  const run = useAction()
  const resumo = resumoWa(wa)
  const initial = ((auth.name || auth.email || 'U').trim()[0] || 'U').toUpperCase()

  useEffect(() => {
    if (signal <= 0) return
    setSentPulse(true)
    const t = setTimeout(() => setSentPulse(false), 850)
    return () => clearTimeout(t)
  }, [signal])

  const navigate = (next: Page) => {
    setPage(next)
    contentRef.current?.scrollTo({ top: 0 })
    setScrolled(false)
  }

  return (
    <div className="app-shell">
      <header className={`topbar ${scrolled ? 'scrolled' : ''}`}>
        <div className="topbar-left">
          <button className="brand-lockup" onClick={() => navigate('dashboard')} title="Ir para Visão Geral">
            <img src={logo} className="brand-mark" alt="Logo" />
            <span className="brand-title">Sistema de Disparo</span>
          </button>

          <nav className="topnav">
            {NAV.map((n) => (
              <button key={n.id} className={page === n.id ? 'active' : ''} onClick={() => navigate(n.id)}>
                {n.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="topbar-right">
          {upd.state === 'downloading' && <span className="upd">Atualizando… {upd.percent ?? 0}%</span>}
          {upd.state === 'ready' && (
            <button className="btn primary sm" onClick={() => window.api.updater.install()}>
              Atualizar v{upd.version}
            </button>
          )}

          <button
            className={`pill ${resumo.state} ${sentPulse ? 'dispatching' : ''}`}
            onClick={() => navigate('conexao')}
            title={resumo.detalhe ? `${resumo.label} (${resumo.detalhe})` : resumo.label}
          >
            <span className="dot" />
            <span>{sentPulse ? 'Disparo enviado' : resumo.label}</span>
          </button>

          <div className="profile-box">
            <button className="profile-trigger" onClick={() => navigate('config')} title="Conta e configurações">
              <span className="profile-avatar">{initial}</span>
              <span className="profile-name">{auth.name || auth.email}</span>
            </button>
            <button className="icon-btn" title="Sair da conta" onClick={() => run(() => window.api.auth.logout())}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main ref={contentRef} className="content" onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 12)}>
        {upd.state === 'ready' && (
          <div className="update-banner">
            <span>
              Nova versão <b>v{upd.version}</b> pronta para instalar.
            </span>
            <button className="btn primary sm" onClick={() => window.api.updater.install()}>
              Reiniciar e atualizar
            </button>
          </div>
        )}
        <div key={page} className="page-stage">
          {page === 'dashboard' && <Dashboard wa={wa} go={navigate} signal={signal} fx={fx} />}
          {page === 'conexao' && <Conexao wa={wa} />}
          {page === 'contatos' && <Contatos admin={!!auth.admin} />}
          {page === 'separacao' && <Separacao go={navigate} />}
          {page === 'campanhas' && <Campanhas wa={wa} />}
          {page === 'config' && <Configuracoes upd={upd} version={version} auth={auth} fx={fx} setFx={setFx} />}
        </div>
      </main>
    </div>
  )
}
