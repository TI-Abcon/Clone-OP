// Aprovação por alçada: quem aprova, resultado, auto-aprovação e justificativa.
import { niveisNecessarios, resultadoDocumento, podeResponder, validarResposta, situacaoDoDocumento, trocarAprovadorCriador } from '../src/lib/aprovacoes.js'

let ok = 0, tot = 0
function conferir(d, real, esperado) {
  tot++
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++
  else console.log(`  ✗ ${d}\n     esperado: ${JSON.stringify(esperado)}\n     veio:     ${JSON.stringify(real)}`)
}

const alcadas = [
  { empresa_id: 'A', tipo_documento: 'Ordem de compra', nivel: 2, aprovador_id: 'emerson', valor_minimo: 10000, obrigatorio: true },
  { empresa_id: 'A', tipo_documento: 'Ordem de compra', nivel: 1, aprovador_id: 'bruno', valor_minimo: 0, obrigatorio: true },
  { empresa_id: 'B', tipo_documento: 'Ordem de compra', nivel: 1, aprovador_id: 'outro', valor_minimo: 0, obrigatorio: true },
]
conferir('valor baixo: só nível 1', niveisNecessarios(alcadas, { empresa_id: 'A', tipo_documento: 'Ordem de compra', valor: 500 }).map((n) => n.aprovador_id), ['bruno'])
conferir('valor alto: os dois níveis, em ordem', niveisNecessarios(alcadas, { empresa_id: 'A', tipo_documento: 'Ordem de compra', valor: 10000 }).map((n) => n.nivel), [1, 2])
conferir('alçada é por empresa', niveisNecessarios(alcadas, { empresa_id: 'B', tipo_documento: 'Ordem de compra', valor: 50000 }).map((n) => n.aprovador_id), ['outro'])

conferir('um reprovado reprova', resultadoDocumento([{ nivel: 1, situacao: 'Aprovado' }, { nivel: 2, situacao: 'Reprovado' }]), 'Reprovado')
conferir('falta nível: pendente', resultadoDocumento([{ nivel: 1, situacao: 'Aprovado' }, { nivel: 2, situacao: 'Pendente' }]), 'Pendente')
conferir('todos aprovados', resultadoDocumento([{ nivel: 1, situacao: 'Aprovado' }, { nivel: 2, situacao: 'Aprovado' }]), 'Aprovado')
conferir('nível opcional não segura', resultadoDocumento([{ nivel: 1, situacao: 'Aprovado' }, { nivel: 2, situacao: 'Pendente', obrigatorio: false }]), 'Aprovado')
conferir('sem linhas não aprova', resultadoDocumento([]), 'Pendente')

const linha = { situacao: 'Pendente', aprovador_id: 'bruno' }
conferir('aprovador certo pode', podeResponder(linha, 'bruno', 'mirela').pode, true)
conferir('ninguém aprova o que criou', podeResponder(linha, 'bruno', 'bruno'), { pode: false, motivo: 'Você criou este documento.' })
conferir('outro aprovador não pode', podeResponder(linha, 'emerson', 'mirela').pode, false)
conferir('já respondida', podeResponder({ ...linha, situacao: 'Aprovado' }, 'bruno', 'x').pode, false)

conferir('reprovar sem motivo é recusado', validarResposta('Reprovado', '  '), 'Escreva o motivo da reprovação.')
conferir('aprovar não pede motivo', validarResposta('Aprovado', ''), null)

conferir('OC aprovada', situacaoDoDocumento('Ordem de compra', 'Aprovado'), 'Aprovada')
conferir('contrato reprovado', situacaoDoDocumento('Contrato', 'Reprovado'), 'Não aprovado')
conferir('pendente não muda nada', situacaoDoDocumento('Contrato', 'Pendente'), null)

const niv = [{ nivel: 1, aprovador_id: 'bruno' }, { nivel: 2, aprovador_id: 'emerson' }]
conferir('criador no nível passa para outro', trocarAprovadorCriador(niv, 'bruno', ['bruno', 'emerson', 'carla']).map((n) => n.aprovador_id), ['carla', 'emerson'])
conferir('criador fora da alçada: nada muda', trocarAprovadorCriador(niv, 'ana', ['carla']), niv)
conferir('sem substituto: o outro nível aprova sozinho', trocarAprovadorCriador(niv, 'bruno', ['bruno', 'emerson']).map((n) => n.aprovador_id), ['emerson'])
conferir('nível único sem substituto fica (espera ajuste)', trocarAprovadorCriador([{ nivel: 1, aprovador_id: 'bruno' }], 'bruno', ['bruno']).map((n) => n.aprovador_id), ['bruno'])

console.log(`${ok}/${tot} — aprovações`)
if (ok !== tot) process.exit(1)
