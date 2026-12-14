import { contacts } from './repo'
import { getSettings } from './settings'
import { store } from './store'
import { auth } from './supabase'
import { ehPedidoDeSaida } from './utils'
import type { WhatsAppManager } from './whatsapp/manager'

/**
 * Descadastro automático: quem responde "SAIR" deixa de receber.
 * O pedido é guardado neste computador antes de ir para o banco. Se a internet cair ou o sistema fechar
 * nesse momento, ele é gravado assim que o banco responder: nenhum pedido se perde.
 */
export function iniciarDescadastros(wa: WhatsAppManager, aoMudar: () => void): void {
  let gravando = false

  const gravar = async (): Promise<void> => {
    if (gravando || auth.current.state !== 'signedIn') return
    gravando = true
    let mudou = false
    try {
      for (let phone = store.saidasPendentes[0]; phone; phone = store.saidasPendentes[0]) {
        if (await contacts.optOutByPhone(phone)) mudou = true
        store.removerSaida(phone)
      }
    } catch {
      /* sem conexão com o banco: tenta de novo na próxima volta */
    } finally {
      gravando = false
      if (mudou) aoMudar()
    }
  }

  wa.on('incoming', ({ phone, text }: { phone: string; text: string }) => {
    if (!ehPedidoDeSaida(text, getSettings().optOutKeywords)) return
    store.adicionarSaida(phone)
    void gravar()
  })
  auth.on('change', () => void gravar())
  setInterval(() => void gravar(), 60_000)
}
