-- ============================================================
-- Funções de gatilho (travas, auditoria, cadastro) só rodam pelo gatilho:
-- ninguém precisa chamá-las direto. Fecha a execução para public/anon/authenticated
-- (o gatilho continua disparando normalmente).
-- As funções usadas nas regras (pode_ver_obra, edita_obra, eh...) continuam liberadas
-- para authenticated de propósito: a RLS precisa delas.
-- ============================================================
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as assinatura
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prorettype = 'trigger'::regtype
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.assinatura);
  end loop;
end $$;
