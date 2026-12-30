import test from'node:test';
import assert from'node:assert/strict';
import fs from'node:fs';
import{planMechanicCommissionSettlements}from'../src/commission-settlement.js';

const commission=(id,value,status='Pendente',date='2026-09-25')=>({id,categoria:'Comissões',movimento:'Saída',descricao:`Comissão ${id}`,valor:value,vencimento:date,status,mecanico:'Gustavo',semana_inicio:'2026-09-21'});
const cash=(description,value,date='2026-09-25')=>({id:description,categoria:'Fluxo de caixa',movimento:'Saída',descricao:description,valor:value,vencimento:date,status:'Realizado'});

test('pagamento líquido mais vale baixa todas as comissões da semana',()=>{
  const rows=[commission('os-1',220),commission('os-2',60),commission('os-3',780),commission('os-4',230),commission('os-5',175),cash('pago comissões Gustavo',1315),cash('vale gustavo',150)];
  const plan=planMechanicCommissionSettlements(rows,['Gustavo','Fabio']);
  assert.deepEqual(plan.fullIds,['os-1','os-2','os-3','os-4','os-5']);
  assert.deepEqual(plan.partial,[]);
});

test('pagamento parcial separa o valor pago e mantém somente o saldo aberto',()=>{
  const plan=planMechanicCommissionSettlements([commission('os-1',300),cash('comissão Gustavo',120)],['Gustavo']);
  assert.deepEqual(plan.fullIds,[]);
  assert.equal(plan.partial[0].paid,120);
  assert.equal(plan.partial[0].remaining,180);
});

test('comissões já arquivadas consomem pagamentos anteriores da mesma semana',()=>{
  const plan=planMechanicCommissionSettlements([commission('paga',100,'Realizado'),commission('nova',80),cash('comissões Gustavo',100)],['Gustavo']);
  assert.deepEqual(plan.fullIds,[]);
  assert.deepEqual(plan.partial,[]);
});

test('financeiro reconcilia a baixa automática ao carregar os lançamentos',()=>{
  const source=fs.readFileSync(new URL('../src/supabase.js',import.meta.url),'utf8');
  assert.match(source,/reconcileMechanicCommissionSettlements/);
  assert.match(source,/planMechanicCommissionSettlements/);
  assert.match(source,/if\(await reconcileMechanicCommissionSettlements\(session,rows\)\)rows=await readPages/);
});

test('pagamento de sábado não quita serviço criado na quarta da mesma semana do Cortez',()=>{
  const row={...commission('os-343',90,'Pendente','2026-12-30'),mecanico:'Cortez',semana_inicio:'2026-12-26',criado_em:'2026-12-30T18:40:52Z'};
  const payment={...cash('Pagamento consolidado de comissões Cortez',1540,'2026-12-26'),criado_em:'2026-12-26T21:50:59Z'};
  assert.deepEqual(planMechanicCommissionSettlements([row,payment],['Cortez']),{fullIds:[],partial:[]});
});

test('serviço criado depois de um pagamento no mesmo dia continua pendente',()=>{
  const row={...commission('nova',90),criado_em:'2026-09-25T18:00:00Z'};
  const payment={...cash('comissões Gustavo',1100),criado_em:'2026-09-25T17:00:00Z'};
  assert.deepEqual(planMechanicCommissionSettlements([row,payment],['Gustavo']),{fullIds:[],partial:[]});
});

test('saldo de pagamento antigo não se soma a pagamento posterior para quitar serviço novo',()=>{
  const old={...cash('comissões Gustavo',1100,'2026-09-23'),criado_em:'2026-09-23T17:00:00Z'};
  const row={...commission('nova',90),criado_em:'2026-09-25T16:00:00Z'};
  const current={...cash('comissões Gustavo hoje',40),criado_em:'2026-09-25T17:00:00Z'};
  const plan=planMechanicCommissionSettlements([old,row,current],['Gustavo']);
  assert.deepEqual(plan.fullIds,[]);
  assert.equal(plan.partial[0].paid,40);
  assert.equal(plan.partial[0].remaining,50);
});

test('pagamento posterior ao serviço permite a baixa e uma segunda leitura não repete a parcial',()=>{
  const row={...commission('nova',90),criado_em:'2026-09-25T16:00:00Z'};
  const payment={...cash('comissões Gustavo',40),criado_em:'2026-09-25T17:00:00Z'};
  const first=planMechanicCommissionSettlements([row,payment],['Gustavo']);
  assert.equal(first.partial[0].paid,40);
  const paid={...row,id:'nova-baixa',valor:40,status:'Realizado',criado_em:'2026-09-25T18:00:00Z'};
  assert.deepEqual(planMechanicCommissionSettlements([{...row,valor:50},paid,payment],['Gustavo']),{fullIds:[],partial:[]});
  assert.deepEqual(planMechanicCommissionSettlements([row,{...payment,valor:90}],['Gustavo']).fullIds,['nova']);
});
