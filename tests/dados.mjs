// Camada de dados (mock): os consertos da revisão de código antes do primeiro envio.
// Cada caso roda contra os dados de exemplo, como a tela chamaria.
import * as M from '../src/lib/mockData.js'
import * as D from '../src/lib/dados.js'
import * as C from '../src/lib/cadastros.js'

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

// ── "+ Novo" nos seletores: o cadastro criado volta com id, para a tela já escolher ──
const org = await D.salvarOrgao(bruno, { nome: ' Prefeitura de Osasco ', sigla: 'PMO', tipo: 'Público' })
conferir('órgão novo volta com id e nome limpo', [org.erro, typeof org.data?.id, org.data?.nome], [null, 'string', 'Prefeitura de Osasco'])
conferir('só a Diretoria cadastra órgão', (await D.salvarOrgao(mirela, { nome: 'X', tipo: 'Público' })).erro, 'Você não tem acesso a esta informação.')
conferir('tipo de órgão fora da lista é recusado', (await D.salvarOrgao(bruno, { nome: 'X', tipo: 'Federal' })).erro, 'Escolha o tipo do órgão.')
const emp = await D.salvarEmpresa(bruno, { razao_social: 'Consórcio Teste', nome_curto: 'Teste', cnpj: '11.222.333/0001-81', tipo: 'Consórcio', participacao_abcon: '60' })
conferir('empresa nova guarda o CNPJ só com números', [emp.erro, emp.data?.cnpj, emp.data?.participacao_abcon], [null, '11222333000181', 60])
conferir('CNPJ repetido é recusado', (await D.salvarEmpresa(bruno, { razao_social: 'Y', nome_curto: 'Y', cnpj: '11222333000181', tipo: 'Empresa' })).erro, 'Já existe empresa com este CNPJ.')
conferir('CNPJ curto é recusado', (await D.salvarEmpresa(bruno, { razao_social: 'Y', nome_curto: 'Y', cnpj: '123', tipo: 'Empresa' })).erro, 'CNPJ inválido: são 14 números.')
const fn = await D.salvarFornecedor(mirela, { razao_social: 'Empreiteira Nova', cnpj_cpf: '12.345.678/0001-90', tipo: 'Empreiteiro', categorias: 'alvenaria, reboco' })
conferir('fornecedor novo: categorias viram lista', [fn.erro, fn.data?.categorias], [null, ['alvenaria', 'reboco']])
conferir('unidade com sigla repetida é recusada', (await D.salvarUnidade(bruno, { sigla: 'M²', descricao: 'x' })).erro, 'Já existe unidade com esta sigla.')
conferir('só a Diretoria cria unidade', (await D.salvarUnidade(mirela, { sigla: 'cx', descricao: 'caixa' })).erro, 'Você não tem acesso a esta informação.')
const ins = await D.salvarInsumo(mirela, { descricao: 'Pedreiro', unidade_id: 'un-m', tipo: 'Mão de obra' })
conferir('insumo novo é da fonte Própria e volta com a sigla', [ins.erro, ins.data?.fonte, ins.data?.unidade], [null, 'Própria', 'm'])
conferir('insumo sem unidade é recusado', (await D.salvarInsumo(mirela, { descricao: 'X', unidade_id: '', tipo: 'Material' })).erro, 'Escolha a unidade.')
conferir('Engenheiro não cria insumo', (await D.salvarInsumo(ricardo, { descricao: 'X', unidade_id: 'un-m', tipo: 'Material' })).erro, 'Você não tem acesso a esta informação.')
const pc = await D.salvarPlanoConta(paula, { codigo: '2.9', descricao: 'Fretes', pai_id: 'pc-2', tipo: 'Receita' })
conferir('subconta herda o tipo da conta-mãe', [pc.erro, pc.data?.tipo, pc.data?.pai_id], [null, 'Despesa', 'pc-2'])
conferir('código do plano repetido é recusado', (await D.salvarPlanoConta(paula, { codigo: '2.9', descricao: 'X', tipo: 'Despesa' })).erro, 'Já existe conta com este código.')
const cb = await D.salvarContaBancaria(paula, { empresa_id: 'emp-abcon', banco: 'Itaú', descricao: 'ABCON — Itaú', saldo_inicial: '1000.555' })
conferir('conta bancária nova: saldo em centavos e data de hoje', [cb.erro, cb.data?.saldo_inicial, cb.data?.data_saldo_inicial, cb.data?.empresa], [null, 1000.56, M.contas_bancarias.at(-1).data_saldo_inicial, 'ABCON'])
conferir('conta de empresa fora da escolhida no topo é recusada', (await D.salvarContaBancaria(ctxDe('u-paula', 'emp-corregos'), { empresa_id: 'emp-abcon', banco: 'X', descricao: 'X' })).erro, 'Escolha a empresa da conta.')
const fvs = await D.criarModeloFVS(bruno, { nome: 'Alvenaria', itens: [{ descricao: 'Prumo', criterio_aceitacao: '≤ 3 mm/m' }, { descricao: '  ' }, { descricao: 'Amarração' }] })
conferir('modelo de FVS ignora verificação em branco e numera em ordem', [fvs.erro, fvs.data?.itens.map((i) => [i.ordem, i.descricao])], [null, [[1, 'Prumo'], [2, 'Amarração']]])
conferir('modelo sem verificação é recusado', (await D.criarModeloFVS(bruno, { nome: 'X', itens: [{ descricao: '' }] })).erro, 'Escreva pelo menos uma verificação.')

// ── Revisão do "+ Novo": regras que antes só a tela segurava ──
const oficial = M.insumos.find((i) => i.fonte && i.fonte !== 'Própria')
conferir('insumo da base oficial não é alterado', (await D.salvarInsumo(mirela, { ...oficial, descricao: 'mexido' })).erro, 'Só o insumo próprio pode ser alterado; os das bases oficiais vêm da carga.')
conferir('insumo próprio é alterado', (await D.salvarInsumo(mirela, { ...ins.data, descricao: 'Pedreiro oficial' })).data?.descricao, 'Pedreiro oficial')
conferir('conta não é mãe dela mesma', (await D.salvarPlanoConta(paula, { id: 'pc-2', codigo: '2', descricao: 'Custos', pai_id: 'pc-2' })).erro, 'A conta-mãe precisa ser uma conta principal.')
conferir('subconta não é mãe', (await D.salvarPlanoConta(paula, { codigo: '2.9.1', descricao: 'X', pai_id: pc.data.id })).erro, 'A conta-mãe precisa ser uma conta principal.')
conferir('conta com subcontas não troca de tipo', (await D.salvarPlanoConta(paula, { id: 'pc-2', codigo: '2', descricao: 'Custos', pai_id: '', tipo: 'Receita' })).erro, 'Esta conta tem subcontas de outro tipo: o tipo dela não muda.')
conferir('participação zero é recusada com a frase certa', (await D.salvarEmpresa(bruno, { razao_social: 'Z', nome_curto: 'Z', cnpj: '99888777000166', tipo: 'Consórcio', participacao_abcon: '0' })).erro, 'Participação da ABCON: maior que 0 e até 100%.')
conferir('editar registro que sumiu dá frase clara', await D.salvarOrgao(bruno, { id: 'nao-existe', nome: 'X', tipo: 'Público' }).catch((e) => e.message), 'Este registro não foi encontrado. Feche e abra a tela de novo.')
conferir('"+ Novo" do contrato recusa tipo Fornecedor', [C.serveParaContrato({ tipo: 'Fornecedor' }) !== null, C.serveParaContrato({ tipo: 'Prestador de serviço' })], [true, null])
conferir('"+ Nova função" só aceita mão de obra', [C.serveComoFuncao({ tipo: 'Material' }) !== null, C.serveComoFuncao({ tipo: 'Mão de obra' })], [true, null])
conferir('"+ Nova conta" na despesa exige mãe de despesa', [C.serveParaDespesa(M.plano_contas)({ pai_id: '' }) !== null, C.serveParaDespesa(M.plano_contas)({ pai_id: 'pc-1' }) !== null, C.serveParaDespesa(M.plano_contas)({ pai_id: 'pc-2' })], [true, true, null])
conferir('mãe de despesa sugerida', C.maeDeDespesa(M.plano_contas), 'pc-2')
conferir('quem cadastra o quê', [C.podeCadastrar('Comprador', 'insumo'), C.podeCadastrar('Engenheiro', 'insumo'), C.podeCadastrar('Financeiro', 'conta'), C.podeCadastrar('Comprador', 'plano')], [true, false, true, false])

console.log(`${ok}/${tot} — camada de dados`)
if (ok !== tot) process.exit(1)
