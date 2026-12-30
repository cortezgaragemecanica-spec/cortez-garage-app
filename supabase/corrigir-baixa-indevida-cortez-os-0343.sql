-- Executar depois de publicar a correção de commission-settlement.js.
-- Restaura somente a baixa automática indevida identificada na auditoria.
-- Não altera valores, O.S., pagamentos reais nem lançamentos de caixa.
begin;

update public.lancamentos_financeiros c
set status = 'Pendente'
where c.id = '4ffb7785-5341-4daa-9a68-79953ca3aad1'
  and c.os_id = 'b4f0a2bd-5af2-457b-b6f3-61610ab32d4a'
  and c.referencia = 'comissao-os-b4f0a2bd-5af2-457b-b6f3-61610ab32d4a-servico-3'
  and c.categoria = 'Comissões'
  and c.mecanico = 'Cortez'
  and c.valor = 90
  and c.status = 'Realizado'
  and c.forma_pagamento is null
  and c.atualizado_em = timestamptz '2026-12-30T18:44:30.977072+00:00'
  and not exists (
    select 1 from public.lancamentos_financeiros p
    where p.categoria = 'Fluxo de caixa'
      and p.movimento = 'Saída'
      and p.status = 'Realizado'
      and p.vencimento >= date '2026-12-30'
      and (lower(coalesce(p.mecanico, '')) = 'cortez'
        or lower(p.descricao) like '%cortez%'
        or lower(p.descricao) like '%ton%')
  )
returning id, descricao, valor, status, mecanico;

commit;

select id, descricao, valor, status, mecanico
from public.lancamentos_financeiros
where id = '4ffb7785-5341-4daa-9a68-79953ca3aad1';
