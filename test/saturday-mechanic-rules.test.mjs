const lazyManifest=await (await import('node:fs/promises')).readFile(new URL('../src/area-loader.js',import.meta.url),'utf8');
import test from'node:test';
import assert from'node:assert/strict';
import{readFile}from'node:fs/promises';
import{commissionWeekStart,hasSaturdaySchedule,mechanicCommissionWeekEnd,mechanicCommissionWeekStart,mechanicWorksOnDate}from'../src/mechanic-saturday.js';
import{planMechanicCommissionSettlements}from'../src/commission-settlement.js';

const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');

test('somente Gustavo e Tony possuem agenda aos sábados',()=>{
  assert.equal(hasSaturdaySchedule('Gustavo'),true);
  assert.equal(hasSaturdaySchedule('Tony'),true);
  assert.equal(hasSaturdaySchedule('Fábio'),false);
  assert.equal(mechanicWorksOnDate('Gustavo','2026-10-03'),true);
  assert.equal(mechanicWorksOnDate('Tony','2026-10-03'),true);
  assert.equal(mechanicWorksOnDate('Fabio','2026-10-03'),false);
  assert.equal(mechanicWorksOnDate('Gustavo','2026-10-04'),false);
});

test('Gustavo e Tony usam semana de comissão de segunda a sábado',()=>{
  assert.equal(commissionWeekStart('2026-10-03'),'2026-10-03');
  assert.equal(mechanicCommissionWeekStart('Gustavo','2026-10-03'),'2026-09-28');
  assert.equal(mechanicCommissionWeekStart('Tony','2026-10-02'),'2026-09-28');
  assert.equal(mechanicCommissionWeekEnd('Gustavo','2026-10-02'),'2026-10-03');
  assert.equal(mechanicCommissionWeekStart('Fabio','2026-10-03'),'2026-10-03');
});

test('pagamento de sábado quita as comissões de segunda a sábado',()=>{
  const rows=[
    {id:'sexta',categoria:'Comissões',movimento:'Saída',descricao:'Comissão sexta',valor:100,vencimento:'2026-10-02',status:'Pendente',mecanico:'Gustavo',semana_inicio:'2026-09-28'},
    {id:'sabado',categoria:'Comissões',movimento:'Saída',descricao:'Comissão sábado',valor:50,vencimento:'2026-10-03',status:'Pendente',mecanico:'Gustavo',semana_inicio:'2026-09-28'},
    {id:'pagamento',categoria:'Fluxo de caixa',movimento:'Saída',descricao:'Pagamento comissões Gustavo',valor:150,vencimento:'2026-10-03',status:'Realizado'}
  ];
  const plan=planMechanicCommissionSettlements(rows,['Gustavo','Tony']);
  assert.deepEqual(plan.fullIds,['sexta','sabado']);
});

test('sábado continua no mesmo fechamento mesmo quando a parte de sexta já foi paga',()=>{
  const rows=[
    {id:'sexta-paga',categoria:'Comissões',movimento:'Saída',descricao:'Comissão sexta',valor:100,vencimento:'2026-10-02',status:'Realizado',mecanico:'Tony',semana_inicio:'2026-09-28'},
    {id:'sabado-novo',categoria:'Comissões',movimento:'Saída',descricao:'Comissão sábado',valor:50,vencimento:'2026-10-03',status:'Pendente',mecanico:'Tony',semana_inicio:'2026-09-28'},
    {id:'pagamento-sexta',categoria:'Fluxo de caixa',movimento:'Saída',descricao:'Pagamento comissões Tony',valor:100,vencimento:'2026-10-02',status:'Realizado'},
    {id:'pagamento-sabado',categoria:'Fluxo de caixa',movimento:'Saída',descricao:'Pagamento comissões Tony',valor:50,vencimento:'2026-10-03',status:'Realizado'}
  ];
  const plan=planMechanicCommissionSettlements(rows,['Gustavo','Tony']);
  assert.deepEqual(plan.fullIds,['sabado-novo']);
});

test('banco mantém a semana de comissões, com a agenda aposentada',async()=>{
  const[agenda,enhancements,supabase,sql,index,worker]=await Promise.all([
    'src/agenda.js','src/agenda-enhancements.js','src/supabase.js','supabase/comissoes-sabado-gustavo-tony.sql','index.html','public/sw.js'
  ].map(read));
  assert.match(agenda,/desativada permanentemente/);
  assert.doesNotMatch(enhancements,/setInterval|agendamentos/);
  assert.match(supabase,/applyMechanicCommissionWeeks/);
  assert.match(sql,/nome in \('gustavo', 'tony'\)/);
  assert.match(sql,/sexta às 17h até sábado às 18h/);
  assert.match(sql,/periodo_segunda_sabado/);
  assert.match(sql,/Sábado é exclusivo das agendas de Gustavo e Tony/);
  assert.doesNotMatch(lazyManifest,/agenda\.js/);
  assert.match(worker,/cortez-garage-v361-warranty-engine-tags/);
});
