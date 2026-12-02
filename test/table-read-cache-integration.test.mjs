import test from 'node:test';
import assert from 'node:assert/strict';
test('readSupabase usa assinaturas do servidor e detecta edição e exclusão sem trazer tudo novamente',async()=>{
 const values=new Map();globalThis.localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
 const id='11111111-1111-4111-8111-111111111111',user={id,email:'cortezgaragemecanica@gmail.com',user_metadata:{device_id:'test'}};
 localStorage.setItem('cortez-garage-device-id-v1','test');localStorage.setItem('cortez-garage-supabase-session-v1',JSON.stringify({user,access_token:'test',refresh_token:'test',expires_at:4102444800}));
 const tables={clientes:[],veiculos:[],ordens_servico:[{id,numero:10,status:'Em andamento',reclamacao:'Queixa',diagnostico:'Antes',mao_obra:100,valor_pecas:0,total:100,atualizado_em:'2026-12-02T10:00:00Z',dados_extras:{client:{name:'Teste'},vehicle:{plate:'TST0A00'},budget:{parts:[],services:[{description:'Serviço',value:100}],servicesTotal:100,partsTotal:0,total:100}}}]};let complete=0,metadata=0;
 globalThis.fetch=async input=>{const url=new URL(input),table=url.pathname.split('/').at(-1),rows=table.startsWith('ae_')?[]:tables[table]||[];if(url.searchParams.get('select')==='id,atualizado_em'){metadata++;const latest=[...rows].sort((a,b)=>String(b.atualizado_em).localeCompare(String(a.atualizado_em)))[0];return Response.json(latest?[{id:latest.id,atualizado_em:latest.atualizado_em}]:[],{headers:{'content-range':(rows.length?'0-0':'*')+'/'+rows.length}})}complete++;return Response.json(rows)};
 const api=await import('../src/supabase.js?cache-integration');const first=await api.readSupabase();assert.equal(first.orders[0].diagnosis,'Antes');const initial=complete;await api.readSupabase();assert.equal(complete,initial);assert.ok(metadata>=12);
 tables.ordens_servico[0].diagnostico='Depois';tables.ordens_servico[0].atualizado_em='2026-12-02T10:01:00Z';assert.equal((await api.readSupabase()).orders[0].diagnosis,'Depois');assert.equal(complete,initial+1);
 tables.ordens_servico=[];assert.equal((await api.readSupabase()).orders.length,0);assert.equal(complete,initial+2);
});
