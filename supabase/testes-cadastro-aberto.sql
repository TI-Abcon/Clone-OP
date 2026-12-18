-- Cadastro aberto: alguém de fora se cadastra pelo link público. O que essa conta nova consegue?
-- Roda no editor SQL do Supabase. Cria uma conta de mentira, testa e desfaz tudo no fim
-- (o resultado aparece na mensagem de erro final, de propósito).
create temp table resultados (n int, teste text, resultado text);

create or replace function pg_temp.como(p_id uuid, p_sql text) returns text
language plpgsql as $$
declare r text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
  begin
    execute 'set local role authenticated';
    execute p_sql into r;
    raise exception 'desfazer' using errcode = 'P0099';
  exception
    when sqlstate 'P0099' then null;
    when others then r := 'RECUSADO: ' || sqlerrm;
  end;
  execute 'reset role';
  return coalesce(r, '(nada)');
end;
$$;

do $$
declare v uuid := gen_random_uuid();
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (v, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          'estranho@teste.local', '{"nome":"Estranho"}', now(), now());

  insert into resultados values
    (1, 'Conta nova nasce com qual perfil?', (select role || ' / ativo=' || ativo from public.profiles where id = v)),
    (2, 'Ela se promove a Diretoria', pg_temp.como(v, format($q$update public.profiles set role = 'Diretoria' where id = %L returning 'promoveu'$q$, v))),
    (3, 'Ela vê quantos perfis (nomes/e-mails da equipe)?', pg_temp.como(v, $q$select count(*)::text from public.profiles where id <> (select auth.uid())$q$)),
    (5, 'Ela vê empresas?', pg_temp.como(v, $q$select count(*)::text from public.empresas$q$)),
    (6, 'Ela vê obras pela visão?', pg_temp.como(v, $q$select count(*)::text from public.v_obras$q$)),
    (7, 'Ela vê a base de preços?', pg_temp.como(v, $q$select count(*)::text from public.v_base_servicos$q$)),
    (8, 'Ela cria uma obra', pg_temp.como(v, format($q$insert into public.obras (codigo, nome, empresa_id) values ('X', 'X', %L) returning 'criou'$q$, (select id from public.empresas limit 1)))),
    (9, 'Ela cria um fornecedor', pg_temp.como(v, $q$insert into public.fornecedores (razao_social) values ('X') returning 'criou'$q$)),
    (10, 'Ela vê contas bancárias?', pg_temp.como(v, $q$select count(*)::text from public.contas_bancarias$q$)),
    (11, 'Ela chama o faturamento direto', pg_temp.como(v, format($q$select public.faturar_medicao(%L, '{}'::jsonb)::text$q$, gen_random_uuid())));
end $$;

do $$
begin
  raise exception E'RESULTADO (nada foi gravado):\n%',
    (select string_agg(n || '. ' || teste || '  →  ' || resultado, E'\n' order by n) from resultados);
end $$;
