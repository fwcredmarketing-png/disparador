import type { MessageButton } from '@shared/types'
import { BOTAO_TEXTO_MAX, BOTOES_MAX } from '@shared/botoes'

type Tipo = MessageButton['type']

const TIPOS: Record<Tipo, { nome: string; icone: string; sugestao: string }> = {
  link: { nome: 'Abrir link', icone: '↗', sugestao: 'Simular agora' },
  reply: { nome: 'Responder', icone: '↩', sugestao: 'Quero saber mais' },
  call: { nome: 'Ligar', icone: '📞', sugestao: 'Ligar agora' },
  copy: { nome: 'Copiar código', icone: '⧉', sugestao: 'Copiar código' }
}

/** Lista de botões da mensagem: tipo, texto, destino e ordem. */
export function EditorBotoes({
  botoes,
  link,
  palavrasSaida,
  onChange
}: {
  botoes: MessageButton[]
  link: string // link de autocontratação da equipe
  palavrasSaida: string[]
  onChange: (b: MessageButton[]) => void
}) {
  const trocar = (i: number, b: Partial<MessageButton>) => onChange(botoes.map((x, n) => (n === i ? { ...x, ...b } : x)))
  const subir = (i: number) => {
    const l = [...botoes]
    ;[l[i - 1], l[i]] = [l[i], l[i - 1]]
    onChange(l)
  }
  /** Troca o tipo; o texto só muda se ainda for a sugestão do tipo anterior. */
  const trocarTipo = (i: number, type: Tipo) => {
    const b = botoes[i]
    const text = !b.text || b.text === TIPOS[b.type].sugestao ? TIPOS[type].sugestao : b.text
    trocar(i, { type, text, value: undefined })
  }

  return (
    <div className="botoes-editor">
      <div className="botoes-topo">
        <span>
          Botões ({botoes.length} de {BOTOES_MAX})
        </span>
        <button
          className="btn ghost"
          disabled={botoes.length >= BOTOES_MAX}
          onClick={() => onChange([...botoes, { type: 'reply', text: '' }])}
        >
          + Adicionar botão
        </button>
      </div>
      {!botoes.length && <p className="muted small">Nenhum botão. Adicione pelo menos um.</p>}
      {botoes.map((b, i) => (
        <div className="botao-linha" key={i}>
          <select aria-label={`Tipo do botão ${i + 1}`} value={b.type} onChange={(e) => trocarTipo(i, e.target.value as Tipo)}>
            {(Object.keys(TIPOS) as Tipo[]).map((t) => (
              <option key={t} value={t}>
                {TIPOS[t].nome}
              </option>
            ))}
          </select>
          <input
            aria-label={`Texto do botão ${i + 1}`}
            value={b.text}
            maxLength={BOTAO_TEXTO_MAX}
            placeholder={`Texto do botão (até ${BOTAO_TEXTO_MAX} letras)`}
            onChange={(e) => trocar(i, { text: e.target.value })}
          />
          <div className="botao-acoes">
            <button className="icon-btn" title="Mover para cima" disabled={i === 0} onClick={() => subir(i)}>
              ↑
            </button>
            <button className="icon-btn" title="Remover botão" onClick={() => onChange(botoes.filter((_, n) => n !== i))}>
              ✕
            </button>
          </div>
          {b.type === 'reply' ? (
            <small className="muted botao-destino">
              A resposta chega na conversa do WhatsApp.
              {palavrasSaida.length > 0 && ` Para descadastrar quem tocar, use o texto ${palavrasSaida.slice(0, 2).join(' ou ')}.`}
            </small>
          ) : (
            <input
              className="botao-destino"
              aria-label={`Destino do botão ${i + 1}`}
              value={b.value ?? ''}
              inputMode={b.type === 'call' ? 'tel' : undefined}
              placeholder={
                b.type === 'link'
                  ? `Vazio abre o link de autocontratação${link ? ` (${link})` : ''}`
                  : b.type === 'call'
                    ? 'Telefone com DDD, ex.: 11 99999-8888'
                    : 'O que será copiado, ex.: FWCRED10'
              }
              onChange={(e) => trocar(i, { value: e.target.value })}
            />
          )}
        </div>
      ))}
    </div>
  )
}

/** Botões como aparecem embaixo do balão. */
export function PreviaBotoes({ botoes }: { botoes: MessageButton[] }) {
  return (
    <>
      {botoes.map((b, i) => (
        <div className="wa-botao" key={i}>
          {TIPOS[b.type].icone} {b.text || 'Texto do botão'}
        </div>
      ))}
    </>
  )
}
