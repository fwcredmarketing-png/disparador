import { useEffect, useState, type CSSProperties } from 'react'
import type { Fx } from './Scene3D'

/**
 * Gráfico executivo 2D de colunas dos últimos 7 dias com crescimento escalonado
 * e destaque interativo ao passar o mouse.
 */
export default function Bars3D({
  values,
  labels,
  fx
}: {
  values: number[]
  labels?: string[]
  fx?: Fx
}) {
  const max = Math.max(1, ...values)
  const mid = Math.round(max / 2)
  const [ready, setReady] = useState(fx === 'desligado')

  useEffect(() => {
    if (fx === 'desligado') {
      setReady(true)
      return
    }
    const raf = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(raf)
  }, [fx])

  return (
    <div className="chart-2d">
      <div className="chart-yaxis" aria-hidden="true">
        <span>{max.toLocaleString('pt-BR')}</span>
        <span>{mid > 0 && mid < max ? mid.toLocaleString('pt-BR') : ''}</span>
        <span>0</span>
      </div>

      <div className="chart-plot">
        <div className="chart-grid" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>

        <div className="chart-cols">
          {values.map((v, i) => {
            const pct = max > 0 ? Math.max(v > 0 ? 6 : 2, Math.round((v / max) * 100)) : 2
            const isToday = i === values.length - 1
            const delayStyle = { '--col-delay': `${i * 45}ms` } as CSSProperties
            return (
              <div key={i} className={`chart-col ${isToday ? 'today' : ''}`} style={delayStyle}>
                <span className="chart-val">{v.toLocaleString('pt-BR')}</span>
                <div className="chart-track">
                  <div className="chart-bar" style={{ height: ready ? `${pct}%` : '2%' }} />
                </div>
                {labels?.[i] && <small className="chart-lbl">{labels[i]}</small>}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
