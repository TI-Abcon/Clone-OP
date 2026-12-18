// Quem vê o quê: tela inicial, obras visíveis e valores em R$.
import { readFileSync, readdirSync } from 'node:fs'
import { telaInicial, podeVerValores, obrasVisiveis, podeAbrirTela, menuDoPerfil, perfilPode, ACOES_DO_SISTEMA, PERFIS } from '../src/lib/perfis.js'

let ok = 0, tot = 0
function conferir(d, real, esperado) {
  tot++
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++
  else console.log(`  ✗ ${d}\n     esperado: ${JSON.stringify(esperado)}\n     veio:     ${JSON.stringify(real)}`)
}

conferir('Diretoria abre no Painel', telaInicial('Diretoria'), 'painel')
conferir('Engenheiro abre em Obras', telaInicial('Engenheiro'), 'obras')
conferir('Assistente abre em Obras', telaInicial('Assistente técnico'), 'obras')
conferir('Comprador abre em Solicitações', telaInicial('Comprador'), 'solicitacoes')
conferir('Financeiro abre em Contas a pagar', telaInicial('Financeiro'), 'pagar')
conferir('Pendente não tem tela', telaInicial('Pendente'), null)

conferir('Assistente técnico não vê valores', podeVerValores('Assistente técnico'), false)
conferir('Engenheiro vê valores', podeVerValores('Engenheiro'), true)

const obras = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
const membros = [{ obra_id: 'a', profile_id: 'eng' }, { obra_id: 'b', profile_id: 'ass' }]
conferir('Engenheiro vê só as obras dele', obrasVisiveis(obras, { id: 'eng', role: 'Engenheiro', ativo: true }, membros).map((o) => o.id), ['a'])
conferir('Assistente vê só as obras dele', obrasVisiveis(obras, { id: 'ass', role: 'Assistente técnico', ativo: true }, membros).map((o) => o.id), ['b'])
conferir('Comprador vê todas', obrasVisiveis(obras, { id: 'x', role: 'Comprador', ativo: true }, membros).length, 3)
conferir('Pendente não vê nenhuma', obrasVisiveis(obras, { id: 'x', role: 'Pendente', ativo: true }, membros).length, 0)
conferir('Inativo não vê nenhuma', obrasVisiveis(obras, { id: 'x', role: 'Diretoria', ativo: false }, membros).length, 0)

conferir('Assistente não abre Nova solicitação', podeAbrirTela('Assistente técnico', 'nova-solicitacao'), false)
conferir('Engenheiro abre Nova solicitação', podeAbrirTela('Engenheiro', 'nova-solicitacao'), true)
conferir('Engenheiro não abre Contas a pagar', podeAbrirTela('Engenheiro', 'pagar'), false)
conferir('Comprador abre Contas a pagar', podeAbrirTela('Comprador', 'pagar'), true)
conferir('Financeiro abre Cadastros', podeAbrirTela('Financeiro', 'cadastros'), true)
conferir('Engenheiro não abre Cadastros', podeAbrirTela('Engenheiro', 'cadastros'), false)
conferir('Só a Diretoria tem Aprovações no menu',
  ['Diretoria', 'Engenheiro', 'Assistente técnico', 'Comprador', 'Financeiro'].filter((r) => menuDoPerfil(r).some((i) => i.id === 'aprovacoes')),
  ['Diretoria'])

// Quem pode cada ação (uma lista só, usada pela tela e pela camada de dados)
const quem = (acao) => PERFIS.filter((r) => perfilPode(r, acao))
conferir('só a Diretoria aprova', quem('aprovar'), ['Diretoria'])
conferir('só a Diretoria assina aditivo', quem('assinarAditivo'), ['Diretoria'])
conferir('quem compra: Diretoria e Comprador', quem('comprar'), ['Diretoria', 'Comprador'])
conferir('quem dá baixa: Diretoria e Financeiro', quem('movimentarFinanceiro'), ['Diretoria', 'Financeiro'])
conferir('Assistente técnico registra campo mas não fecha RDO', [perfilPode('Assistente técnico', 'registrarCampo'), perfilPode('Assistente técnico', 'fecharRDO')], [true, false])
conferir('Assistente técnico nunca compra nem fatura', ['solicitarCompra', 'comprar', 'faturarMedicao', 'verContasPagar'].map((a) => perfilPode('Assistente técnico', a)), [false, false, false, false])
conferir('Pendente não faz nada', ACOES_DO_SISTEMA.filter((a) => perfilPode('Pendente', a)), [])
let erroAcao = null
try { perfilPode('Diretoria', 'acaoQueNaoExiste') } catch (e) { erroAcao = e.message }
conferir('ação com nome errado avisa em vez de negar calada', erroAcao, 'Ação desconhecida: acaoQueNaoExiste')

// Toda ação citada nas telas e na camada de dados existe na lista
const fontes = ['src/lib/dados.js', ...readdirSync('src/screens').map((f) => `src/screens/${f}`)]
const citadas = new Set(fontes.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/(?:perfilPode\([^,]+|pode\(ctx), '([a-zA-Z]+)'\)/g)].map((m) => m[1])))
conferir('nenhuma ação citada fora da lista', [...citadas].filter((a) => !ACOES_DO_SISTEMA.includes(a)), [])
conferir('as telas e a camada de dados usam a lista', citadas.size > 15, true)

// "+ Novo" só aparece para quem o banco deixa gravar: a lista de cada ação de cadastro
// é a mesma da política de insert da migration (divergiu, o botão aparece e o banco recusa).
const sql = readFileSync('supabase/migrations/20261217000002-cadastros-obras.sql', 'utf8')
const politica = (nome) => [...sql.match(new RegExp(`create policy ${nome} [^;]*array\\[([^\\]]*)\\]`))[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).sort()
for (const [acao, nomes] of Object.entries({
  cadastrarOrgao: ['orgaos_insert'], cadastrarEmpresa: ['empresas_insert'], cadastrarFornecedor: ['fornecedores_insert'],
  cadastrarUnidade: ['unidades_write'], cadastrarInsumo: ['insumos_insert'], cadastrarFinanceiro: ['plano_insert', 'contas_insert'],
  cadastrarModeloFVS: ['fvs_modelos_insert', 'fvs_mi_insert'],
})) for (const n of nomes) conferir(`${acao} = política ${n}`, quem(acao).sort(), politica(n))

console.log(`${ok}/${tot} — perfis`)
process.exit(ok === tot ? 0 : 1)
