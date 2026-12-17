// Testes das regras que decidem quem recebe e quando. Rodar: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dentroDoHorario, ehPedidoDeSaida, normalizePhone, renderMessage } from '../src/main/utils.ts'
import { montarInterativa, textoRecebido } from '../src/main/whatsapp/interativa.ts'
import { abreLinkDaEquipe, conferirBotoes } from '../src/shared/botoes.ts'

const PALAVRAS = ['SAIR', 'PARAR', 'STOP', 'CANCELAR', 'DESCADASTRAR']

test('pedidos de saída são reconhecidos', () => {
  for (const t of [
    'SAIR', 'sair', ' Sair. ', 'SAIR!!', 'sair por favor', 'Quero sair da lista, por favor', 'pode parar',
    'quero parar de receber mensagens', 'Bom dia, quero sair', 'descadastrar', 'stop', '"SAIR"'
  ])
    assert.equal(ehPedidoDeSaida(t, PALAVRAS), true, t)
})

test('outras respostas não descadastram', () => {
  for (const t of [
    '', '👍', 'sim', 'quero', 'não quero sair', 'quero cancelar meu empréstimo', 'vou sair do trabalho agora',
    'quero receber', 'pode mandar', 'por favor', 'como faço para parar o desconto?'
  ])
    assert.equal(ehPedidoDeSaida(t, PALAVRAS), false, t)
})

test('palavras cadastradas com acento ou com mais de uma palavra funcionam', () => {
  assert.equal(ehPedidoDeSaida('nao quero', ['NÃO QUERO']), true)
  assert.equal(ehPedidoDeSaida('Não quero!', ['NÃO QUERO']), true)
  assert.equal(ehPedidoDeSaida('não', ['NÃO QUERO']), false)
  assert.equal(ehPedidoDeSaida('qualquer coisa', ['', '  ']), false)
})

test('campanhas automáticas só enviam das 8h às 20h', () => {
  const as = (h, m = 0) => dentroDoHorario(new Date(2026, 11, 14, h, m))
  assert.deepEqual([as(3), as(7, 59), as(8), as(19, 59), as(20), as(23)], [false, false, true, true, false, false])
})

test('telefone e variáveis da mensagem', () => {
  assert.equal(normalizePhone('(11) 99999-8888'), '5511999998888')
  assert.equal(normalizePhone('123'), null)
  assert.equal(
    renderMessage('Olá {primeiro_nome}: {link}', { name: 'Maria Silva', phone: '55' }, { link: 'https://x.y' }),
    'Olá Maria: https://x.y'
  )
})

test('botões certos são aceitos e limpos', () => {
  const r = conferirBotoes(
    [
      { type: 'link', text: ' Simular agora ', value: ' ' },
      { type: 'call', text: 'Ligar', value: '(11) 99999-8888' },
      { type: 'reply', text: 'SAIR', value: 'sobra do tipo anterior' }
    ],
    normalizePhone
  )
  assert.deepEqual(r, [
    { type: 'link', text: 'Simular agora' },
    { type: 'call', text: 'Ligar', value: '5511999998888' },
    { type: 'reply', text: 'SAIR' }
  ])
  assert.deepEqual(r.map(abreLinkDaEquipe), [true, false, false])
  assert.equal(conferirBotoes([{ type: 'link', text: 'Site', value: 'https://fwcred.com.br/a?b=1' }], normalizePhone)[0].value, 'https://fwcred.com.br/a?b=1')
})

test('botões errados são recusados com o motivo', () => {
  const recusa = (lista, motivo) => assert.throws(() => conferirBotoes(lista, normalizePhone), motivo)
  const resposta = (text) => ({ type: 'reply', text })
  recusa(undefined, /pelo menos um/)
  recusa([], /pelo menos um/)
  recusa(['a', 'b', 'c', 'd'].map(resposta), /no máximo 3/)
  recusa([resposta('Ok'), resposta('  ')], /texto do botão 2/)
  recusa([resposta('x'.repeat(21))], /20 letras/)
  recusa([resposta('Oi {nome}')], /variáveis/)
  recusa([resposta('Sim'), resposta('sim')], /mesmo texto/)
  for (const value of ['fwcred.com.br', 'javascript:alert(1)', 'https://x.com/a b', '{link}'])
    recusa([{ type: 'link', text: 'Abrir', value }], /https:/)
  recusa([{ type: 'call', text: 'Ligar', value: '123' }], /telefone inválido/)
  recusa([{ type: 'copy', text: 'Copiar' }], /copiado/)
})

test('mensagem com botões sobrevive à codificação do WhatsApp', async () => {
  const { proto } = await import('@whiskeysockets/baileys')
  const buttons = [
    { type: 'link', text: 'Simular', value: 'https://x.y' },
    { type: 'call', text: 'Ligar', value: '5511999998888' },
    { type: 'copy', text: 'Copiar', value: 'FW10' },
    { type: 'reply', text: 'SAIR' }
  ]
  const ida = (m, imagem) =>
    proto.Message.decode(proto.Message.encode(montarInterativa(m, imagem).content).finish()).interactiveMessage

  const m = ida({ title: 'Título', text: 'Texto', footer: 'Rodapé', buttons })
  assert.deepEqual([m.header.title, m.body.text, m.footer.text], ['Título', 'Texto', 'Rodapé'])
  assert.deepEqual(
    m.nativeFlowMessage.buttons.map((b) => [b.name, JSON.parse(b.buttonParamsJson)]),
    [
      ['cta_url', { display_text: 'Simular', url: 'https://x.y', merchant_url: 'https://x.y' }],
      ['cta_call', { display_text: 'Ligar', phone_number: '+5511999998888' }],
      ['cta_copy', { display_text: 'Copiar', copy_code: 'FW10' }],
      ['quick_reply', { display_text: 'SAIR', id: 'SAIR' }]
    ]
  )

  // com imagem no cabeçalho, o título vira a primeira linha do texto
  const i = ida({ title: 'Título', text: 'Texto', buttons }, { url: 'https://img' })
  assert.equal(i.header.imageMessage.url, 'https://img')
  assert.deepEqual([i.header.title, i.body.text], ['', '*Título*\n\nTexto'])
  assert.equal(ida({ text: 'Texto', buttons }, { url: 'https://img' }).body.text, 'Texto')
})

test('tocar no botão SAIR descadastra como se a pessoa tivesse digitado', () => {
  const resposta = (body, id) => ({
    interactiveResponseMessage: { body, nativeFlowResponseMessage: { name: 'quick_reply', paramsJson: JSON.stringify({ id }) } }
  })
  for (const c of [
    { conversation: 'SAIR' },
    { extendedTextMessage: { text: 'sair' } },
    resposta({ text: 'SAIR' }, 'x'),
    resposta(undefined, 'SAIR'),
    { templateButtonReplyMessage: { selectedDisplayText: 'Sair' } },
    { buttonsResponseMessage: { selectedDisplayText: 'Sair' } }
  ])
    assert.equal(ehPedidoDeSaida(textoRecebido(c), PALAVRAS), true, JSON.stringify(c))
  for (const c of [null, {}, { imageMessage: {} }, { interactiveResponseMessage: { nativeFlowResponseMessage: { paramsJson: '{quebrado' } } }])
    assert.equal(textoRecebido(c), '')
})
