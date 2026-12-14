export type Fx = 'completo' | 'leve' | 'desligado'

/**
 * Fundo atmosférico sóbrio inspirado em plataformas de streaming (HBO Max / Netflix):
 * gradiente escuro profundo sem objetos 3D ou estrelas que distraiam a leitura.
 */
export default function Scene3D(_props: { connected: boolean; signal: number; fx: Fx }) {
  return <div className="ambient-backdrop" aria-hidden="true" />
}
