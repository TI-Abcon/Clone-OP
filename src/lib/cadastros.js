import { perfilPode } from './perfis.js'

// Listas fixas dos cadastros. Os textos são idênticos aos CHECK do banco
// (supabase/migrations/20261217000002-cadastros-obras.sql): divergiu, o salvamento falha.
export const TIPOS_EMPRESA = ['Empresa', 'Consórcio']
export const TIPOS_ORGAO = ['Público', 'Privado']
export const TIPOS_FORNECEDOR = ['Fornecedor', 'Empreiteiro', 'Prestador de serviço']
export const TIPOS_INSUMO = ['Material', 'Mão de obra', 'Equipamento', 'Serviço de terceiro', 'Outro']
export const TIPOS_PLANO = ['Receita', 'Despesa']

export const soDigitos = (v) => String(v ?? '').replace(/\D/g, '')
export const texto = (v) => String(v ?? '').trim()

/** Que ação de perfis.js libera criar cada cadastro (a mesma regra da política de insert do banco). */
const ACAO_DO_CADASTRO = {
  orgao: 'cadastrarOrgao', empresa: 'cadastrarEmpresa', fornecedor: 'cadastrarFornecedor', unidade: 'cadastrarUnidade',
  insumo: 'cadastrarInsumo', plano: 'cadastrarFinanceiro', conta: 'cadastrarFinanceiro', fvs: 'cadastrarModeloFVS',
}
export const podeCadastrar = (role, tipo) => perfilPode(role, ACAO_DO_CADASTRO[tipo])

// O "+ Novo" de um seletor filtrado só aceita o que o filtro aceita: cada regra devolve
// a frase do erro, ou null quando serve.
export const serveParaContrato = (f) => (f.tipo === 'Fornecedor' ? 'Contrato é com empreiteiro ou prestador de serviço: troque o tipo.' : null)
export const serveParaCotacao = (f) => (f.tipo === 'Fornecedor' ? null : 'Na cotação entram só fornecedores do tipo "Fornecedor".')
export const serveComoFuncao = (f) => (f.tipo === 'Mão de obra' ? null : 'Função do efetivo é um insumo do tipo "Mão de obra".')
/** Despesa a pagar é lançada numa subconta de despesa. */
export const serveParaDespesa = (plano) => (f) => (plano.find((p) => p.id === f.pai_id)?.tipo === 'Despesa' ? null : 'Escolha uma conta-mãe de despesa: o lançamento vai numa subconta.')
export const maeDeDespesa = (plano) => plano.find((p) => p.tipo === 'Despesa' && !p.pai_id)?.id ?? ''
