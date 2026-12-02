-- Teste de integração isolado por transação. Não há COMMIT e não utiliza estoque real.
begin;
do $test$
declare
 cid uuid:='1d03328f-5982-4b4f-9bc7-861d8c46c715';
 vid uuid:='21b28fc5-4c42-478b-9864-e47cec5789ab';
 oid uuid:='d5fe3d4b-bca8-457d-9073-953aa4ace12e';
 stock_id uuid:='b5175288-27bd-4f75-81cf-0701addc128c';
 oid2 uuid:='7d804bbe-6ba7-43c0-882a-e49cab5c006c';
 customer jsonb;car jsonb;input_row jsonb;first_row jsonb;second_row jsonb;current_row jsonb;receipt jsonb;plan jsonb;result jsonb;count_rows integer;failed boolean:=false;
begin
 if exists(select 1 from public.ordens_servico where id in(oid,oid2)) or exists(select 1 from public.clientes where id=cid) or exists(select 1 from public.veiculos where upper(placa)='TST0X00') or exists(select 1 from public.ae_veiculos where upper(placa)='TST0X00') then raise exception 'Fixture em uso. Teste cancelado sem alterações.';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',(select id::text from auth.users where email='cortezgaragemecanica@gmail.com'),'email','cortezgaragemecanica@gmail.com','role','authenticated')::text,true);
 if exists(select 1 from public.ae_estoque where id=stock_id or codigo='TEST_OS_TX_01') then raise exception 'Estoque de teste em uso';end if;
 insert into public.ae_estoque(id,codigo,descricao,quantidade,valor_unitario) values(stock_id,'TEST_OS_TX_01','Peça elétrica fictícia',2,50);
 customer:=jsonb_build_object('id',cid,'name','TESTE TRANSACIONAL TEMPORARIO','phone','','cpf','','address','');
 car:=jsonb_build_object('id',vid,'plate','TST0X00','model','TESTE TEMPORARIO','year','2026','km',0,'fuel','Flex');
 input_row:=jsonb_build_object('id',oid,'numero',2140000000,'status','Em andamento','reclamacao','Teste isolado','diagnostico',repeat('Descrição longa ',300),'observacoes','Observação protegida','mao_obra',100,'valor_pecas',50,'desconto',0,'total',150,'pagamento','Pix BB','checklist','[]'::jsonb,'fotos','[]'::jsonb,'data_entrada',now(),'dados_extras',jsonb_build_object('sector','mista','services','Observação do serviço','parts','Peça manual','budget',jsonb_build_object('approved',true,'parts',jsonb_build_array(jsonb_build_object('description','Peça manual elétrica teste','quantity',1,'cost',30,'value',50,'stockMode','stock','stockId',stock_id,'code','TEST_OS_TX_01','sector','auto_eletrica')),'services',jsonb_build_array(jsonb_build_object('description','Mão de obra teste','mechanic','Gustavo','commissionRate',0.5,'value',100,'sector','mecanica')),'partsTotal',50,'servicesTotal',100,'total',150)));
 first_row:=public.criar_os_segura('mecanica',customer,car,input_row);
 if first_row->>'id'<>oid::text or length(first_row->>'diagnostico')<1000 or first_row->>'observacoes'<>'Observação protegida' then raise exception 'Criação incompleta';end if;
 second_row:=public.criar_os_segura('mecanica',customer,car,input_row);
 if second_row->>'id'<>first_row->>'id' then raise exception 'Criação duplicada';end if;
 second_row:=public.criar_os_segura('mecanica',customer,car,input_row||jsonb_build_object('id',oid2,'reclamacao','Outro atendimento para testar colisão de número'));
 if second_row->>'numero'=first_row->>'numero' then raise exception 'Colisão de número não resolvida';end if;
 current_row:=public.salvar_os_setores_seguro(first_row||jsonb_build_object('observacoes','Observação atualizada'), 'mecanica',(first_row->>'atualizado_em')::timestamptz);
 if current_row->>'observacoes'<>'Observação atualizada' then raise exception 'UPDATE não confirmado';end if;
 begin
  perform public.salvar_os_setores_seguro(current_row,'mecanica','2000-01-01'::timestamptz);
 exception when others then if sqlerrm='OS_VERSION_CONFLICT' then failed:=true;else raise;end if;end;
 if not failed then raise exception 'Versão divergente não foi bloqueada';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',(select id::text from auth.users where email='gust.ribas@hotmail.com'),'email','gust.ribas@hotmail.com','role','authenticated')::text,true);
 if not public.usuario_pode_fechar_os() then raise exception 'Gustavo não pode concluir o fechamento';end if;

 failed:=false;
 begin
  perform public.finalizar_os_pronta_seguro(oid,'mecanica',current_row->>'numero',jsonb_build_array(jsonb_build_object('partIndex',0,'stockId',stock_id,'sector','auto_eletrica','quantity',3,'saleValue',50)),(current_row->>'atualizado_em')::timestamptz);
 exception when others then failed:=true;end;
 if not failed then raise exception 'Estoque insuficiente não foi bloqueado';end if;
 if (select status from public.ordens_servico where id=oid)<>'Em andamento' then raise exception 'Falha no estoque deixou status parcial';end if;
 if (select quantidade from public.ae_estoque where id=stock_id)<>2 then raise exception 'Falha no estoque alterou a quantidade';end if;
 result:=public.finalizar_os_pronta_seguro(oid,'mecanica',current_row->>'numero',jsonb_build_array(jsonb_build_object('partIndex',0,'stockId',stock_id,'sector','auto_eletrica','description','Peça elétrica fictícia','quantity',1,'saleValue',50)),(current_row->>'atualizado_em')::timestamptz);
 select to_jsonb(o) into current_row from public.ordens_servico o where id=oid;
 if current_row->>'status'<>'Pronto para entrega' then raise exception 'Pronta não confirmada';end if;
 result:=public.finalizar_os_pronta_seguro(oid,'mecanica',current_row->>'numero',jsonb_build_array(jsonb_build_object('partIndex',0,'stockId',stock_id,'sector','auto_eletrica','description','Peça elétrica fictícia','quantity',1,'saleValue',50)),(current_row->>'atualizado_em')::timestamptz);
 if not coalesce((result->>'alreadyProcessed')::boolean,false) then raise exception 'Pronta repetida não foi reconhecida';end if;
 if (select quantidade from public.ae_estoque where id=stock_id)<>1 then raise exception 'Baixa duplicada de estoque';end if;
 select coalesce(jsonb_agg(op),'[]'::jsonb) into plan from (
 select jsonb_build_object('sector','mecanica','method','PATCH','id',id,'body',jsonb_build_object('status','Realizado')) op from public.lancamentos_financeiros where os_id=oid and categoria='Conta a receber'
 union all select jsonb_build_object('sector','auto_eletrica','method','PATCH','id',id,'body',jsonb_build_object('status','Realizado')) from public.ae_lancamentos_financeiros where os_id=oid and categoria='Conta a receber') x;
 plan:=plan||jsonb_build_array(jsonb_build_object('sector','mecanica','method','POST','body',jsonb_build_object('categoria','Fluxo de caixa','movimento','Entrada','descricao','TESTE TEMPORARIO','valor',100,'vencimento',current_date,'status','Realizado','forma_pagamento','Banco do Brasil','os_id',oid,'referencia','caixa-os-'||oid::text)),jsonb_build_object('sector','auto_eletrica','method','POST','body',jsonb_build_object('categoria','Fluxo de caixa','movimento','Entrada','descricao','TESTE TEMPORARIO','valor',50,'vencimento',current_date,'status','Realizado','forma_pagamento','Banco do Brasil','os_id',oid,'referencia','caixa-os-'||oid::text)));
 plan:=plan||jsonb_build_array(jsonb_build_object('sector','mecanica','method','POST','body',jsonb_build_object('categoria','Comissões','movimento','Saída','descricao','COMISSAO FICTICIA','valor',50,'vencimento',current_date,'status','Pendente','mecanico','Gustavo','os_id',oid,'referencia','comissao-os-'||oid::text||'-servico-1','semana_inicio',current_date-((extract(isodow from current_date))::integer-1))));
 receipt:=jsonb_build_object('closedAt',now(),'total',150,'advance',0,'receivedNow',150,'netReceived',150,'creditAmount',0,'paymentType','Pix BB');
 failed:=false;
 begin
  perform public.aplicar_fechamento_os_seguro(oid,'mecanica',(current_row->>'atualizado_em')::timestamptz,plan||jsonb_build_array(jsonb_build_object('sector','mecanica','method','INVALID','id','de9d6129-8c11-4acc-83a5-cbf890f03be1')),receipt,'Pix BB');
 exception when others then failed:=true;end;
 if not failed then raise exception 'Plano inválido foi aceito';end if;
 select count(*) into count_rows from public.lancamentos_financeiros where os_id=oid and categoria='Fluxo de caixa';
 if count_rows<>0 then raise exception 'Falha deixou caixa parcial';end if;
 select count(*) into count_rows from public.ae_lancamentos_financeiros where os_id=oid and categoria='Fluxo de caixa';
 if count_rows<>0 then raise exception 'Falha deixou caixa elétrico parcial';end if;
 result:=public.aplicar_fechamento_os_seguro(oid,'mecanica',(current_row->>'atualizado_em')::timestamptz,plan,receipt,'Pix BB');
 if result->'order'->>'status'<>'Entregue' then raise exception 'Entrega não confirmada';end if;
 result:=public.aplicar_fechamento_os_seguro(oid,'mecanica',(current_row->>'atualizado_em')::timestamptz,plan,receipt,'Pix BB');
 select count(*) into count_rows from public.lancamentos_financeiros where os_id=oid and categoria='Fluxo de caixa';
 if count_rows<>1 then raise exception 'Caixa duplicado';end if;
 select count(*) into count_rows from public.ae_lancamentos_financeiros where os_id=oid and categoria='Fluxo de caixa';
 if count_rows<>1 then raise exception 'Caixa elétrico duplicado';end if;
 select count(*) into count_rows from public.lancamentos_financeiros where os_id=oid and referencia='comissao-os-'||oid::text||'-servico-1' and valor=50;
 if count_rows<>1 then raise exception 'Comissão ausente ou duplicada';end if;
end $test$;
rollback;
select 'Gustavo marcou pronta e entregou sem aprovação; estoque e fechamento únicos; nenhum dado fictício persistido' as resultado
where not exists(select 1 from public.ordens_servico where id in ('d5fe3d4b-bca8-457d-9073-953aa4ace12e'::uuid,'7d804bbe-6ba7-43c0-882a-e49cab5c006c'::uuid)) and not exists(select 1 from public.clientes where id='1d03328f-5982-4b4f-9bc7-861d8c46c715'::uuid);
