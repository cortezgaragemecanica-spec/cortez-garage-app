-- Retira a aprovação intermediária, preservando solicitações e auditoria existentes.
begin;
create or replace function public.conferir_status_solicitado_os()
returns trigger language plpgsql set search_path=pg_catalog,public as $$
begin
 return new;
end $$;
create or replace function public.usuario_pode_fechar_os()
returns boolean language sql stable security definer set search_path=pg_catalog,public as $$
 select auth.uid() is not null and public.usuario_tem_permissao('closeOrders')
 and lower(coalesce(auth.jwt()->>'email','')) in (
 'cortezgaragemecanica@gmail.com','gust.cribas@gmail.com','gust.ribas@gmail.com',
 'gust.ribas@hotmail.com','cortezgaragemotorcycles@gmail.com')
$$;
create or replace function public.solicitar_status_os(p_order_id uuid,p_setor text,p_status text,p_pagamento jsonb default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 raise exception 'A aprovação intermediária foi retirada. Atualize o aplicativo e utilize o fechamento normal da O.S.';
end $$;
notify pgrst,'reload schema';
commit;
