import { useEffect, useState } from 'react'
import type { Stats, WaOverview } from '@shared/types'
import { AnimatedNumber } from '../lib'
import Bars3D from '../three/Bars3D'
import type { Fx } from '../three/Scene3D'
import type { Page } from '../App'

const DOW = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export default function Dashboard({ wa, go, signal, fx }: { wa: WaOverview; go: (p: Page) => void; signal: number; fx: Fx }) {
  const [s, setS] = useState<Stats | null>(null)
  const [flash, setFlash] = useState(false)

  useEffect(() => {
    window.api.stats.get().then(setS).catch(() => {})
    if (signal > 0) {
      setFlash(true)
      const t = setTimeout(() => setFlash(false), 800)
      return () => clearTimeout(t)
    }
  }, [signal])

  useEffect(() => {
    const t = setInterval(() => window.api.stats.get().then(setS).catch(() => {}), 10_000)
    return () => clearInterval(t)
  }, [])

  const pct = s && s.dailyLimit > 0 ? Math.min(100, Math.round((s.sentToday / s.dailyLimit) * 100)) : 0
  const labels = s?.history.map((h, i) => (i === s.history.length - 1 ? 'Hoje' : DOW[new Date(h.date + 'T12:00:00').getDay()]))

  return (
    <div className="page dashboard-page">
      <section className={`spotlight ${s?.runningCampaign ? 'is-running' : ''}`}>
        <div className="spotlight-main">
          <div className={`spotlight-status ${s?.runningCampaign ? 'live' : ''}`}>
            <span className="dot" />
            <span>{s?.runningCampaign ? 'Campanha em andamento' : 'Painel de operações'}</span>
          </div>

          <h1>{s?.runningCampaign ? s.runningCampaign : 'Central de Disparos'}</h1>

          <p>
            {s?.runningCampaign
              ? 'Disparo ativo com controle automático de intervalos, lotes e limite diário por número.'
              : 'Gerencie conexões de WhatsApp e SMS, filtre bases de clientes e acompanhe o desempenho das campanhas em tempo real.'}
          </p>

          <div className="spotlight-actions">
            <button className="btn white" onClick={() => go('campanhas')}>
              {s?.runningCampaign ? 'Acompanhar campanha' : '+ Nova campanha'}
            </button>
            <button className="btn subtle" onClick={() => go('separacao')}>
              Separar planilha
            </button>
            <button className="btn subtle" onClick={() => go('conexao')}>
              Gerenciar conexões
            </button>
          </div>
        </div>

        <div className="spotlight-side">
          <div className="quota-box">
            <div className="quota-head">
              <span>Cota diária utilizada</span>
              <strong>
                <AnimatedNumber value={pct} />%
              </strong>
            </div>
            <div className={`meter ${s?.runningCampaign ? 'streaming' : ''}`}>
              <i style={{ width: `${pct}%` }} />
            </div>
            <div className="quota-foot">
              <span>
                <b>
                  <AnimatedNumber value={s?.sentToday} />
                </b>{' '}
                de {s !== null ? s.dailyLimit.toLocaleString('pt-BR') : '—'} envios hoje
              </span>
              <span className={wa.online > 0 ? 'ok' : 'muted'}>
                {wa.online > 0 ? `${wa.online} ${wa.online === 1 ? 'chip online' : 'chips online'}` : 'Offline'}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="kpis">
        <div className={`kpi glass ${flash ? 'kpi-flash' : ''}`} onClick={() => go('campanhas')} role="button" tabIndex={0}>
          <span>
            {!s || s.numbers === 0
              ? 'Enviadas hoje (equipe)'
              : s.numbers === 1
                ? 'Enviadas hoje (1 número)'
                : `Enviadas hoje (${s.numbers} números)`}
          </span>
          <strong>
            <AnimatedNumber value={s?.sentToday} />
          </strong>
          <small>
            Limite diário de {s?.dailyLimit ?? 0}
            {s && s.numbers > 1 ? ' (somando os chips)' : ''}
          </small>
        </div>

        <div className="kpi glass" onClick={() => go('contatos')} role="button" tabIndex={0}>
          <span>Base de contatos</span>
          <strong>
            <AnimatedNumber value={s?.totalContacts} />
          </strong>
          <small>{s?.optOuts ?? 0} descadastrados</small>
        </div>

        <div className="kpi glass" onClick={() => go('campanhas')} role="button" tabIndex={0}>
          <span>Total disparado</span>
          <strong>
            <AnimatedNumber value={s?.totalSent} />
          </strong>
          <small>Acumulado de toda a equipe</small>
        </div>

        <div className="kpi glass" onClick={() => go('conexao')} role="button" tabIndex={0}>
          <span>WhatsApp</span>
          <strong className={wa.online > 0 ? 'ok' : 'bad'}>{wa.online > 0 ? 'Online' : 'Offline'}</strong>
          <small>
            {wa.provider === 'cloud'
              ? 'API Oficial Meta Cloud'
              : `${wa.online} de ${wa.connections.length} ${wa.connections.length === 1 ? 'número conectado' : 'números conectados'}`}
          </small>
        </div>
      </div>

      <div className="grid-2">
        <section className="card glass">
          <div className="card-header">
            <h3>Envios nos últimos 7 dias</h3>
            <p className="muted small">Volume diário consolidado da equipe</p>
          </div>
          <div className="bars3d">
            {s ? <Bars3D values={s.history.map((h) => h.count)} labels={labels} fx={fx} /> : <div className="empty">Carregando…</div>}
          </div>
        </section>

        <section className="card glass">
          <div className="card-header">
            <h3>Fluxo de operação</h3>
            <p className="muted small">Etapas recomendadas para envio seguro</p>
          </div>
          {s?.runningCampaign ? (
            <div className="live">
              <span className="dot pulse" /> Campanha em andamento: <b>{s.runningCampaign}</b>
            </div>
          ) : (
            <p className="muted">Nenhuma campanha em execução neste momento.</p>
          )}
          <ul className="checklist">
            <li className={wa.online > 0 ? 'done' : ''} onClick={() => go('conexao')}>
              Conectar o WhatsApp ou provedor de SMS
            </li>
            <li className={(s?.totalContacts ?? 0) > 0 ? 'done' : ''} onClick={() => go('contatos')}>
              Importar contatos ou filtrar uma planilha
            </li>
            <li className={(s?.totalSent ?? 0) > 0 ? 'done' : ''} onClick={() => go('campanhas')}>
              Criar e iniciar uma campanha
            </li>
          </ul>
          <div className="tip">
            Boas práticas: envie apenas para contatos autorizados, utilize intervalos variados e variações de texto (
            <code>{'{Olá|Oi}'}</code>) para preservar a reputação dos números.
          </div>
        </section>
      </div>
    </div>
  )
}
