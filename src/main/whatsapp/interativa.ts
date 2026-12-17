import type { MessageButton } from '@shared/types'

/** Mensagem com botões, já com as variáveis trocadas e os links preenchidos. */
export interface Interativa {
  title?: string
  text: string
  footer?: string
  buttons: MessageButton[]
}

const PARAMETROS: Record<MessageButton['type'], (b: MessageButton) => [string, Record<string, string>]> = {
  link: (b) => ['cta_url', { display_text: b.text, url: b.value ?? '', merchant_url: b.value ?? '' }],
  // o id volta na resposta de quem toca: igual ao texto, serve de reserva para reconhecer um "SAIR"
  reply: (b) => ['quick_reply', { display_text: b.text, id: b.text }],
  call: (b) => ['cta_call', { display_text: b.text, phone_number: `+${b.value ?? ''}` }],
  copy: (b) => ['cta_copy', { display_text: b.text, copy_code: b.value ?? '' }]
}

/**
 * EXPERIMENTAL — botões de verdade pelo QR Code ("mensagem interativa").
 * O WhatsApp só libera esse tipo de mensagem oficialmente para a API da Meta; aqui ela é montada
 * como o app oficial de empresas monta (nós "biz" + "bot"). Pode não aparecer em alguns aparelhos,
 * pode parar de funcionar numa atualização do WhatsApp e aumenta o risco de bloqueio do número.
 */
export function montarInterativa(
  m: Interativa,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  imageMessage?: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): { content: any; nodes: any[] } {
  // O cabeçalho é texto OU imagem: com imagem, o título vira a primeira linha do texto, em negrito
  const titulo = m.title?.trim() ?? ''
  const text = imageMessage && titulo ? `*${titulo}*\n\n${m.text}` : m.text
  return {
    content: {
      interactiveMessage: {
        header: imageMessage
          ? { title: '', hasMediaAttachment: true, imageMessage }
          : { title: titulo, hasMediaAttachment: false },
        body: { text },
        footer: { text: m.footer?.trim() ?? '' },
        nativeFlowMessage: {
          buttons: m.buttons.map((b) => {
            const [name, params] = PARAMETROS[b.type](b)
            return { name, buttonParamsJson: JSON.stringify(params) }
          }),
          messageParamsJson: ''
        }
      }
    },
    nodes: [
      {
        tag: 'biz',
        attrs: {},
        content: [
          {
            tag: 'interactive',
            attrs: { type: 'native_flow', v: '1' },
            content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }]
          }
        ]
      },
      { tag: 'bot', attrs: { biz_bot: '1' } } // conversa individual
    ]
  }
}

/** Texto do que a pessoa respondeu: digitado ou tocando num botão (senão um botão "SAIR" não descadastraria). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function textoRecebido(c: any): string {
  if (!c) return ''
  const direto =
    c.conversation ||
    c.extendedTextMessage?.text ||
    c.interactiveResponseMessage?.body?.text ||
    c.templateButtonReplyMessage?.selectedDisplayText ||
    c.buttonsResponseMessage?.selectedDisplayText
  if (direto) return String(direto)
  // alguns aparelhos mandam só o id do botão
  try {
    const id = JSON.parse(c.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson || '{}')?.id
    return typeof id === 'string' ? id : ''
  } catch {
    return ''
  }
}
