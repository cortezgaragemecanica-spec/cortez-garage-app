-- Migração aditiva. Não altera nem apaga registros existentes ao instalar.
begin;
create or replace function public.criar_os_segura(p_setor text,p_cliente jsonb,p_veiculo jsonb,p_row jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare ct text;vt text;ot text;cid uuid;vid uuid;oid uuid:=(p_row->>'id')::uuid;requested integer:=coalesce((p_row->>'numero')::integer,0);next_number integer;plate text:=upper(trim(coalesce(p_veiculo->>'plate','')));row_data jsonb;payload jsonb;
begin
 if auth.uid() is null or not public.usuario_tem_permissao('editOrders') then raise exception 'Sem permissão para criar O.S.' using errcode='42501';end if;
 if p_setor is null or p_setor not in ('mecanica','auto_eletrica') then raise exception 'Setor inválido';end if;
 if p_setor='auto_eletrica' and not public.operador_dos_setores() then raise exception 'Acesso operacional não autorizado' using errcode='42501';end if;
 if coalesce((p_row->'dados_extras'->>'sectorMaster')::boolean,false) and not public.operador_dos_setores() then raise exception 'Acesso operacional não autorizado' using errcode='42501';end if;
 if oid is null or trim(coalesce(p_cliente->>'name',''))='' or plate='' then raise exception 'Confirme cliente e veículo antes de criar a O.S.';end if;
 ct:=case when p_setor='auto_eletrica' then 'ae_clientes' else 'clientes' end;vt:=case when p_setor='auto_eletrica' then 'ae_veiculos' else 'veiculos' end;ot:=case when p_setor='auto_eletrica' then 'ae_ordens_servico' else 'ordens_servico' end;
 perform pg_advisory_xact_lock(hashtext('cortez-criar-os-numero-v1'));
 execute format('select to_jsonb(o) from public.%I o where id=$1',ot) into row_data using oid;if row_data is not null then if coalesce((row_data->'dados_extras'->>'sectorMaster')::boolean,false) and not public.operador_dos_setores() then raise exception 'Acesso operacional não autorizado' using errcode='42501';end if;return row_data-'fotos';end if;
 execute format('select to_jsonb(o) from public.%I o where lower(coalesce(dados_extras->''client''->>''name'',''''))=lower(coalesce($1,'''')) and lower(coalesce(dados_extras->''vehicle''->>''plate'',''''))=lower($2) and ((data_entrada at time zone ''UTC'')::date)=((coalesce($3,now()) at time zone ''UTC'')::date) and lower(coalesce(reclamacao,''''))=lower(coalesce($4,'''')) limit 1',ot) into row_data using p_cliente->>'name',plate,(p_row->>'data_entrada')::timestamptz,p_row->>'reclamacao';
 if row_data is not null then if coalesce((row_data->'dados_extras'->>'sectorMaster')::boolean,false) and not public.operador_dos_setores() then raise exception 'Acesso operacional não autorizado' using errcode='42501';end if;return row_data-'fotos';end if;
 select greatest(coalesce((select max(numero) from public.ordens_servico),0),coalesce((select max(numero) from public.ae_ordens_servico),0))+1 into next_number;
 if requested>0 and not exists(select 1 from public.ordens_servico where numero=requested) and not exists(select 1 from public.ae_ordens_servico where numero=requested) then next_number:=requested;end if;
 execute format('select id from public.%I where id=$1',ct) into cid using nullif(p_cliente->>'id','')::uuid;
 if cid is null and nullif(trim(p_cliente->>'cpf'),'') is not null then execute format('select id from public.%I where cpf=$1 limit 1',ct) into cid using trim(p_cliente->>'cpf');end if;
 if cid is null and nullif(trim(p_cliente->>'phone'),'') is not null then execute format('select id from public.%I where telefone=$1 and lower(trim(nome))=lower(trim($2)) limit 1',ct) into cid using trim(p_cliente->>'phone'),p_cliente->>'name';end if;
 if cid is null then cid:=coalesce(nullif(p_cliente->>'id','')::uuid,gen_random_uuid());execute format('insert into public.%I(id,nome,telefone,cpf,endereco,email,observacoes) values($1,$2,$3,$4,$5,$6,$7)',ct) using cid,p_cliente->>'name',nullif(p_cliente->>'phone',''),nullif(p_cliente->>'cpf',''),nullif(p_cliente->>'address',''),nullif(p_cliente->>'email',''),nullif(p_cliente->>'notes','');end if;
 execute format('update public.%I set nome=coalesce(nullif($2,''''),nome),telefone=coalesce(nullif($3,''''),telefone),cpf=coalesce(nullif($4,''''),cpf),endereco=coalesce(nullif($5,''''),endereco) where id=$1',ct) using cid,p_cliente->>'name',p_cliente->>'phone',p_cliente->>'cpf',p_cliente->>'address';
 execute format('select id from public.%I where upper(placa)=$1 limit 1',vt) into vid using plate;
 if vid is null then vid:=coalesce(nullif(p_veiculo->>'id','')::uuid,gen_random_uuid());execute format('insert into public.%I(id,cliente_id,placa,modelo,marca,ano,cor,quilometragem,combustivel) values($1,$2,$3,$4,$5,$6,$7,$8,$9)',vt) using vid,cid,plate,p_veiculo->>'model',nullif(p_veiculo->>'brand',''),nullif(p_veiculo->>'year',''),nullif(p_veiculo->>'color',''),nullif(p_veiculo->>'km','')::numeric,nullif(p_veiculo->>'fuel','');end if;
 execute format('update public.%I set modelo=coalesce(nullif($2,''''),modelo),ano=coalesce(nullif($3,''''),ano),cor=coalesce(nullif($4,''''),cor),quilometragem=coalesce($5,quilometragem),combustivel=coalesce(nullif($6,''''),combustivel) where id=$1',vt) using vid,p_veiculo->>'model',p_veiculo->>'year',p_veiculo->>'color',nullif(p_veiculo->>'km','')::numeric,p_veiculo->>'fuel';
 payload:=p_row||jsonb_build_object('id',oid,'numero',next_number,'cliente_id',cid,'veiculo_id',vid,'dados_extras',coalesce(p_row->'dados_extras','{}'::jsonb)||jsonb_build_object('client',p_cliente||jsonb_build_object('id',cid),'vehicle',p_veiculo||jsonb_build_object('id',vid,'clientId',cid)));
 execute format('insert into public.%I(id,numero,cliente_id,veiculo_id,reclamacao,diagnostico,observacoes,avarias,mecanico,status,mao_obra,valor_pecas,desconto,total,pagamento,checklist,fotos,dados_extras,data_entrada) select id,numero,cliente_id,veiculo_id,reclamacao,diagnostico,observacoes,avarias,mecanico,coalesce(status,''Aguardando diagnóstico''),coalesce(mao_obra,0),coalesce(valor_pecas,0),coalesce(desconto,0),coalesce(total,0),pagamento,coalesce(checklist,''[]''::jsonb),coalesce(fotos,''[]''::jsonb),dados_extras,coalesce(data_entrada,now()) from jsonb_populate_record(null::public.%I,$1) returning to_jsonb(%I.*)',ot,ot,ot) into row_data using payload;
 return row_data;
end $$;
revoke all on function public.criar_os_segura(text,jsonb,jsonb,jsonb) from public,anon;
grant execute on function public.criar_os_segura(text,jsonb,jsonb,jsonb) to authenticated;
create or replace function public.salvar_os_setores_seguro(p_row jsonb,p_source text,p_expected timestamptz)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare current_version timestamptz;row_data jsonb;result_row jsonb;
begin
 if not public.operador_dos_setores() or not public.usuario_tem_permissao('editOrders') then raise exception 'Sem permissão para salvar O.S.' using errcode='42501';end if;
 if p_source='auto_eletrica' then select to_jsonb(o) into row_data from public.ae_ordens_servico o where id=(p_row->>'id')::uuid for update;
 elsif p_source='mecanica' then select to_jsonb(o) into row_data from public.ordens_servico o where id=(p_row->>'id')::uuid for update;
 else raise exception 'Setor inválido';end if;
 if not found then raise exception 'O.S. não encontrada';end if;
 current_version:=(row_data->>'atualizado_em')::timestamptz;
 if current_version is distinct from p_expected then raise exception 'OS_VERSION_CONFLICT';end if;
 result_row:=public.salvar_os_setores(row_data||p_row,p_source);return result_row-'fotos';
end $$;
create or replace function public.aplicar_fechamento_os_seguro(p_order_id uuid,p_setor text,p_expected timestamptz,p_plan jsonb,p_receipt jsonb,p_payment text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare op jsonb; data jsonb; relation text; existing jsonb; id_record uuid; ref text; saved jsonb:='[]'; row_data jsonb; order_data jsonb; order_table text; result_order jsonb;
begin
 if not public.operador_dos_setores() or not public.usuario_pode_fechar_os() then raise exception 'Sem permissão para fechar O.S.' using errcode='42501';end if;
 if p_setor is null or p_setor not in ('mecanica','auto_eletrica') then raise exception 'Setor inválido'; end if;
 order_table:=case when p_setor='auto_eletrica' then 'ae_ordens_servico' else 'ordens_servico' end;
 execute format('select to_jsonb(o) from public.%I o where id=$1 for update',order_table) into order_data using p_order_id;
 if order_data is null then raise exception 'O.S. não encontrada';end if;
 if order_data->>'status'='Entregue' then return jsonb_build_object('order',order_data,'records','[]'::jsonb);end if;
 if (order_data->>'atualizado_em')::timestamptz is distinct from p_expected then raise exception 'OS_VERSION_CONFLICT';end if;
 if order_data->>'status'<>'Pronto para entrega' then raise exception 'A O.S. precisa estar pronta para entrega';end if;
 if p_receipt is null or (p_receipt->>'total')::numeric is distinct from (order_data->>'total')::numeric then raise exception 'Total do fechamento não confere';end if;
 if p_plan is null or jsonb_typeof(p_plan)<>'array' or jsonb_array_length(p_plan)>2000 then raise exception 'Plano inválido';end if;
 for op in select value from jsonb_array_elements(p_plan) loop
  if op->>'sector' is null or op->>'sector' not in ('mecanica','auto_eletrica') then raise exception 'Setor inválido';end if;
  if not coalesce((order_data->'dados_extras'->>'sectorMaster')::boolean,false) and op->>'sector'<>p_setor then raise exception 'Lançamento fora do setor da O.S.';end if;
  relation:=case when op->>'sector'='auto_eletrica' then 'ae_lancamentos_financeiros' else 'lancamentos_financeiros' end;data:=op->'body';
  if op->>'method'='POST' then
   if data->>'os_id' is distinct from p_order_id::text or not coalesce(public.lancamento_pertence_fechamento_os(data->>'categoria',data->>'referencia',p_order_id),false) then raise exception 'Lançamento fora da O.S.';end if;
   execute format('insert into public.%I(categoria,movimento,descricao,valor,vencimento,status,mecanico,forma_pagamento,os_id,referencia,semana_inicio) select categoria,movimento,descricao,valor,vencimento,status,mecanico,forma_pagamento,os_id,referencia,semana_inicio from jsonb_populate_record(null::public.%I,$1) on conflict(referencia) where referencia is not null do nothing returning to_jsonb(%I.*)',relation,relation,relation) into row_data using data;
   if row_data is not null then saved:=saved||jsonb_build_array(row_data);end if;
  else
   id_record:=(op->>'id')::uuid;execute format('select to_jsonb(f) from public.%I f where id=$1 and os_id=$2 for update',relation) into existing using id_record,p_order_id;
   if existing is null or not public.lancamento_pertence_fechamento_os(existing->>'categoria',existing->>'referencia',p_order_id) then raise exception 'Lançamento não pertence ao fechamento';end if;
   if existing->>'status'='Realizado' then continue;end if;
   if op->>'method'='DELETE' then execute format('delete from public.%I where id=$1 and status<>''Realizado''',relation) using id_record;
   elsif op->>'method'='PATCH' then
    data:=existing||data;
    if data->>'os_id' is distinct from p_order_id::text or data->>'referencia' is distinct from existing->>'referencia' then raise exception 'Vínculo inválido';end if;
    execute format('update public.%I f set categoria=x.categoria,movimento=x.movimento,descricao=x.descricao,valor=x.valor,vencimento=x.vencimento,status=x.status,mecanico=x.mecanico,forma_pagamento=x.forma_pagamento,semana_inicio=x.semana_inicio from jsonb_populate_record(null::public.%I,$1) x where f.id=$2',relation,relation) using data,id_record;
   else raise exception 'Operação inválida';end if;
  end if;
 end loop;
 execute format('update public.%I set status=''Entregue'',pagamento=$2,entregue_em=coalesce(entregue_em,now()),dados_extras=coalesce(dados_extras,''{}''::jsonb)||jsonb_build_object(''closingReceipt'',$3) where id=$1 returning to_jsonb(%I.*)',order_table,order_table) into result_order using p_order_id,p_payment,p_receipt;
 if coalesce((order_data->'dados_extras'->>'sectorMaster')::boolean,false) then update public.ae_ordens_servico set status='Entregue',pagamento=p_payment,entregue_em=coalesce(entregue_em,now()) where id=p_order_id;end if;
 return jsonb_build_object('order',result_order-'fotos','records',saved);
end $$;
create or replace function public.finalizar_os_pronta_seguro(p_order_id uuid,p_setor text,p_order_number text,p_items jsonb,p_expected timestamptz)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare row_data jsonb;
begin
 if not public.operador_dos_setores() or not public.usuario_tem_permissao('readyOrders') then raise exception 'Sem permissão para finalizar O.S.' using errcode='42501';end if;
 if p_setor='mecanica' then select to_jsonb(o) into row_data from public.ordens_servico o where id=p_order_id for update;
 elsif p_setor='auto_eletrica' then select to_jsonb(o) into row_data from public.ae_ordens_servico o where id=p_order_id for update;
 else raise exception 'Setor inválido';end if;
 if row_data is null then raise exception 'O.S. não encontrada';end if;
 if row_data->>'status' in ('Pronto para entrega','Entregue') then return jsonb_build_object('alreadyProcessed',true,'missing','[]'::jsonb);end if;
 if (row_data->>'atualizado_em')::timestamptz is distinct from p_expected then raise exception 'OS_VERSION_CONFLICT';end if;
 if coalesce((row_data->'dados_extras'->>'sectorMaster')::boolean,false) then return public.finalizar_os_mista(p_order_id,p_order_number,p_items);end if;
 if p_setor='auto_eletrica' then return cortez_ae_private.finalizar_os_pronta(p_order_id,p_order_number,p_items);end if;
 return public.finalizar_os_pronta(p_order_id,p_order_number,p_items);
end $$;
revoke all on function public.finalizar_os_pronta_seguro(uuid,text,text,jsonb,timestamptz) from public,anon;
grant execute on function public.finalizar_os_pronta_seguro(uuid,text,text,jsonb,timestamptz) to authenticated;
revoke all on function public.salvar_os_setores_seguro(jsonb,text,timestamptz),public.aplicar_fechamento_os_seguro(uuid,text,timestamptz,jsonb,jsonb,text) from public,anon;
grant execute on function public.salvar_os_setores_seguro(jsonb,text,timestamptz),public.aplicar_fechamento_os_seguro(uuid,text,timestamptz,jsonb,jsonb,text) to authenticated;
notify pgrst,'reload schema';
commit;
