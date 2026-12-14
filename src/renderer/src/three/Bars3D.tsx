import type { Fx } from './Scene3D'

/**
 * Gráfico executivo 2D de colunas dos últimos 7 dias:
 * limpo, legível e proporcional, sem cubos 3D.
 */
export default function Bars3D({
  values,
  labels
}: {
  values: number[]
  labels?: string[]
  fx?: Fx
}) {
  const max = Math.max(1, ...values)
  const mid = Math.round(max / 2)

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
            return (
              <div key={i} className={`chart-col ${isToday ? 'today' : ''}`}>
                <span className="chart-val">{v.toLocaleString('pt-BR')}</span>
                <div className="chart-track">
                  <div className="chart-bar" style={{ height: `${pct}%` }} />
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
