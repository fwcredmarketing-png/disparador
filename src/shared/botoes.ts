// Botões da mensagem: limites e conferência (usados pela interface e pelo envio)
import type { MessageButton } from './types'

/** Mais do que isso o WhatsApp esconde atrás de "ver todas as opções". */
export const BOTOES_MAX = 3
/** O WhatsApp corta textos de botão mais longos. */
export const BOTAO_TEXTO_MAX = 20
/** Título e rodapé (mesmo limite da API oficial). */
export const TITULO_MAX = 60
/** Texto principal no formato com botões. */
export const TEXTO_COM_BOTOES_MAX = 1000

/** Botão de link sem endereço próprio: abre o link de autocontratação da equipe. */
export const abreLinkDaEquipe = (b: MessageButton): boolean => b.type === 'link' && !b.value?.trim()

/**
 * Confere os botões e devolve a lista pronta para gravar (telefone só com dígitos, sem campos sobrando).
 * Lança um erro que diz qual botão está errado.
 */
export function conferirBotoes(
  lista: MessageButton[] | undefined,
  normalizarTelefone: (v: string) => string | null
): MessageButton[] {
  if (!lista?.length) throw new Error('Adicione pelo menos um botão')
  if (lista.length > BOTOES_MAX) throw new Error(`A mensagem pode ter no máximo ${BOTOES_MAX} botões`)
  const usados = new Set<string>()
  return lista.map((b, i) => {
    const text = (b.text ?? '').trim()
    const value = (b.value ?? '').trim()
    if (!text) throw new Error(`Escreva o texto do botão ${i + 1}`)
    const onde = `Botão "${text}"`
    if (text.length > BOTAO_TEXTO_MAX) throw new Error(`${onde}: o texto pode ter no máximo ${BOTAO_TEXTO_MAX} letras`)
    if (/[{}]/.test(text)) throw new Error(`${onde}: o texto do botão é igual para todos, não aceita {variáveis}`)
    const chave = text.toLowerCase()
    if (usados.has(chave)) throw new Error(`${onde}: há dois botões com o mesmo texto`)
    usados.add(chave)

    switch (b.type) {
      case 'link': {
        if (!value) return { type: 'link', text }
        let url: URL | null = null
        try {
          url = new URL(value)
        } catch {
          /* tratado abaixo */
        }
        if (!url || !/^https?:$/.test(url.protocol) || /[\s{}]/.test(value))
          throw new Error(`${onde}: o link precisa ser um endereço completo, começando com https://`)
        return { type: 'link', text, value }
      }
      case 'call': {
        const telefone = normalizarTelefone(value)
        if (!telefone) throw new Error(`${onde}: telefone inválido. Digite com DDD, por exemplo: 11 99999-8888`)
        return { type: 'call', text, value: telefone }
      }
      case 'copy':
        if (!value) throw new Error(`${onde}: escreva o que vai ser copiado`)
        return { type: 'copy', text, value }
      case 'reply':
        return { type: 'reply', text }
      default:
        throw new Error(`${onde}: tipo de botão desconhecido`)
    }
  })
}
