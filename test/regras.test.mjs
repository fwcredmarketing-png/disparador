// Testes das regras que decidem quem recebe e quando. Rodar: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dentroDoHorario, ehPedidoDeSaida, normalizePhone, renderMessage } from '../src/main/utils.ts'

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
