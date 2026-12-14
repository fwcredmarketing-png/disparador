import { useEffect, useState } from 'react'
import type { Stats, WaOverview } from '@shared/types'
import logo from '../assets/logo.png'
import Bars3D from '../three/Bars3D'
import type { Fx } from '../three/Scene3D'
import type { Page } from '../App'

const DOW = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export default function Dashboard({ wa, go, signal, fx }: { wa: WaOverview; go: (p: Page) => void; signal: number; fx: Fx }) {
  const [s, setS] = useState<Stats | null>(null)

  useEffect(() => {
    window.api.stats.get().then(setS).catch(() => {})
  }, [signal])

  useEffect(() => {
    const t = setInterval(() => window.api.stats.get().then(setS).catch(() => {}), 10_000)
    return () => clearInterval(t)
  }, [])

  const pct = s && s.dailyLimit > 0 ? Math.min(100, Math.round((s.sentToday / s.dailyLimit) * 100)) : 0

  return (
    <div className="page dashboard-page">
      <section className="nf-hero">
        <div className="nf-hero-content">
          <div className="nf-series-tag">
            <img src={logo} alt="" />
            <span>{s?.runningCampaign ? 'TRANSMISSÃO AO VIVO' : 'CENTRAL DE OPERAÇÕES'}</span>
          </div>

          <h1 className="nf-hero-title">{s?.runningCampaign ? s.runningCampaign : 'Central de Disparos'}</h1>

          <div className="nf-meta-row">
            <span className={wa.online > 0 ? 'nf-match' : 'nf-offline'}>
              {wa.online > 0
                ? `${wa.online} ${wa.online === 1 ? 'chip online' : 'chips online'}`
                : 'WhatsApp desconectado'}
            </span>
            <span className="nf-age-badge">{wa.provider === 'cloud' ? 'CLOUD API' : 'MULTI-CHIP QR'}</span>
            <span>{pct}% da cota diária</span>
            <span className="nf-sep">•</span>
            <span>{s ? s.totalContacts.toLocaleString('pt-BR') : '—'} contatos</span>
          </div>

          <p className="nf-hero-desc">
            {s?.runningCampaign
              ? 'Campanha ativa em disparo automático pela equipe. Acompanhe o desempenho em tempo real, gerencie conexões ou prepare novos lotes.'
              : `${s?.sentToday ?? 0} mensagens enviadas hoje de um limite de ${s?.dailyLimit ?? 0}. Conecte múltiplos números, filtre planilhas por critérios e dispare com segurança.`}
          </p>

          <div className="nf-hero-btns">
            <button className="btn nf-play" onClick={() => go('campanhas')}>
              ▶ {s?.runningCampaign ? 'Ver Campanha' : 'Nova Campanha'}
            </button>
            <button className="btn nf-info" onClick={() => go('separacao')}>
              ⧉ Separar Planilha
            </button>
            <button className="btn nf-info" onClick={() => go('conexao')}>
              ⌁ Gerenciar Chips
            </button>
          </div>
        </div>

        <div className="nf-hero-art" aria-hidden="true">
          <div className="nf-hero-orb">
            <img src={logo} alt="" />
          </div>
        </div>
      </section>

      <section className="nf-row">
        <h2 className="nf-row-title">Em Destaque Hoje</h2>
        <div className="kpis">
          <div className="kpi glass" onClick={() => go('campanhas')} role="button" tabIndex={0}>
            <div className="kpi-top">
              <em className="kpi-tag">HOJE</em>
              <span>
                {!s || s.numbers === 0
                  ? 'Enviadas (equipe)'
                  : s.numbers === 1
                    ? 'Enviadas (1 número)'
                    : `Enviadas (${s.numbers} números)`}
              </span>
            </div>
            <strong>{s !== null ? s.sentToday.toLocaleString('pt-BR') : '—'}</strong>
            <small>
              {pct}% do limite diário ({s?.dailyLimit ?? 0}
              {s && s.numbers > 1 ? ' somados' : ''})
            </small>
            <div className="meter">
              <i style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="kpi glass" onClick={() => go('contatos')} role="button" tabIndex={0}>
            <div className="kpi-top">
              <em className="kpi-tag">BASE</em>
              <span>Contatos Cadastrados</span>
            </div>
            <strong>{s !== null ? s.totalContacts.toLocaleString('pt-BR') : '—'}</strong>
            <small>{s?.optOuts ?? 0} descadastrados (opt-out)</small>
          </div>

          <div className="kpi glass" onClick={() => go('campanhas')} role="button" tabIndex={0}>
            <div className="kpi-top">
              <em className="kpi-tag">ACUMULADO</em>
              <span>Total Disparado</span>
            </div>
            <strong>{s !== null ? s.totalSent.toLocaleString('pt-BR') : '—'}</strong>
            <small>histórico geral da equipe</small>
          </div>

          <div className="kpi glass" onClick={() => go('conexao')} role="button" tabIndex={0}>
            <div className="kpi-top">
              <em className="kpi-tag">SINAL</em>
              <span>Conexão WhatsApp</span>
            </div>
            <strong className={wa.online > 0 ? 'ok' : 'bad'}>{wa.online > 0 ? 'Online' : 'Offline'}</strong>
            <small>
              {wa.provider === 'cloud'
                ? 'API oficial Meta Cloud'
                : `${wa.online} de ${wa.connections.length} ${wa.connections.length === 1 ? 'número' : 'números'} • QR Code`}
            </small>
          </div>
        </div>
      </section>

      <section className="nf-row">
        <h2 className="nf-row-title">Audiência & Roteiro de Operação</h2>
        <div className="grid-2">
          <section className="card glass">
            <div className="card-head-inline">
              <span className="nf-top10">TOP 7</span>
              <h3>Volume de Envios — Últimos 7 Dias</h3>
            </div>
            <div className="bars3d">{s && <Bars3D values={s.history.map((h) => h.count)} fx={fx} />}</div>
            <div className="bars-legend">
              {s?.history.map((h, i) => (
                <div key={h.date} className={i === s.history.length - 1 ? 'today' : ''}>
                  <b>{h.count}</b>
                  <small>{DOW[new Date(h.date + 'T12:00:00').getDay()]}</small>
                </div>
              ))}
            </div>
          </section>

          <section className="card glass">
            <div className="card-head-inline">
              <span className="nf-top10">GUIA</span>
              <h3>Status & Passos Rápidos</h3>
            </div>
            {s?.runningCampaign ? (
              <div className="live">
                <span className="dot pulse" /> Em transmissão: <b>{s.runningCampaign}</b>
              </div>
            ) : (
              <p className="muted">Nenhuma campanha em transmissão neste instante.</p>
            )}
            <ul className="checklist">
              <li className={wa.online > 0 ? 'done' : ''} onClick={() => go('conexao')}>
                Conectar os números de WhatsApp ou SMS
              </li>
              <li className={(s?.totalContacts ?? 0) > 0 ? 'done' : ''} onClick={() => go('contatos')}>
                Importar contatos ou separar planilha
              </li>
              <li className={(s?.totalSent ?? 0) > 0 ? 'done' : ''} onClick={() => go('campanhas')}>
                Criar e iniciar uma campanha de disparo
              </li>
            </ul>
            <div className="tip">
              Boas práticas: envie apenas para contatos autorizados, utilize intervalos variados e spintax (
              <code>{'{Olá|Oi}'}</code>) para proteger a reputação dos chips.
            </div>
          </section>
        </div>
      </section>
    </div>
  )
}
