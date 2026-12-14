import { useEffect, useState } from 'react'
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
  { id: 'dashboard', label: 'Início' },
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
      <div className="cinema-vignette" />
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
  const run = useAction()
  const resumo = resumoWa(wa)
  const initial = ((auth.name || auth.email || 'U').trim()[0] || 'U').toUpperCase()

  return (
    <div className="nf-app">
      <header className={`nf-header ${scrolled ? 'scrolled' : ''}`}>
        <div className="nf-header-left">
          <button className="nf-brand" onClick={() => setPage('dashboard')} title="Voltar ao Início">
            <img src={logo} className="logo-badge" alt="Logo da Empresa" />
            <div className="nf-wordmark">
              <strong>DISPARO</strong>
              {version && <small>v{version}</small>}
            </div>
          </button>

          <nav className="nf-nav">
            {NAV.map((n) => (
              <button key={n.id} className={page === n.id ? 'active' : ''} onClick={() => setPage(n.id)}>
                {n.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="nf-header-right">
          {upd.state === 'downloading' && <span className="upd">Baixando v{upd.version ?? ''}… {upd.percent ?? 0}%</span>}
          {upd.state === 'ready' && (
            <button className="btn primary sm" onClick={() => window.api.updater.install()}>
              ⟳ Atualizar v{upd.version}
            </button>
          )}

          <button
            className={`pill ${resumo.state}`}
            onClick={() => setPage('conexao')}
            title={resumo.detalhe ? `${resumo.label} (${resumo.detalhe})` : resumo.label}
          >
            <span className="dot" />
            <span>{resumo.label}</span>
          </button>

          <div className="nf-profile">
            <span className="nf-avatar" onClick={() => setPage('config')} title="Configurações da conta">
              {initial}
            </span>
            <div className="nf-profile-info" onClick={() => setPage('config')}>
              <b>{auth.name || auth.email}</b>
              <small>{auth.admin ? 'Administrador' : 'Operador'}</small>
            </div>
            <button className="icon-btn logout-btn" title="Sair da conta" onClick={() => run(() => window.api.auth.logout())}>
              ⎋
            </button>
          </div>
        </div>
      </header>

      <main className="content" onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 16)}>
        {upd.state === 'ready' && (
          <div className="update-banner">
            <span>
              ⟳ Nova versão <b>v{upd.version}</b> pronta para instalar.
            </span>
            <button className="btn primary" onClick={() => window.api.updater.install()}>
              Atualizar agora
            </button>
          </div>
        )}
        {page === 'dashboard' && <Dashboard wa={wa} go={setPage} signal={signal} fx={fx} />}
        {page === 'conexao' && <Conexao wa={wa} />}
        {page === 'contatos' && <Contatos admin={!!auth.admin} />}
        {page === 'separacao' && <Separacao go={setPage} />}
        {page === 'campanhas' && <Campanhas wa={wa} />}
        {page === 'config' && <Configuracoes upd={upd} version={version} auth={auth} fx={fx} setFx={setFx} />}
      </main>
    </div>
  )
}
