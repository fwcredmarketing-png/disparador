export type Fx = 'completo' | 'leve' | 'desligado'

/**
 * Fundo atmosférico vivo inspirado em plataformas de streaming (HBO Max / Netflix):
 * respiração suave de luz ambiente e onda luminosa discreta a cada mensagem enviada.
 */
export default function Scene3D({ connected, signal, fx }: { connected: boolean; signal: number; fx: Fx }) {
  return (
    <div className={`ambient-backdrop ${connected ? 'online' : ''}`} aria-hidden="true">
      {fx !== 'desligado' && (
        <>
          <div className="aurora aurora-a" />
          <div className="aurora aurora-b" />
          {signal > 0 && <div key={signal} className="dispatch-wave" />}
        </>
      )}
    </div>
  )
}
