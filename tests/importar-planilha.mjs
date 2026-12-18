// Importar a planilha do Excel: leitor de .xlsx, interpretação (etapas × itens) e a gravação no mock.
import { readFileSync } from 'node:fs'
import * as M from '../src/lib/mockData.js'
import * as D from '../src/lib/dados.js'
import { abrirXlsx } from '../src/lib/xlsx.js'
import { acharCabecalho, ordenarAbas, interpretarPlanilha, siglaBonita, acharUnidade, fonteDaBase, acharServico, custoEPreco, situacaoAoImportar, resumoPorFonte, podeImportarPlanilha } from '../src/lib/importar-planilha.js'
import { explodirComposicao, quantidadeOrcada } from '../src/lib/planilha.js'

let ok = 0, tot = 0
function conferir(d, real, esperado) {
  tot++
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++
  else console.log(`  ✗ ${d}\n     esperado: ${JSON.stringify(esperado)}\n     veio:     ${JSON.stringify(real)}`)
}

// ── Leitor ──
const x = await abrirXlsx(readFileSync(new URL('./fixtures/planilha-exemplo.xlsx', import.meta.url)))
conferir('lê os nomes das abas, com acento', x.abas, ['CPU', 'Planilha Orçamentária'])
const linhas = await x.linhas('Planilha Orçamentária')
conferir('texto com acento e &', linhas[4][3], 'Remoção de entulho & carga')
conferir('número vem como número', linhas[4][5], 10)
conferir('linha vazia vira linha sem células', linhas[1], [])
conferir('lê só o começo da aba', (await x.linhas('Planilha Orçamentária', 3)).length, 3)
let erroZip = null
try { await abrirXlsx(new TextEncoder().encode('não sou um excel')) } catch (e) { erroZip = e.message }
conferir('arquivo que não é Excel dá frase clara', erroZip, 'Este arquivo não é um Excel (.xlsx) válido.')
let erroMinusculo = null
try { await abrirXlsx(new Uint8Array(5)) } catch (e) { erroMinusculo = e.message }
conferir('arquivo minúsculo dá a mesma frase', erroMinusculo, 'Este arquivo não é um Excel (.xlsx) válido.')
const vazias = await abrirXlsx(readFileSync(new URL('./fixtures/linhas-vazias.xlsx', import.meta.url)))
conferir('linha vazia <row/>, texto vazio <si/> e linha sem número não deslocam nada', await vazias.linhas('Plan1'), [['a'], [], [null, null, 'bc'], [7]])

// ── Qual aba ──
const cands = []
for (const nome of x.abas) cands.push({ nome, cabecalho: acharCabecalho(await x.linhas(nome, 60)) })
conferir('escolhe a aba com cabeçalho de planilha', ordenarAbas(cands).map((c) => c.nome), ['Planilha Orçamentária'])

// ── Interpretação ──
const r = interpretarPlanilha(linhas)
conferir('cabeçalho na linha 3', r.linhaCabecalho, 3)
conferir('preço "C/ BDI" é reconhecido', r.precosComBdi, true)
conferir('etapas, subetapa e itens com a numeração do arquivo', r.linhas.map((l) => [l.tipo, l.numero]),
  [['Etapa', '1'], ['Item', '1.1'], ['Item', '1.2'], ['Etapa', '2'], ['Subetapa', '2.1'], ['Item', '2.1.1']])
conferir('item fica embaixo da subetapa', r.linhas[5].pai, 4)
conferir('SUBTOTAL, TOTAL GERAL e rodapé sem item ficam de fora', r.linhas.some((l) => /TOTAL|Observa/.test(l.descricao)), false)
conferir('quantidade digitada como texto brasileiro', r.linhas[2].quantidade, 1234.56)
conferir('avisa item sem preço', r.avisos, ['1 item está sem preço unitário.'])
conferir('sem cabeçalho, erro claro', interpretarPlanilha([['a', 'b'], [1, 2]]).erro, 'Não achei o cabeçalho da planilha (colunas de descrição, unidade e quantidade).')
const semItem = interpretarPlanilha([['DESCRIÇÃO', 'UNID', 'QTDE'], ['Etapa só']])
conferir('cabeçalho sem item embaixo', semItem.erro, 'Achei o cabeçalho, mas nenhum item (linha com unidade) embaixo dele.')
const semNumero = interpretarPlanilha([['CÓDIGO', 'DESCRIÇÃO', 'UNID', 'QTDE', 'CUSTO'], [null, 'Etapa A'], ['1', 'x', 'M2', 2, 10], [null, 'Etapa B'], ['2', 'y', 'UN', 1, 5]])
conferir('sem coluna de item, numeração gerada', semNumero.linhas.map((l) => l.numero), ['1', '1.1', '2', '2.1'])
conferir('custo sem BDI por padrão', semNumero.precosComBdi, false)

// ── Unidade, fonte, serviço, preço ──
conferir('siglas do Excel no formato do cadastro', ['M2', 'M3', 'UN.', 'KG', 'MÊS'].map(siglaBonita), ['m²', 'm³', 'un', 'kg', 'mês'])
conferir('acha unidade sem ligar para acento e caixa', acharUnidade('M2', M.unidades)?.id, 'un-m2')
conferir('fontes da planilha → bases', ['EDIF', 'SIURB-INFRA', 'CDHU-CPOS', 'CDHU', 'SINAPI', 'SINAPI-INS', 'CPU', 'FDE'].map(fonteDaBase), ['PMSP-EDIF', 'PMSP-INFRA', 'CDHU-CPOS', 'CDHU', 'SINAPI', null, 'Própria', 'FDE'])
conferir('CPU entra como Própria; sem base, Não encontrada', [situacaoAoImportar({ fonte: 'CPU' }, null), situacaoAoImportar({ fonte: 'EDIF' }, null), situacaoAoImportar({ fonte: 'EDIF' }, { id: 's' })], ['Própria', 'Não encontrada', 'Encontrada na base'])
conferir('resumo por fonte', resumoPorFonte([{ fonte: 'EDIF', situacao_composicao: 'Encontrada na base' }, { fonte: 'EDIF', situacao_composicao: 'Não encontrada' }, { fonte: 'CPU', situacao_composicao: 'Própria' }]),
  [{ fonte: 'EDIF', itens: 2, encontrados: 1, proprios: 0 }, { fonte: 'CPU', itens: 1, encontrados: 0, proprios: 1 }])
conferir('só importa quem edita a obra, e só com a planilha vazia', [podeImportarPlanilha('Engenheiro', []), podeImportarPlanilha('Engenheiro', [{}]), podeImportarPlanilha('Comprador', [])], [true, false, false])
// Composição com auxiliar: a auxiliar (argamassa) é aberta e o insumo repetido é somado
const comp = [
  { servico_id: 'S', insumo_id: 'cimento', coeficiente: 2 },
  { servico_id: 'S', servico_auxiliar_id: 'ARG', coeficiente: 0.5 },
  { servico_id: 'ARG', insumo_id: 'cimento', coeficiente: 4 },
  { servico_id: 'ARG', insumo_id: 'areia', coeficiente: 1.2 },
  { servico_id: 'ARG', servico_auxiliar_id: 'S', coeficiente: 1 }, // ciclo: cortado
]
conferir('explode auxiliar e soma insumo repetido', [...explodirComposicao('S', comp)].sort(), [['areia', 0.6], ['cimento', 4]])
conferir('quantidade orçada guarda 6 casas', quantidadeOrcada(0.0123, 237.72), 2.923956)
conferir('acha serviço pelo código antigo', acharServico({ codigo: '10107', fonte: 'EDIF' }, M.base_servicos, M.bases_referencia, 'Com desoneração')?.id, 's-tapume')
conferir('acha serviço pelo código novo, de qualquer jeito escrito', acharServico({ codigo: '01.020.001', fonte: 'EDIF' }, M.base_servicos, M.bases_referencia, 'Com desoneração')?.id, 's-placa')
conferir('código de outra fonte não liga', acharServico({ codigo: '10107', fonte: 'SINAPI' }, M.base_servicos, M.bases_referencia, 'Com desoneração'), null)
conferir('custo → preço com BDI (centavos)', custoEPreco(100, 24.5, false), { custo_unitario: 100, preco_unitario: 124.5 })
conferir('preço com BDI → custo', custoEPreco(124.5, 24.5, true), { custo_unitario: 100, preco_unitario: 124.5 })
conferir('sem preço fica sem preço', custoEPreco(null, 24.5, false), { custo_unitario: null, preco_unitario: null })

// ── Gravação (mock) ──
const ctx = (id) => ({ profile: M.profiles.find((p) => p.id === id), empresaId: '' })
const bruno = ctx('u-bruno'), ricardo = ctx('u-ricardo')
const vazia = M.obras.find((o) => !M.planilha_itens.some((i) => i.obra_id === o.id))
const comPlanilha = M.planilha_itens[0].obra_id
conferir('obra com planilha não importa de novo', (await D.previaImportacao(bruno, comPlanilha, r, { bdi: 24.5 })).erro, 'Esta obra já tem planilha. Mudanças agora entram por aditivo.')
conferir('sem BDI não importa', (await D.previaImportacao(bruno, vazia.id, r, { bdi: '' })).erro, 'Informe o BDI da obra (de 0 a 100%).')
conferir('quem não edita a obra não importa', (await D.previaImportacao(ricardo, vazia.id, r, { bdi: 24.5 })).erro, 'Você não tem acesso a esta informação.')
const pv = await D.previaImportacao(bruno, vazia.id, r, { bdi: 24.5, precosComBdi: true })
conferir('prévia: contagem e ligação à base', [pv.data.etapas, pv.data.itens, pv.data.encontrados], [3, 3, 2])
conferir('prévia: unidade nova só a que falta', pv.data.unidadesNovas, [])
conferir('prévia não grava nada', M.planilha_itens.some((i) => i.obra_id === vazia.id), false)
const antes = M.planilha_item_insumos.length
const imp = await D.importarPlanilha(bruno, vazia.id, r, { bdi: 24.5, precosComBdi: true })
conferir('importa', [imp.erro, imp.data.itens], [null, 3])
const gravados = M.planilha_itens.filter((i) => i.obra_id === vazia.id)
const i11 = gravados.find((i) => i.numero === '1.1')
conferir('item ligado: preço do arquivo e custo sem BDI', [i11.preco_unitario, i11.custo_unitario, i11.situacao_composicao], [125.5, 100.8032, 'Encontrada na base'])
conferir('subetapa pendurada na etapa', gravados.find((i) => i.numero === '2.1').pai_id, gravados.find((i) => i.numero === '2').id)
conferir('item ligado traz a composição da base (saldo de compra)', M.planilha_item_insumos.length > antes, true)
conferir('obra sem BDI ganha o BDI usado', M.obras.find((o) => o.id === vazia.id).bdi_obra, 24.5)
conferir('a planilha importada abre', (await D.listarPlanilha(bruno, vazia.id)).data.length, 6)

console.log(`${ok}/${tot} — importar planilha`)
process.exit(ok === tot ? 0 : 1)
