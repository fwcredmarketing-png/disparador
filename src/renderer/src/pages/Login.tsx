import { useEffect, useState } from 'react'
import type { AuthState, UpdaterStatus } from '@shared/types'
import logo from '../assets/logo.png'
import loginVideo from '../assets/login-bg.mp4'
import { errMsg } from '../lib'

export default function Login({ auth, version, upd }: { auth: AuthState; version: string; upd: UpdaterStatus }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [videoReady, setVideoReady] = useState(false)
  const [muted, setMuted] = useState(true)
  const [videoSrc, setVideoSrc] = useState(() => (window.location.protocol === 'file:' ? '' : loginVideo))

  // No instalador (.exe / app.asar), converte para blob em memória para reprodução contínua sem falha de leitura
  useEffect(() => {
    if (window.location.protocol !== 'file:') return
    let objectUrl = ''
    let active = true
    fetch(loginVideo)
      .then((r) => r.blob())
      .then((b) => {
        if (!active) return
        objectUrl = URL.createObjectURL(b)
        setVideoSrc(objectUrl)
      })
      .catch(() => {
        if (active) setVideoSrc(loginVideo)
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [])

  const submit = async () => {
    if (!email.trim() || !password) return setError('Informe seu e-mail e sua senha.')
    setBusy(true)
    setError('')
    try {
      await window.api.auth.login(email, password)
    } catch (e) {
      setError(errMsg(e))
    } finally {
      setBusy(false)
    }
  }

  const retry = async () => {
    setBusy(true)
    await window.api.auth.retry().finally(() => setBusy(false))
  }

  return (
    <div className="login-screen">
      <div className="login-video-bg" aria-hidden="true">
        {videoSrc && (
          <video
            className={`login-video ${videoReady ? 'ready' : ''}`}
            src={videoSrc}
            autoPlay
            loop
            muted={muted}
            playsInline
            preload="auto"
            disablePictureInPicture
            onLoadedData={() => setVideoReady(true)}
          />
        )}
        <div className="login-video-scrim" />
      </div>

      <header className="login-topbar">
        <div className="brand-lockup">
          <img src={logo} className="brand-mark" alt="Logo" />
          <span className="brand-title">Sistema de Disparo</span>
        </div>
      </header>

      <div className="login-stage">
        <section className="login-card">
          <div className="login-head">
            <h1>Entrar</h1>
            <p>Acesse com o e-mail e a senha da sua conta.</p>
          </div>

          {auth.state === 'checking' && (
            <div className="login-checking">
              <span className="spinner sm" />
              <span>Verificando sessão…</span>
            </div>
          )}

          {auth.state === 'notConfigured' && (
            <div className="tip warn">
              Falta configurar a chave pública do Supabase neste aplicativo (<code>src/main/config.ts</code>).
            </div>
          )}

          {auth.state === 'error' && (
            <div className="stack">
              <div className="tip warn">{auth.error}</div>
              <button className="btn primary block lg" onClick={retry} disabled={busy}>
                Tentar novamente
              </button>
            </div>
          )}

          {auth.state === 'signedOut' && (
            <form
              className="login-form"
              onSubmit={(e) => {
                e.preventDefault()
                submit()
              }}
            >
              <label>
                E-mail
                <input
                  type="email"
                  autoFocus
                  autoComplete="username"
                  placeholder="nome@empresa.com.br"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>

              <label>
                Senha
                <div className="pass-field">
                  <input
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Digite sua senha"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  {password.length > 0 && (
                    <button
                      type="button"
                      className="pass-toggle"
                      onClick={() => setShowPass((v) => !v)}
                      tabIndex={-1}
                    >
                      {showPass ? 'Ocultar' : 'Mostrar'}
                    </button>
                  )}
                </div>
              </label>

              {(error || auth.error) && <div className="login-alert">{error || auth.error}</div>}

              <button className="btn primary block lg" type="submit" disabled={busy}>
                {busy ? 'Entrando…' : 'Entrar'}
              </button>
            </form>
          )}

          {upd.state === 'ready' && (
            <button className="btn block" onClick={() => window.api.updater.install()}>
              Atualizar para v{upd.version}
            </button>
          )}

          <footer className="login-foot">
            <span>Acesso exclusivo para membros autorizados</span>
            {version && <span>v{version}</span>}
          </footer>
        </section>
      </div>

      <button
        type="button"
        className="login-sound-btn"
        onClick={() => setMuted((m) => !m)}
        title={muted ? 'Ativar áudio do vídeo' : 'Silenciar áudio do vídeo'}
      >
        {muted ? (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <line x1="23" y1="9" x2="17" y2="15" />
            <line x1="17" y1="9" x2="23" y2="15" />
          </svg>
        ) : (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
          </svg>
        )}
        <span>{muted ? 'Som desligado' : 'Som ligado'}</span>
      </button>
    </div>
  )
}
