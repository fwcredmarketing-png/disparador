import { campaigns, NOTA_FECHADO } from './repo'
import { auth } from './supabase'
import type { CampaignEngine } from './campaign'
import type { WhatsAppManager } from './whatsapp/manager'
import { dentroDoHorario, HORA_FIM, HORA_INICIO } from './utils'

/** Motivo anotado na campanha quando o horário de envio acaba (ela continua sozinha no dia seguinte). */
const NOTA_HORARIO = `Fora do horário de envio (${HORA_INICIO}h às ${HORA_FIM}h). Continua sozinha depois.`

/**
 * Campanhas criadas pelo FW Cred (sistema de lotes) começam sozinhas.
 * A cada 30 s, se este computador está logado, com WhatsApp conectado e sem campanha em andamento,
 * ele assume a campanha do FW Cred mais antiga que está esperando. A trava do banco (assumir_campanha)
 * garante que só um computador envia cada uma; intervalos, limite diário e descadastro continuam valendo.
 *
 * Só envia das 8h às 20h (hora deste computador). A campanha que passa do horário, ou que parou porque o
 * sistema foi fechado, continua sozinha; a que alguém pausou fica pausada.
 * Se uma campanha não puder começar (ex.: a mensagem usa {link} sem link cadastrado), o motivo fica
 * anotado nela e este computador não tenta de novo até o app reiniciar.
 */
export function iniciarCampanhasDoFwCred(engine: CampaignEngine, wa: WhatsAppManager): void {
  const puladas = new Set<string>()
  let verificando = false
  let iniciada: string | null = null // campanha que começou por aqui (a iniciada por uma pessoa não é pausada às 20h)

  const verificar = async (): Promise<void> => {
    if (verificando || auth.current.state !== 'signedIn') return
    if (!dentroDoHorario(new Date())) {
      if (iniciada && engine.running === iniciada) await engine.pause(iniciada, NOTA_HORARIO)
      return
    }
    if (engine.running || !wa.isConnected()) return
    verificando = true
    try {
      const id = await campaigns.nextAutomatic(puladas, [NOTA_FECHADO, NOTA_HORARIO])
      if (!id) return
      try {
        await engine.start(id)
        iniciada = id
      } catch (e) {
        const motivo = (e as Error).message
        if (/Sem conexão com o banco/i.test(motivo)) return // internet oscilou: tenta na próxima volta
        puladas.add(id)
        await campaigns.setNote(id, `Não começou sozinha: ${motivo}`).catch(() => {})
      }
    } catch {
      /* sem conexão com o banco agora: tenta na próxima volta */
    } finally {
      verificando = false
    }
  }

  setTimeout(() => void verificar(), 10_000)
  setInterval(() => void verificar(), 30_000)
}
