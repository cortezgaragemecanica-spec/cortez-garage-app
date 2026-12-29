import test from'node:test';
import assert from'node:assert/strict';
import{randomUUID}from'node:crypto';

class MemoryStorage{
  #values=new Map();
  getItem(key){return this.#values.has(key)?this.#values.get(key):null}
  setItem(key,value){this.#values.set(key,String(value))}
  removeItem(key){this.#values.delete(key)}
}

const clone=value=>structuredClone(value);
const now=(()=>{let tick=0;return()=>`2026-10-09T15:00:${String(tick++).padStart(2,'0')}.000Z`})();
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json'}});
let failCreation=false;
const tables={clientes:[],veiculos:[],ordens_servico:[],estoque:[],sincronizacao:[]};
for(const table of Object.keys(tables))tables['ae_'+table]=[];

function matches(row,params){
  for(const [key,value]of params){
    if(['select','limit','offset','order','on_conflict'].includes(key))continue;
    if(value.startsWith('eq.')&&String(row[key])!==decodeURIComponent(value.slice(3)))return false;
  }
  return true;
}
function upsert(table,items,conflict){
  const rows=Array.isArray(items)?items:[items],saved=[];
  for(const input of rows){
    const key=conflict||'id',index=tables[table].findIndex(row=>String(row[key])===String(input[key])),row={...(index>=0?tables[table][index]:{}),...clone(input)};
    if(table==='ordens_servico')for(const field of ['mao_obra','valor_pecas','desconto','total'])if(row[field]!=null)row[field]=Number(Number(row[field]).toFixed(2));row.id||=randomUUID();row.atualizado_em=now();
    if(index>=0)tables[table][index]=row;else tables[table].push(row);
    saved.push(clone(row));
  }
  return saved;
}

globalThis.localStorage=new MemoryStorage();
globalThis.location={reload(){}};
globalThis.document={visibilityState:'visible',addEventListener(){}};
globalThis.addEventListener=()=>{};
globalThis.dispatchEvent=()=>{};
globalThis.CustomEvent=class{constructor(type,options){this.type=type;this.detail=options?.detail}};

globalThis.fetch=async(input,options={})=>{
  const url=new URL(input),path=url.pathname.replace('/rest/v1/',''),method=(options.method||'GET').toUpperCase(),body=options.body?JSON.parse(options.body):undefined;
  if(!url.pathname.startsWith('/rest/v1/'))return json({message:'Rota não simulada'},404);
  if(path==='rpc/criar_os_segura'&&method==='POST'){
    if(failCreation)return json({message:'Falha de conexão simulada'},503);
    const existing=tables.ordens_servico.find(row=>row.id===body.p_row.id);if(existing)return json(existing);
    const client=upsert('clientes',{id:body.p_cliente.id,nome:body.p_cliente.name,telefone:body.p_cliente.phone},'id')[0],vehicle=upsert('veiculos',{id:body.p_veiculo.id,cliente_id:client.id,placa:body.p_veiculo.plate,modelo:body.p_veiculo.model},'id')[0],number=tables.ordens_servico.some(row=>row.numero===body.p_row.numero)?Math.max(...tables.ordens_servico.map(row=>row.numero))+1:body.p_row.numero;
    return json(upsert('ordens_servico',{...body.p_row,numero:number,cliente_id:client.id,veiculo_id:vehicle.id},'id')[0]);
  }
  if(path==='rpc/finalizar_os_pronta_seguro'&&method==='POST'){
    const order=tables.ordens_servico.find(row=>row.id===body.p_order_id);if(!order)return json({message:'Ordem de serviço não encontrada'},400);
    const movement=tables.sincronizacao.find(row=>row.entidade==='estoque_saida'&&row.registro_id===order.id);
    if(!movement){for(const item of body.p_items||[]){const stock=tables.estoque.find(row=>row.id===item.stockId);if(!stock||stock.quantidade<item.quantity)return json({message:'Saldo insuficiente'},400);stock.quantidade-=item.quantity}tables.sincronizacao.push({id:randomUUID(),entidade:'estoque_saida',registro_id:order.id,dados:{pecas:body.p_items}})}
    order.status='Pronto para entrega';order.atualizado_em=now();return json({alreadyProcessed:Boolean(movement),missing:[]});
  }
  const table=path.split('?')[0];if(!(table in tables))return json({message:'Tabela não simulada'},404);
  if(method==='GET'){const offset=Number(url.searchParams.get('offset')||0),limit=Number(url.searchParams.get('limit')||1000);return json(tables[table].filter(row=>matches(row,url.searchParams)).slice(offset,offset+limit).map(clone))}
  if(method==='POST'){
    const conflict=url.searchParams.get('on_conflict');
    if(table==='ordens_servico')for(const item of(Array.isArray(body)?body:[body])){const previous=tables.ordens_servico.find(row=>Number(row.numero)===Number(item.numero));if(previous&&['Pronto para entrega','Entregue'].includes(previous.status)&&JSON.stringify(previous.dados_extras?.budget)!==JSON.stringify(item.dados_extras?.budget))return json({message:'Reabra a O.S. com estorno antes de alterar peças ou valores'},400)}
    return json(upsert(table,body,conflict),201);
  }
  if(method==='PATCH'){
    const found=tables[table].filter(row=>matches(row,url.searchParams)),saved=[];
    for(const row of found){Object.assign(row,clone(body),{atualizado_em:now()});if(table==='ordens_servico')for(const field of ['mao_obra','valor_pecas','desconto','total'])if(row[field]!=null)row[field]=Number(Number(row[field]).toFixed(2));saved.push(clone(row))}
    return json(saved);
  }
  return json({message:'Método não simulado'},405);
};

const SESSION_KEY='cortez-garage-supabase-session-v1';
function signIn(email){const deviceId='device-test';localStorage.setItem('cortez-garage-device-id-v1',deviceId);localStorage.setItem(SESSION_KEY,JSON.stringify({access_token:'test',refresh_token:'test',expires_at:4102444800,user:{id:randomUUID(),email,user_metadata:{name:email.split('@')[0],device_id:deviceId}}}))}
function makeOrder(number,status='Aguardando diagnóstico'){
  const client={id:randomUUID(),name:'Cliente Teste',phone:'45999990000',cpf:'123',address:'Rua Teste'};
  const vehicle={id:randomUUID(),clientId:client.id,plate:'ABC1D23',model:'Teste',brand:'Marca',year:'2024',color:'Preto',km:100,fuel:'Flex'};
  const budget={parts:[{description:'Filtro',quantity:1,value:110,cost:100,margin:10,stockMode:'stock',stockId:'stock-1'}],services:[{description:'Troca',mechanic:'Gustavo',value:220,commissionRate:.5}],partsTotal:110,servicesTotal:220,subtotal:330,surchargeRate:.1,surchargeAmount:33,total:363,paymentTerms:'Pix',warrantyTerms:'90 dias',approved:true};
  return{id:randomUUID(),number:String(number).padStart(4,'0'),created:'2026-10-09T12:00:00.000Z',updatedAt:'2026-10-09T12:00:00.000Z',client,vehicle,complaint:'Barulho',diagnosis:'Rolamento',notes:'Cliente avisado',damage:'Sem avarias',mechanic:'Gustavo',status,labor:220,partsValue:110,discount:0,surchargeRate:.1,surchargePolicy:'optional-total-10-v3',total:363,payment:'Pix',checklist:[{label:'Luzes',ok:true}],photos:[],services:'Troca',parts:'Filtro',budget,advances:[],advance:0,advancePayment:'',advanceAt:null,warranty:false,warrantyPayCommissions:false}
}

test('fluxo completo persiste, relê, atualiza e sincroniza a mesma O.S. sem tocar nas entregues',async()=>{
  const delivered=makeOrder(90,'Entregue'),deliveredRow={id:delivered.id,numero:90,cliente_id:delivered.client.id,veiculo_id:delivered.vehicle.id,reclamacao:'Histórico',diagnostico:'Preservar',observacoes:'Não alterar',avarias:null,mecanico:'Tony',status:'Entregue',mao_obra:100,valor_pecas:50,desconto:0,total:150,pagamento:'Pix',checklist:[],fotos:[],data_entrada:'2026-09-01T12:00:00.000Z',dados_extras:{budget:{parts:[],services:[],partsTotal:0,servicesTotal:0,total:0},client:delivered.client,vehicle:delivered.vehicle},atualizado_em:now()};
  tables.clientes.push({id:delivered.client.id,nome:delivered.client.name,telefone:delivered.client.phone,atualizado_em:now()});
  tables.veiculos.push({id:delivered.vehicle.id,cliente_id:delivered.client.id,placa:delivered.vehicle.plate,modelo:delivered.vehicle.model,atualizado_em:now()});
  tables.ordens_servico.push(deliveredRow);tables.estoque.push({id:'stock-1',codigo:'P1',descricao:'Filtro',quantidade:2,valor_unitario:110,atualizado_em:now()});
  signIn('gust.cribas@gmail.com');
  const api=await import(`../src/supabase.js?flow=${Date.now()}`),order=makeOrder(124),longServiceDescription='Diagnóstico e execução detalhada do serviço. '.repeat(300);order.budget.services[0].description=longServiceDescription;const database={clients:[delivered.client,order.client],vehicles:[delivered.vehicle,order.vehicle],orders:[{...delivered,budget:{...delivered.budget,services:[{description:'Não reenviar',value:999}]}},order],counter:125};
  const created=await api.saveSupabase(database),saved=created.orders.find(item=>item.number==='0124');
  assert.ok(saved);assert.equal(tables.ordens_servico.length,2);assert.equal(tables.ordens_servico.find(row=>row.numero===90).diagnostico,'Preservar');
  for(const field of['complaint','diagnosis','notes','mechanic','labor','partsValue','discount','total','payment','status'])assert.deepEqual(saved[field],order[field]);
  assert.deepEqual(saved.budget.parts,order.budget.parts);assert.deepEqual(saved.budget.services,order.budget.services);assert.equal(saved.budget.services[0].description,longServiceDescription);

  const reopened=(await api.readSupabase()).orders.find(item=>item.number==='0124');
  assert.equal(reopened.client.name,'Cliente Teste');assert.equal(reopened.vehicle.plate,'ABC1D23');assert.equal(reopened.diagnosis,'Rolamento');assert.equal(reopened.notes,'Cliente avisado');assert.equal(reopened.budget.services[0].description,longServiceDescription);

  signIn('tony@cortezgarage.com');reopened.status='Em andamento';reopened.complaint='Reclamação atualizada';reopened.diagnosis='Diagnóstico atualizado';reopened.notes='Atualizada';reopened.mechanic='Tony';reopened.discount=10;reopened.total=352;reopened.budget={...reopened.budget,total:352};
  await api.saveOrderValues(reopened);assert.equal(tables.ordens_servico.length,2);const savedUpdate=tables.ordens_servico.find(row=>row.numero===124);assert.equal(savedUpdate.reclamacao,'Reclamação atualizada');assert.equal(savedUpdate.diagnostico,'Diagnóstico atualizado');assert.equal(savedUpdate.observacoes,'Atualizada');assert.equal(savedUpdate.mecanico,'Tony');
  const updated=(await api.readSupabase()).orders.find(item=>item.number==='0124');assert.equal(updated.discount,10);assert.equal(updated.total,352);

  const sameTabA=clone(updated),sameTabB=clone(updated);sameTabA.notes='Salvamento geral';sameTabB.notes='Peças e serviços salvos em seguida';await Promise.all([api.saveOrderProgress(sameTabA),api.saveOrderValues(sameTabB)]);const afterSameTab=(await api.readSupabase()).orders.find(item=>item.number==='0124');assert.equal(afterSameTab.notes,'Peças e serviços salvos em seguida');

  const deviceA=clone(afterSameTab),deviceB=clone(afterSameTab);deviceA.complaint='Alteração A';await api.saveOrderProgress(deviceA);deviceB.complaint='Alteração B';await assert.rejects(api.saveOrderProgress(deviceB),error=>error.code==='ORDER_CONFLICT');const conflicting=(await api.readOrderDrafts()).find(entry=>entry.state==='conflict');assert.equal(conflicting.order.complaint,'Alteração B');await api.discardOrderDraft(conflicting);assert.equal(tables.ordens_servico.find(row=>row.numero===124).reclamacao,'Alteração A');assert.equal(tables.ordens_servico.length,2);

  const ready=await api.finalizeOrderReady(deviceA,[{partIndex:0,stockId:'stock-1'}]);assert.equal(ready.alreadyProcessed,false);assert.equal(tables.estoque[0].quantidade,1);assert.equal(tables.ordens_servico.find(row=>row.numero===124).status,'Pronto para entrega');
  const readyAgain=await api.finalizeOrderReady(deviceA,[{partIndex:0,stockId:'stock-1'}]);assert.equal(readyAgain.alreadyProcessed,true);assert.equal(tables.estoque[0].quantidade,1);
  await api.updateOrderStatus(order.id,'Entregue');const deviceC=(await api.readSupabase()).orders.find(item=>item.number==='0124'),deliveredBudget=clone(tables.ordens_servico.find(row=>row.numero===124).dados_extras.budget);assert.equal(deviceC.status,'Entregue');assert.equal(deviceC.complaint,'Alteração A');deviceC.diagnosis='Diagnóstico corrigido depois da entrega';deviceC.services='Observação textual depois da entrega';await api.saveOrderTextFields(deviceC);const deliveredSaved=tables.ordens_servico.find(row=>row.numero===124);assert.equal(deliveredSaved.diagnostico,'Diagnóstico corrigido depois da entrega');assert.equal(deliveredSaved.dados_extras.services,'Observação textual depois da entrega');assert.deepEqual(deliveredSaved.dados_extras.budget,deliveredBudget);assert.equal(tables.ordens_servico.length,2);
});

test('descrições auxiliares financeiras são limitadas sem cortar a descrição salva na O.S.',async()=>{
  signIn('cortezgaragemecanica@gmail.com');
  const api=await import(`../src/supabase.js?description=${Date.now()}`),description=`Comissão O.S. #0124 · ${'Serviço muito detalhado '.repeat(40)}`,compacted=api.compactFinanceDescription(description);
  assert.equal(compacted.length,240);
  assert.ok(compacted.endsWith('…'));
  assert.equal(api.compactFinanceDescription('Descrição curta'),'Descrição curta');
});

test('nova O.S. preserva rascunho em falha e cria uma única linha com número confirmado pelo banco',async()=>{
 signIn('cortezgaragemecanica@gmail.com');const api=await import('../src/supabase.js?creation-safe'),order=makeOrder(124),before=tables.ordens_servico.length;order.vehicle.plate='NEW1A23';failCreation=true;await assert.rejects(api.saveOrderValues(order),/Falha de conexão/);const draft=(await api.readOrderDrafts()).find(entry=>entry.order.id===order.id);assert.ok(draft);assert.equal(tables.ordens_servico.length,before);failCreation=false;const confirmed=await api.retryOrderDraft(draft);assert.notEqual(confirmed.number,'0124');assert.equal(tables.ordens_servico.length,before+1);assert.equal(tables.clientes.find(row=>row.id===order.client.id).nome,order.client.name);assert.equal(tables.veiculos.find(row=>row.id===order.vehicle.id).placa,'NEW1A23');
 const reopened=(await api.readSupabase()).orders.find(item=>item.id===order.id);for(const field of ['complaint','diagnosis','notes','mechanic','labor','partsValue','total','payment','status'])assert.deepEqual(reopened[field],order[field]);for(const [key,value]of Object.entries(order.budget))assert.deepEqual(reopened.budget[key],value);reopened.notes='Atualizado na mesma O.S.';await api.saveOrderValues(reopened);assert.equal(tables.ordens_servico.length,before+1);assert.equal(tables.ordens_servico.find(row=>row.id===order.id).observacoes,reopened.notes);assert.equal((await api.readOrderDrafts()).filter(entry=>entry.order.id===order.id).length,0);
});

test('O.S. 0269 confirma mão de obra mesmo quando a soma das peças contém resíduo binário',async()=>{
 signIn('cortezgaragemecanica@gmail.com');const api=await import('../src/supabase.js?money-0269'),order=makeOrder(269);order.budget.parts=[{description:'Cavalete de água',quantity:1,value:113.85},{description:'Aditivo',quantity:2,value:18.63}];order.partsValue=113.85+2*18.63;order.labor=0;order.surchargeRate=0;order.total=151.11;order.budget.partsTotal=order.partsValue;order.budget.services=[{description:'Troca do cavalete',mechanic:'Gustavo',value:0,commissionRate:.5}];order.budget.servicesTotal=0;order.budget.total=151.11;await api.saveOrderValues(order);order.labor=180;order.total=331.11;order.budget.services[0].value=180;order.budget.servicesTotal=180;order.budget.total=331.11;order.partsValue=113.85+2*18.63;await api.saveOrderValues(order);const saved=(await api.readSupabase()).orders.find(item=>item.id===order.id);assert.equal(saved.labor,180);assert.equal(saved.partsValue,151.11);assert.equal(saved.total,331.11);assert.equal(saved.budget.services[0].value,180);assert.equal(tables.ordens_servico.filter(row=>row.id===order.id).length,1);assert.equal((await api.readOrderDrafts()).filter(entry=>entry.order.id===order.id).length,0);
});

test('rascunho marcado como conflito é revalidado: diferenças reais preservadas e versão já salva libera pronto',async()=>{
 signIn('cortezgaragemecanica@gmail.com');const api=await import('../src/supabase.js?pending-ready'),order=makeOrder(270);order.budget.parts.forEach(part=>{part.stockMode='manual';delete part.stockId});await api.saveOrderValues(order);
 const stale=clone(order);stale.notes='Texto pendente';order.notes='Texto do outro aparelho';await api.saveOrderValues(order);await assert.rejects(api.saveOrderValues(stale),error=>error.code==='ORDER_CONFLICT');
 await assert.rejects(api.flushOrderDrafts(order.id),error=>error.code==='ORDER_CONFLICT');assert.equal(tables.ordens_servico.find(row=>row.id===order.id).observacoes,'Texto do outro aparelho');assert.equal((await api.readOrderDrafts()).find(entry=>entry.order.id===order.id).order.notes,'Texto pendente');
 order.notes='Texto pendente';await api.saveOrderTextFields(order);assert.equal((await api.readOrderDrafts()).some(entry=>entry.order.id===order.id&&entry.state==='conflict'),false);
 await api.flushOrderDrafts(order.id);assert.equal((await api.readOrderDrafts()).filter(entry=>entry.order.id===order.id).length,0);await api.finalizeOrderReady(order,[]);assert.equal(tables.ordens_servico.find(row=>row.id===order.id).status,'Pronto para entrega');
});

test('snapshot capturado durante envio anterior aceita confirmação do mesmo editor sem conflito falso',async()=>{
 signIn('cortezgaragemecanica@gmail.com');const api=await import('../src/supabase.js?editor-sequential'),order=makeOrder(271);await api.saveOrderValues(order);const first=clone(order),next=clone(order);first._draftEditedAt=100;first.notes='Primeira digitação';next._draftEditedAt=101;next.notes='Digitação posterior';await api.saveOrderValues(first);await api.saveOrderValues(next);assert.equal(tables.ordens_servico.find(row=>row.id===order.id).observacoes,'Digitação posterior');
 const old=clone(first);old._draftEditedAt=99;old.notes='Texto antigo';await assert.rejects(api.saveOrderValues(old),error=>error.code==='ORDER_CONFLICT');assert.equal(tables.ordens_servico.find(row=>row.id===order.id).observacoes,'Digitação posterior');
 const remote=clone(next);remote._draftEditedAt=102;remote.notes='Minha alteração nova';tables.ordens_servico.find(row=>row.id===order.id).observacoes='Outro aparelho';await assert.rejects(api.saveOrderValues(remote),error=>error.code==='ORDER_CONFLICT');assert.equal(tables.ordens_servico.find(row=>row.id===order.id).observacoes,'Outro aparelho');
});

test('conferência remove rascunho já resolvido em outro aparelho e preserva rascunho diferente',async()=>{
 signIn('cortezgaragemecanica@gmail.com');const api=await import('../src/supabase.js?reconcile-pending'),order=makeOrder(272);await api.saveOrderValues(order);const draft=clone(order);draft.notes='Texto a confirmar';await api.stageOrderDraft(draft,'text');const row=tables.ordens_servico.find(item=>item.id===order.id);row.observacoes='Texto a confirmar';await api.reconcileOrderDrafts();assert.equal((await api.readOrderDrafts()).filter(entry=>entry.order.id===order.id).length,0);
 draft.notes='Texto ainda não salvo';await api.stageOrderDraft(draft,'text');await api.reconcileOrderDrafts();assert.equal((await api.readOrderDrafts()).find(entry=>entry.order.id===order.id).order.notes,'Texto ainda não salvo');assert.equal(row.observacoes,'Texto a confirmar');
});

test('Gustavo recusa uma O.S. e cria outra sem herdar status ou bloquear a gravação',async()=>{signIn('gust.ribas@hotmail.com');const api=await import('../src/supabase.js?gustavo-refusal-entry'),refused=makeOrder(326);await api.saveOrderValues(refused);refused.status='Recusado';await api.saveOrderProgress(refused);const before=clone(tables.ordens_servico.find(row=>row.id===refused.id)),next=makeOrder(327);await api.saveOrderValues(next);assert.deepEqual(tables.ordens_servico.find(row=>row.id===refused.id),before);const saved=tables.ordens_servico.find(row=>row.id===next.id);assert.equal(saved.status,'Aguardando diagnóstico');assert.equal(saved.reclamacao,next.complaint);assert.equal(tables.ordens_servico.filter(row=>row.id===next.id).length,1);assert.equal((await api.readOrderDrafts()).filter(entry=>entry.order.id===next.id).length,0)});
