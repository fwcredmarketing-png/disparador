import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { ConnectionState, WaOverview } from '@shared/types'

/** Remove o prefixo técnico do Electron das mensagens de erro. */
export const errMsg = (e: unknown): string =>
  String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

export const fmtPhone = (p: string): string => {
  const m = p.match(/^55(\d{2})(\d{4,5})(\d{4})$/)
  return m ? `+55 (${m[1]}) ${m[2]}-${m[3]}` : `+${p}`
}

/** Resumo de todas as conexões para o cabeçalho (cor do ponto + texto). */
export function resumoWa(wa: WaOverview): { state: ConnectionState; label: string; detalhe?: string } {
  if (wa.online > 0) {
    const on = wa.connections.find((c) => c.state === 'connected')
    return {
      state: 'connected',
      label: wa.online === 1 ? 'Conectado' : `${wa.online} números conectados`,
      detalhe: wa.online === 1 && on?.me ? `+${on.me}` : undefined
    }
  }
  if (wa.connections.some((c) => c.state === 'qr' && c.pairingCode)) return { state: 'qr', label: 'Aguardando o código' }
  if (wa.connections.some((c) => c.state === 'qr')) return { state: 'qr', label: 'Aguardando QR Code' }
  if (wa.connections.some((c) => c.state === 'connecting')) return { state: 'connecting', label: 'Conectando…' }
  return { state: 'disconnected', label: 'Desconectado' }
}

export const fmtDate = (t?: number): string => (t ? new Date(t).toLocaleString('pt-BR') : '—')

/** Contador numérico suave (transição fluida ao carregar ou atualizar métricas). */
export function AnimatedNumber({ value, duration = 520 }: { value?: number | null; duration?: number }) {
  const [display, setDisplay] = useState<number | null>(value ?? null)
  const prevRef = useRef<number>(value ?? 0)

  useEffect(() => {
    if (value === null || value === undefined) {
      setDisplay(null)
      return
    }
    if (document.body.classList.contains('fx-desligado')) {
      prevRef.current = value
      setDisplay(value)
      return
    }
    const from = prevRef.current
    const to = value
    prevRef.current = to
    if (from === to) {
      setDisplay(to)
      return
    }
    let raf = 0
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplay(Math.round(from + (to - from) * eased))
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])

  if (display === null) return <>—</>
  return <>{display.toLocaleString('pt-BR')}</>
}

type Toast = { id: number; text: string; kind: 'ok' | 'err' | 'info'; leaving?: boolean }
type ToastFn = (text: string, kind?: Toast['kind']) => void

interface ActionBus {
  push: ToastFn
  begin: () => void
  end: () => void
}

const ToastCtx = createContext<ActionBus>({
  push: () => {},
  begin: () => {},
  end: () => {}
})

export const useToast = (): ToastFn => useContext(ToastCtx).push

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([])
  const [busyCount, setBusyCount] = useState(0)

  const begin = useCallback(() => setBusyCount((n) => n + 1), [])
  const end = useCallback(() => setBusyCount((n) => Math.max(0, n - 1)), [])

  const push = useCallback<ToastFn>((text, kind = 'info') => {
    const id = Date.now() + Math.random()
    setList((l) => [...l, { id, text, kind }])
    setTimeout(() => {
      setList((l) => l.map((t) => (t.id === id ? { ...t, leaving: true } : t)))
      setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), 240)
    }, 4200)
  }, [])

  // Efeito tátil de onda (ripple) em qualquer botão .btn ou aba clicada
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (document.body.classList.contains('fx-desligado')) return
      const target = (e.target as HTMLElement | null)?.closest('.btn') as HTMLElement | null
      if (!target || (target as HTMLButtonElement).disabled) return
      const rect = target.getBoundingClientRect()
      const ripple = document.createElement('span')
      ripple.className = 'btn-ripple'
      const size = Math.max(rect.width, rect.height) * 1.9
      ripple.style.width = `${size}px`
      ripple.style.height = `${size}px`
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`
      target.appendChild(ripple)
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true })
      setTimeout(() => ripple.remove(), 600)
    }
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [])

  return (
    <ToastCtx.Provider value={{ push, begin, end }}>
      <div className={`top-action-bar ${busyCount > 0 ? 'active' : ''}`} aria-hidden="true">
        <i />
      </div>
      {children}
      <div className="toasts">
        {list.map((t) => (
          <div key={t.id} className={`toast ${t.kind} ${t.leaving ? 'leaving' : ''}`}>
            <span className="toast-ico" aria-hidden="true">
              {t.kind === 'ok' ? '✓' : t.kind === 'err' ? '!' : 'i'}
            </span>
            <span className="toast-txt">{t.text}</span>
            <i className="toast-timer" />
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

/** Executa uma ação assíncrona animando a barra de progresso global e mostrando feedback em toast. */
export function useAction() {
  const { push, begin, end } = useContext(ToastCtx)
  return useCallback(
    async <T,>(fn: () => Promise<T>, ok?: string): Promise<T | undefined> => {
      begin()
      try {
        const r = await fn()
        if (ok) push(ok, 'ok')
        return r
      } catch (e) {
        push(errMsg(e), 'err')
        return undefined
      } finally {
        end()
      }
    },
    [push, begin, end]
  )
}
