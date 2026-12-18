// Camada de dados (mock): os consertos da revisão de código antes do primeiro envio.
// Cada caso roda contra os dados de exemplo, como a tela chamaria.
import * as M from '../src/lib/mockData.js'
import * as D from '../src/lib/dados.js'

let ok = 0, tot = 0
function conferir(d, real, esperado) {
  tot++
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++
  else console.log(`  ✗ ${d}\n     esperado: ${JSON.stringify(esperado)}\n     veio:     ${JSON.stringify(real)}`)
}
const ctxDe = (id, empresaId = '') => ({ profile: M.profiles.find((p) => p.id === id), empresaId })
const bruno = ctxDe('u-bruno'), emerson = ctxDe('u-emerson'), mirela = ctxDe('u-mirela')
const ana = ctxDe('u-ana'), paula = ctxDe('u-paula'), ricardo = ctxDe('u-ricardo')

// ── Cotação: gerar duas vezes não duplica OC; OC reprovada devolve as linhas ──
const escolha = new Map([['ci2', 'cf4']])
await D.salvarEscolhasMapa(mirela, 'cot-3056', escolha)
const g1 = await D.gerarOrdensDaCotacao(mirela, 'cot-3056')
conferir('gera a OC', [g1.erro, g1.data?.length], [null, 1])
const g2 = await D.gerarOrdensDaCotacao(mirela, 'cot-3056')
conferir('gerar de novo é recusado', g2.erro, 'Esta cotação já virou pedido.')
conferir('mapa fica travado', (await D.salvarPrecoCotacao(mirela, 'cf4', 'ci2', 1)).erro, 'Esta cotação já virou pedido.')
const oc = g1.data[0]
const aprovs = M.aprovacoes.filter((a) => a.documento_id === oc.id)
conferir('aprovação guarda se o nível é obrigatório', aprovs.every((a) => a.obrigatorio === true), true)
const rep = await D.responderAprovacoes(bruno, [aprovs.find((a) => a.aprovador_id === 'u-bruno').id], 'Reprovado', 'Preço alto')
conferir('reprovar a OC', [rep.erro, M.ordens_compra.find((o) => o.id === oc.id).situacao], [null, 'Não aprovada'])
conferir('a linha volta a ser cotável', [M.solicitacao_itens.find((i) => i.id === 'si5').situacao, M.cotacoes.find((c) => c.id === 'cot-3056').situacao], ['Em cotação', 'Respondida'])
const g3 = await D.gerarOrdensDaCotacao(mirela, 'cot-3056')
conferir('depois da reprovação gera de novo', [g3.erro, g3.data?.length], [null, 1])

// ── Situação da OC só muda pelo caminho certo ──
conferir('Comprador não aprova a OC na mão', (await D.mudarSituacaoOrdem(mirela, g3.data[0].id, 'Aprovada')).erro, 'Esta mudança de situação não é feita por aqui.')

// ── Quem cria não aprova: a alçada passa para o outro nível ──
const ct = await D.salvarContrato(bruno, { obra_id: 'ob-21', fornecedor_id: 'f-construbase', objeto: 'Teste', itens: [{ planilha_item_id: 'p-21a1', quantidade: 1, preco_unitario: 100 }] })
conferir('contrato criado por Bruno espera só o Emerson', M.aprovacoes.filter((a) => a.documento_id === ct.data.id).map((a) => a.aprovador_id), ['u-emerson'])
const apEm = M.aprovacoes.find((a) => a.documento_id === ct.data.id)
await D.responderAprovacoes(emerson, [apEm.id], 'Aprovado')
conferir('e o Emerson aprova sozinho', M.contratos.find((c) => c.id === ct.data.id).situacao, 'Ativo')

// ── Nota já conciliada não gera outra conta a pagar ──
const docsAntes = M.documentos_financeiros.length
conferir('confirmar nota conciliada é recusado', (await D.confirmarConciliacao(mirela, 'nf-3')).erro, 'Nota já conciliada.')
conferir('nenhum documento novo', M.documentos_financeiros.length, docsAntes)
conferir('não liga nota a OC de outro fornecedor', (await D.vincularNota(mirela, 'nf-2', { ordemId: 'oc-4838' })).erro, 'Esta OC não é do fornecedor nem da empresa da nota.')

// ── Documento previsto não é baixado ──
const prev = M.parcelas.find((p) => M.documentos_financeiros.find((d) => d.id === p.documento_id)?.situacao === 'Prevista')
const baixa = await D.baixarParcelas(paula, [prev.id], { data: '2026-12-17' })
conferir('parcela de documento previsto não baixa', [Boolean(baixa.erro), prev.situacao], [true, 'Aberta'])

// ── Solicitação: o saldo é da base, não o que a tela manda ──
const linhas = (await D.insumosParaSolicitar(ricardo, 'ob-ccsm', ['p-c29'])).data
const l = linhas[0]
const passa = l.orcado - l.jaPedido + 1
const sol = await D.salvarSolicitacao(ricardo, { obra_id: 'ob-ccsm', data_necessidade: '2026-12-30', enviar: true, linhas: [{ ...l, orcado: 1e9, jaPedido: 0, estePedido: passa }] })
conferir('tela com orçado inflado não escapa da aprovação', sol.data?.situacao, 'Em aprovação')
const valorAprov = M.aprovacoes.find((a) => a.documento_id === sol.data.id)?.valor
conferir('aprovação com valor pelo preço orçado do item', valorAprov > 0, true)
conferir('Assistente não cancela solicitação dos outros', (await D.cancelarSolicitacao(ana, sol.data.id)).erro, 'Só quem pediu, o Comprador ou a Diretoria cancelam a solicitação.')

// ── Aditivo não deixa a quantidade abaixo do já medido ──
const ad = await D.salvarAditivo(bruno, 'ob-ccsm', { objeto: 'Teste', itens: [{ planilha_item_id: 'p-c11', tipo: 'Supressão' }] })
const ass = await D.assinarAditivo(bruno, ad.data.id)
conferir('supressão de item medido é recusada', [ass.erro?.startsWith('O aditivo deixa a quantidade abaixo'), M.aditivos.find((a) => a.id === ad.data.id).situacao], [true, 'Em elaboração'])

// ── Conta a receber com as retenções digitadas ──
const med = M.medicoes.find((m) => m.id === 'med-c2')
med.situacao = 'Aprovada'
const cr = await D.gerarContaReceber(paula, 'med-c2', { ISS: 2, INSS: 11 })
const parcelaCr = M.parcelas.find((p) => p.documento_id === cr.data?.id)
const bruto = cr.data?.valor_total
const r2 = (v) => Math.round(v * 100) / 100
conferir('retenções pelos percentuais', [cr.data?.retencoes, parcelaCr?.valor], [{ ISS: r2(bruto * 0.02), INSS: r2(bruto * 0.11) }, r2(bruto - r2(bruto * 0.02) - r2(bruto * 0.11))])
conferir('percentual inválido não fatura', (await D.gerarContaReceber(paula, 'med-c1', { ISS: 150 })).erro !== null, true)

// ── Assistente técnico: nada de R$ ──
conferir('Assistente não abre OC', (await D.obterOrdem(ana, 'oc-4838')).erro !== null, true)
const ref = (await D.obterReferencial(ana, 'ob-ccsm')).data
conferir('referencial do Assistente só com proporção', Math.round([...ref.valorEtapa.values()].reduce((a, b) => a + b, 0) * 1000) / 1000, 1)
const serv = (await D.buscarServicos(ana, { busca: 'concreto' })).data
conferir('base sem preço para o Assistente', serv.length > 0 && serv.every((s) => s.custo_unitario === undefined && s.preco_unitario === undefined), true)

// ── Recortes ──
conferir('Financeiro não vê a planilha', (await D.listarPlanilha(paula, 'ob-ccsm')).erro !== null, true)
conferir('Engenheiro não tira relatório de contas', (await D.gerarRelatorio(ricardo, 'contas')).erro !== null, true)
const contasComprador = (await D.gerarRelatorio(mirela, 'contas')).data
conferir('Comprador no relatório só vê contas de OC', contasComprador.every((x) => x.natureza === 'A pagar'), true)
conferir('equipe de obra que não vê é recusada', (await D.listarEquipeDaObra(ricardo, 'ob-lajeado')).erro !== null, true)
const avisosCorregos = (await D.listarAvisos(ctxDe('u-mirela', 'emp-corregos'))).data
const notasAbconAbertas = M.notas_fiscais.filter((n) => n.empresa_id === 'emp-abcon' && ['Conciliável', 'Com diferença'].includes(n.situacao)).length
conferir('sino do Córregos não conta nota da ABCON', avisosCorregos.some((a) => a.texto.includes(`${notasAbconAbertas} nota`)), false)

// ── Esqueci a senha: antes a tela dizia "link enviado" sem enviar nada ──
conferir('pedir senha sem e-mail é recusado', (await D.pedirNovaSenha('  ')).erro, 'Informe o e-mail.')
conferir('sem banco, não finge que mandou o link', (await D.pedirNovaSenha('ninguem@teste.local')).erro, 'Sem banco (modo demonstração), nenhum e-mail é enviado.')
conferir('senha nova curta é recusada', (await D.trocarSenha('123')).erro, 'A senha precisa ter pelo menos 8 caracteres.')
conferir('conta com senha curta é recusada pela mesma regra', (await D.criarConta({ nome: 'X', email: 'x@teste.local', senha: '1234567' })).erro, 'A senha precisa ter pelo menos 8 caracteres.')
conferir('fora do navegador não há troca de senha pendente', D.precisaTrocarSenha(), false)
conferir('fora do navegador não há aviso de link vencido', D.avisoDoLinkDoEmail(), '')

console.log(`${ok}/${tot} — camada de dados`)
if (ok !== tot) process.exit(1)
